// backend/src/middleware/auth.js
const jwt     = require("jsonwebtoken");
const ethers  = require("ethers");
const { User } = require("../models");
const logger   = require("../utils/logger");

// ── JWT Authentication ────────────────────────────────────────────────────────
async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication required" });
  }

  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user    = await User.findOne({
      where:      { id: payload.sub, isActive: true },
      attributes: ["id", "name", "email", "role", "walletAddress", "courtId"],
    });

    if (!user) return res.status(401).json({ error: "User not found or inactive" });

    req.user = user.toJSON();
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ error: "Token expired", code: "TOKEN_EXPIRED" });
    }
    logger.warn("[auth] Invalid token:", err.message);
    return res.status(401).json({ error: "Invalid token" });
  }
}

// ── Role-based authorization ──────────────────────────────────────────────────
function authorize(roles = []) {
  if (typeof roles === "string") roles = [roles];
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "Not authenticated" });
    if (roles.length && !roles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Required role(s): ${roles.join(", ")}. Your role: ${req.user.role}`
      });
    }
    next();
  };
}

// ── Wallet signature authentication (EIP-191) ─────────────────────────────────
// Used as an alternative to password-based login.
// Flow: client gets nonce → signs message → server verifies → returns JWT
async function authenticateWallet(req, res) {
  const { walletAddress, signature, nonce } = req.body;

  if (!walletAddress || !signature || !nonce) {
    return res.status(400).json({ error: "walletAddress, signature and nonce are required" });
  }

  try {
    const message = `Sign this message to authenticate with Judicial System.\n\nNonce: ${nonce}\nTimestamp: ${Math.floor(Date.now() / 60000)}`;

    const recoveredAddress = ethers.utils.verifyMessage(message, signature);
    if (recoveredAddress.toLowerCase() !== walletAddress.toLowerCase()) {
      return res.status(401).json({ error: "Invalid wallet signature" });
    }

    let user = await User.findOne({ where: { walletAddress: walletAddress.toLowerCase() } });
    if (!user) {
      return res.status(404).json({ error: "No account found for this wallet. Contact administrator." });
    }

    if (!user.isActive) {
      return res.status(403).json({ error: "Account is deactivated" });
    }

    // Verify nonce matches stored nonce (prevent replay attacks)
    if (user.nonce !== nonce) {
      return res.status(401).json({ error: "Invalid nonce" });
    }

    // Rotate nonce after successful auth
    await user.update({ nonce: null, lastLogin: new Date() });

    const token = jwt.sign(
      { sub: user.id, role: user.role, wallet: user.walletAddress },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || "8h" }
    );

    return res.json({
      token,
      user: { id: user.id, name: user.name, role: user.role,
              walletAddress: user.walletAddress, courtId: user.courtId },
    });
  } catch (err) {
    logger.error("[auth] Wallet auth error:", err.message);
    return res.status(500).json({ error: "Authentication failed" });
  }
}

// ── Generate nonce for wallet sign-in ────────────────────────────────────────
async function generateNonce(req, res) {
  const { walletAddress } = req.params;
  if (!ethers.utils.isAddress(walletAddress)) {
    return res.status(400).json({ error: "Invalid wallet address" });
  }

  const user = await User.findOne({ where: { walletAddress: walletAddress.toLowerCase() } });
  if (!user) return res.status(404).json({ error: "Wallet not registered" });

  const nonce = require("crypto").randomBytes(16).toString("hex");
  await user.update({ nonce });

  return res.json({ nonce, walletAddress });
}

module.exports = { authenticate, authorize, authenticateWallet, generateNonce };
