// backend/src/routes/cases.js
const router     = require("express").Router();
const { body, param, query, validationResult } = require("express-validator");
const caseService = require("../services/caseService");
const { authenticate, authorize } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");

// ── GET /api/cases ────────────────────────────────────────────────────────────
// Search and list cases (off-chain index)
router.get(
  "/",
  authenticate,
  [
    query("courtId").optional().isString(),
    query("caseType").optional().isString(),
    query("status").optional().isString(),
    query("search").optional().isString().trim(),
    query("page").optional().isInt({ min: 1 }).toInt(),
    query("limit").optional().isInt({ min: 1, max: 100 }).toInt(),
  ],
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const result = await caseService.searchCases({
      ...req.query,
      page:  req.query.page  || 1,
      limit: req.query.limit || 20,
      role:  req.user.role,
      wallet: req.user.wallet,
    });
    res.json(result);
  })
);

// ── GET /api/cases/:caseId ────────────────────────────────────────────────────
router.get(
  "/:caseId",
  authenticate,
  [param("caseId").isInt({ min: 1 }).toInt()],
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const c = await caseService.getCaseById(req.params.caseId, req.user);
    if (!c) return res.status(404).json({ error: "Case not found" });
    res.json(c);
  })
);

// ── GET /api/cases/number/:caseNumber ─────────────────────────────────────────
router.get(
  "/number/:caseNumber",
  authenticate,
  asyncHandler(async (req, res) => {
    const c = await caseService.getCaseByNumber(req.params.caseNumber, req.user);
    if (!c) return res.status(404).json({ error: "Case not found" });
    res.json(c);
  })
);

// ── POST /api/cases ───────────────────────────────────────────────────────────
// File a new case (on-chain + off-chain index)
router.post(
  "/",
  authenticate,
  authorize(["lawyer", "clerk"]),
  [
    body("caseNumber").notEmpty().trim(),
    body("title").notEmpty().trim().isLength({ max: 300 }),
    body("caseType").isIn(["Civil", "Criminal", "Family", "Constitutional", "Commercial", "Labour"]),
    body("courtId").notEmpty().trim(),
    body("isPublic").isBoolean(),
    body("ipfsCID").notEmpty().trim(),
    body("parties").isArray({ min: 2 }),
    body("parties.*.name").notEmpty().trim(),
    body("parties.*.role").notEmpty().trim(),
  ],
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const result = await caseService.fileCase(req.body, req.user);
    res.status(201).json(result);
  })
);

// ── PATCH /api/cases/:caseId/status ──────────────────────────────────────────
router.patch(
  "/:caseId/status",
  authenticate,
  authorize(["judge", "clerk"]),
  [
    param("caseId").isInt({ min: 1 }).toInt(),
    body("status").isIn([
      "Filed", "UnderReview", "Scheduled", "Hearing",
      "Disposed", "Closed", "Appealed"
    ]),
  ],
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const result = await caseService.updateStatus(
      req.params.caseId, req.body.status, req.user
    );
    res.json(result);
  })
);

// ── PATCH /api/cases/:caseId/documents ───────────────────────────────────────
router.patch(
  "/:caseId/documents",
  authenticate,
  authorize(["lawyer", "clerk"]),
  [
    param("caseId").isInt({ min: 1 }).toInt(),
    body("ipfsCID").notEmpty().trim(),
  ],
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const result = await caseService.updateDocuments(
      req.params.caseId, req.body.ipfsCID, req.user
    );
    res.json(result);
  })
);

// ── GET /api/cases/:caseId/audit-trail ───────────────────────────────────────
// Returns on-chain event history for a case (immutable proof)
router.get(
  "/:caseId/audit-trail",
  authenticate,
  authorize(["judge", "clerk", "auditor", "admin"]),
  [param("caseId").isInt({ min: 1 }).toInt()],
  asyncHandler(async (req, res) => {
    const trail = await caseService.getAuditTrail(req.params.caseId);
    res.json(trail);
  })
);

module.exports = router;
