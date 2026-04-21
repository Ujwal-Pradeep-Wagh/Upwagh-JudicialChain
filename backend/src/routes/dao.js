// backend/src/routes/dao.js
const router     = require("express").Router();
const { body, param, validationResult } = require("express-validator");
const { authenticate, authorize } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");
const { DAOProposal } = require("../models");

// ── GET /api/dao/proposals ────────────────────────────────────────────────────
router.get("/proposals", authenticate, asyncHandler(async (req, res) => {
  const proposals = await DAOProposal.findAll({ order: [["createdAt", "DESC"]] });
  res.json({ proposals });
}));

// ── GET /api/dao/proposals/:id ────────────────────────────────────────────────
router.get("/proposals/:id", authenticate, asyncHandler(async (req, res) => {
  const p = await DAOProposal.findOne({ where: { proposalId: req.params.id } });
  if (!p) return res.status(404).json({ error: "Proposal not found" });
  res.json(p);
}));

// ── POST /api/dao/proposals ───────────────────────────────────────────────────
router.post(
  "/proposals",
  authenticate,
  authorize(["admin"]),
  [
    body("description").notEmpty().trim(),
    body("proposalType").notEmpty().trim(),
  ],
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    // In full implementation this would call the DAO smart contract
    res.status(201).json({ message: "Proposal creation via smart contract - connect MetaMask on frontend" });
  })
);

module.exports = router;
