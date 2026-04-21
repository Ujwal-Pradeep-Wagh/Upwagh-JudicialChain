// backend/src/routes/auth.js
const router   = require("express").Router();
const bcrypt   = require("bcryptjs");
const jwt      = require("jsonwebtoken");
const { body, param, validationResult } = require("express-validator");
const { User } = require("../models");
const { authenticate, authenticateWallet, generateNonce } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");
const logger   = require("../utils/logger");

// ── POST /api/auth/login  (email + password) ──────────────────────────────────
router.post(
  "/login",
  [
    body("email").isEmail().normalizeEmail(),
    body("password").notEmpty(),
  ],
  asyncHandler(async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { email, password } = req.body;
    const user = await User.findOne({ where: { email } });

    if (!user || !user.isActive) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return res.status(401).json({ error: "Invalid email or password" });

    await user.update({ lastLogin: new Date() });

    const token = jwt.sign(
      { sub: user.id, role: user.role, wallet: user.walletAddress },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || "8h" }
    );

    logger.info(`[auth] Login: ${user.email} (${user.role})`);

    res.json({
      token,
      user: {
        id:            user.id,
        name:          user.name,
        email:         user.email,
        role:          user.role,
        walletAddress: user.walletAddress,
        courtId:       user.courtId,
      },
    });
  })
);

// ── GET  /api/auth/nonce/:walletAddress  (wallet sign-in step 1) ──────────────
router.get("/nonce/:walletAddress", asyncHandler(generateNonce));

// ── POST /api/auth/wallet  (wallet sign-in step 2) ───────────────────────────
router.post(
  "/wallet",
  [
    body("walletAddress").isEthereumAddress(),
    body("signature").notEmpty(),
    body("nonce").notEmpty(),
  ],
  asyncHandler(authenticateWallet)
);

// ── POST /api/auth/register  (admin creates new users) ───────────────────────
router.post(
  "/register",
  authenticate,
  [
    body("name").notEmpty().trim().isLength({ min: 2, max: 200 }),
    body("email").isEmail().normalizeEmail(),
    body("password").isLength({ min: 8 }),
    body("role").isIn(["admin", "judge", "lawyer", "clerk", "auditor", "public"]),
    body("walletAddress").optional().isEthereumAddress(),
    body("courtId").optional().trim(),
  ],
  asyncHandler(async (req, res) => {
    // Only admins can register users
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Only admins can register users" });
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { name, email, password, role, walletAddress, courtId } = req.body;

    const existing = await User.findOne({ where: { email } });
    if (existing) return res.status(409).json({ error: "Email already registered" });

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await User.create({
      name,
      email,
      passwordHash,
      role,
      walletAddress: walletAddress?.toLowerCase() || null,
      courtId:       courtId || null,
      isActive:      true,
    });

    logger.info(`[auth] User registered: ${email} (${role}) by admin ${req.user.email}`);

    res.status(201).json({
      id:            user.id,
      name:          user.name,
      email:         user.email,
      role:          user.role,
      walletAddress: user.walletAddress,
    });
  })
);

// ── GET /api/auth/me  (get current user) ─────────────────────────────────────
router.get("/me", authenticate, asyncHandler(async (req, res) => {
  const user = await User.findOne({
    where:      { id: req.user.id },
    attributes: ["id", "name", "email", "role", "walletAddress", "courtId", "lastLogin"],
  });
  res.json(user);
}));

// ── POST /api/auth/seed  (seed test users — dev only) ────────────────────────
router.post("/seed", asyncHandler(async (req, res) => {
  if (process.env.NODE_ENV === "production") {
    return res.status(403).json({ error: "Not available in production" });
  }

  const testUsers = [
    { name: "Admin User",    email: "admin@court.local",  password: "Admin@1234",  role: "admin",   walletAddress: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266" },
    { name: "Justice Mehra", email: "judge@court.local",  password: "Judge@1234",  role: "judge",   walletAddress: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8" },
    { name: "Adv. Sharma",   email: "lawyer@court.local", password: "Lawyer@1234", role: "lawyer",  walletAddress: "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC" },
    { name: "Clerk Patel",   email: "clerk@court.local",  password: "Clerk@1234",  role: "clerk",   walletAddress: "0x90F79bf6EB2c4f870365E785982E1f101E93b906" },
    { name: "Auditor Singh", email: "audit@court.local",  password: "Audit@1234",  role: "auditor", walletAddress: "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65" },
  ];

  const created = [];
  for (const u of testUsers) {
    const exists = await User.findOne({ where: { email: u.email } });
    if (!exists) {
      const hash = await bcrypt.hash(u.password, 12);
      const user = await User.create({
        name: u.name, email: u.email, passwordHash: hash,
        role: u.role, walletAddress: u.walletAddress.toLowerCase(),
        courtId: "COURT-MUMBAI-001", isActive: true,
      });
      created.push({ name: u.name, email: u.email, role: u.role });
    }
  }

  res.json({ seeded: created, message: `${created.length} test users created` });
}));

module.exports = router;
