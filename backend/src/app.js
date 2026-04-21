// backend/src/app.js
require("dotenv").config();
const express        = require("express");
const cors           = require("cors");
const helmet         = require("helmet");
const morgan         = require("morgan");
const rateLimit      = require("express-rate-limit");
const { sequelize }  = require("./models");
const caseRoutes     = require("./routes/cases");
const hearingRoutes  = require("./routes/hearings");
const authRoutes     = require("./routes/auth");
const daoRoutes      = require("./routes/dao");
const ipfsRoutes     = require("./routes/ipfs");
const networkRoutes  = require("./routes/network");
const { errorHandler } = require("./middleware/errorHandler");
const logger         = require("./utils/logger");

const app = express();

// ── Security ──────────────────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({
  origin:      process.env.FRONTEND_ORIGIN || "http://localhost:3000",
  credentials: true,
}));

// ── Rate limiting ─────────────────────────────────────────────────────────────
app.use("/api/", rateLimit({
  windowMs: 15 * 60 * 1000,
  max:      200,
  message:  { error: "Too many requests, please try again later." },
}));

// ── Body parsing ──────────────────────────────────────────────────────────────
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// ── Request logging ───────────────────────────────────────────────────────────
app.use(morgan("dev", {
  stream: { write: (msg) => logger.info(msg.trim()) },
}));

// ── Health check ──────────────────────────────────────────────────────────────
app.get("/health", (req, res) =>
  res.json({ status: "ok", ts: Date.now(), service: "judicial-blockchain-api" })
);

// ── Routes ────────────────────────────────────────────────────────────────────
app.use("/api/auth",     authRoutes);
app.use("/api/cases",    caseRoutes);
app.use("/api/hearings", hearingRoutes);
app.use("/api/dao",      daoRoutes);
app.use("/api/ipfs",     ipfsRoutes);
app.use("/api/network",  networkRoutes);

// ── 404 catch-all ─────────────────────────────────────────────────────────────
app.use((req, res) => res.status(404).json({ error: `Route ${req.method} ${req.path} not found` }));

// ── Error handler ─────────────────────────────────────────────────────────────
app.use(errorHandler);

// ── Bootstrap ─────────────────────────────────────────────────────────────────
const PORT = parseInt(process.env.PORT || "4000");

async function start() {
  try {
    // Database
    await sequelize.authenticate();
    logger.info("✅ Database connection established.");
    await sequelize.sync({ alter: process.env.NODE_ENV !== "production" });
    logger.info("✅ Database models synced.");

    // Start HTTP server
    app.listen(PORT, "0.0.0.0", () => {
      logger.info(`✅ Judicial Blockchain API running on port ${PORT}`);
      logger.info(`   Health:   http://localhost:${PORT}/health`);
      logger.info(`   Frontend: ${process.env.FRONTEND_ORIGIN || "http://localhost:3000"}`);
    });

    // Start blockchain event listener (non-blocking — fails gracefully if node is down)
    setTimeout(async () => {
      try {
        const { startListening } = require("./services/eventListener");
        await startListening();
        logger.info("✅ Blockchain event listener started.");
      } catch (err) {
        logger.warn("⚠️  Event listener not started (blockchain node may be offline):", err.message);
        logger.warn("   Events will be caught when the node comes online or you can re-index manually.");
      }
    }, 2000); // 2s delay — give DB time to fully settle

  } catch (err) {
    logger.error("❌ Failed to start server:", err.message);
    logger.error(err.stack);
    process.exit(1);
  }
}

start();
module.exports = app;
