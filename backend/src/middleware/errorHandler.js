// backend/src/middleware/errorHandler.js
const logger = require("../utils/logger");

function errorHandler(err, req, res, next) {
  logger.error(`${req.method} ${req.path} — ${err.message}`, { stack: err.stack });

  // Sequelize validation errors
  if (err.name === "SequelizeValidationError" || err.name === "SequelizeUniqueConstraintError") {
    return res.status(400).json({
      error:   "Validation error",
      details: err.errors?.map(e => e.message),
    });
  }

  // ethers.js / blockchain errors
  if (err.code === "CALL_EXCEPTION" || err.code === "UNPREDICTABLE_GAS_LIMIT") {
    return res.status(400).json({
      error:   "Blockchain transaction failed",
      details: err.reason || err.message,
    });
  }

  // Multer file too large
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({ error: "File too large. Maximum 50MB per file." });
  }

  // JWT errors
  if (err.name === "JsonWebTokenError") {
    return res.status(401).json({ error: "Invalid token" });
  }

  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    error:   status === 500 ? "Internal server error" : err.message,
    ...(process.env.NODE_ENV === "development" ? { stack: err.stack } : {}),
  });
}

module.exports = { errorHandler };
