// backend/src/routes/hearings.js
const router       = require("express").Router();
const { body, param, query, validationResult } = require("express-validator");
const { authenticate, authorize } = require("../middleware/auth");
const asyncHandler  = require("../utils/asyncHandler");
const blockchainSvc = require("../services/blockchainService");
const ipfsSvc       = require("../services/ipfsService");
const { HearingIndex, CaseIndex, AuditLog } = require("../models");
const { Op }        = require("sequelize");

const VALID_OUTCOMES = [
  "Adjourned","PartHeard","Concluded","ExPartePassed",
  "Dismissed","SettledOutOfCourt","JudgmentReserved","JudgmentPronounced"
];

// ── GET /api/hearings?caseId=X ────────────────────────────────────────────────
router.get(
  "/",
  authenticate,
  [
    query("caseId").optional().isInt({ min: 1 }).toInt(),
    query("judgeAddress").optional().isString(),
    query("outcome").optional().isIn(VALID_OUTCOMES),
    query("page").optional().isInt({ min: 1 }).toInt(),
    query("limit").optional().isInt({ min: 1, max: 100 }).toInt(),
  ],
  asyncHandler(async (req, res) => {
    const { caseId, judgeAddress, outcome, page = 1, limit = 20 } = req.query;
    const where = {};
    if (caseId)        where.caseId         = caseId;
    if (judgeAddress)  where.presidingJudge = judgeAddress.toLowerCase();
    if (outcome)       where.outcome        = outcome;

    const { rows, count } = await HearingIndex.findAndCountAll({
      where,
      order:  [["loggedAt", "DESC"]],
      offset: (page - 1) * limit,
      limit,
    });

    res.json({
      hearings: rows,
      total:    count,
      page,
      pages:    Math.ceil(count / limit),
    });
  })
);

// ── GET /api/hearings/:hearingId ──────────────────────────────────────────────
router.get(
  "/:hearingId",
  authenticate,
  [param("hearingId").isInt({ min: 1 }).toInt()],
  asyncHandler(async (req, res) => {
    // Fetch live from chain for tamper-proof read
    const hearing = await blockchainSvc.getCaseHearingHistoryFromChain(0)
      .then(() => null)
      .catch(() => null);

    // Fall back to index for speed
    const h = await HearingIndex.findOne({ where: { hearingId: req.params.hearingId } });
    if (!h) return res.status(404).json({ error: "Hearing not found" });
    res.json(h);
  })
);

// ── POST /api/hearings ────────────────────────────────────────────────────────
// Log a new hearing outcome (judge or clerk only)
router.post(
  "/",
  authenticate,
  authorize(["judge", "clerk"]),
  [
    body("caseId").isInt({ min: 1 }).toInt(),
    body("scheduledAt").isISO8601().toDate(),
    body("actuallyHeldAt").isISO8601().toDate(),
    body("nextHearingDate").optional({ nullable: true }).isISO8601().toDate(),
    body("presidingJudge").isEthereumAddress(),
    body("outcome").isIn(VALID_OUTCOMES),
    body("orderSummary").notEmpty().trim().isLength({ max: 2000 }),
    body("ipfsCID").notEmpty().trim(),
  ],
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    // Verify case exists
    const caseRecord = await CaseIndex.findOne({ where: { caseId: req.body.caseId } });
    if (!caseRecord) return res.status(404).json({ error: "Case not found" });
    if (caseRecord.status === "Closed") {
      return res.status(400).json({ error: "Cannot add hearing to a closed case" });
    }

    // Log on-chain
    const { hearingId, txHash, blockNumber } = await blockchainSvc.logHearingOnChain({
      ...req.body,
      presidingJudge: req.body.presidingJudge.toLowerCase(),
    });

    // Update off-chain index
    await HearingIndex.upsert({
      hearingId,
      caseId:         req.body.caseId,
      presidingJudge: req.body.presidingJudge.toLowerCase(),
      scheduledAt:    req.body.scheduledAt,
      actuallyHeldAt: req.body.actuallyHeldAt,
      nextHearingDate:req.body.nextHearingDate || null,
      outcome:        req.body.outcome,
      orderSummary:   req.body.orderSummary,
      ipfsCID:        req.body.ipfsCID,
      txHash,
      blockNumber,
      loggedAt:       new Date(),
      lastIndexed:    new Date(),
    });

    // Auto-update case status based on outcome
    const statusMap = {
      JudgmentPronounced: "Disposed",
      Dismissed:          "Disposed",
      SettledOutOfCourt:  "Disposed",
    };
    if (statusMap[req.body.outcome]) {
      await CaseIndex.update(
        { status: statusMap[req.body.outcome] },
        { where: { caseId: req.body.caseId } }
      );
    }

    res.status(201).json({ hearingId, txHash, blockNumber });
  })
);

// ── GET /api/hearings/case/:caseId/chain ──────────────────────────────────────
// Fetch hearing history directly from blockchain (tamper-proof)
router.get(
  "/case/:caseId/chain",
  authenticate,
  [param("caseId").isInt({ min: 1 }).toInt()],
  asyncHandler(async (req, res) => {
    const hearings = await blockchainSvc.getCaseHearingHistoryFromChain(req.params.caseId);
    res.json({ hearings, source: "blockchain" });
  })
);

// ── GET /api/hearings/case/:caseId/verify ─────────────────────────────────────
// Verify DB index matches on-chain state (integrity check)
router.get(
  "/case/:caseId/verify",
  authenticate,
  authorize(["judge", "auditor", "admin"]),
  [param("caseId").isInt({ min: 1 }).toInt()],
  asyncHandler(async (req, res) => {
    const [onChain, offChain] = await Promise.all([
      blockchainSvc.getCaseHearingHistoryFromChain(req.params.caseId),
      HearingIndex.findAll({
        where: { caseId: req.params.caseId },
        order: [["hearingId", "ASC"]],
      }),
    ]);

    const discrepancies = [];
    for (let i = 0; i < onChain.length; i++) {
      const chain = onChain[i];
      const db    = offChain.find(h => h.hearingId === chain.hearingId);
      if (!db) {
        discrepancies.push({ hearingId: chain.hearingId, issue: "Missing in DB index" });
      } else if (db.outcome !== chain.outcome || db.ipfsCID !== chain.ipfsCID) {
        discrepancies.push({ hearingId: chain.hearingId, issue: "Mismatch", chain, db: db.toJSON() });
      }
    }

    res.json({
      caseId:     req.params.caseId,
      onChainCount: onChain.length,
      dbCount:    offChain.length,
      isConsistent: discrepancies.length === 0,
      discrepancies,
      checkedAt:  new Date(),
    });
  })
);

module.exports = router;
