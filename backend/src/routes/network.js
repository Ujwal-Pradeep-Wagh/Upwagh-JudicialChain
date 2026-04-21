// backend/src/routes/network.js
// Exposes blockchain and IPFS status for the frontend dashboard.

const router       = require("express").Router();
const asyncHandler = require("../utils/asyncHandler");
const blockchainSvc = require("../services/blockchainService");
const ipfsSvc      = require("../services/ipfsService");

// ── GET /api/network/status ───────────────────────────────────────────────────
router.get("/status", asyncHandler(async (req, res) => {
  const [blockchain, ipfsUp] = await Promise.all([
    blockchainSvc.getNetworkInfo(),
    ipfsSvc.isIPFSAvailable(),
  ]);

  res.json({
    blockchain: {
      connected:     !blockchain.error,
      chainId:       blockchain.chainId,
      networkName:   blockchain.name,
      latestBlock:   blockchain.latestBlock,
      relayerAddress:blockchain.relayerAddress,
      error:         blockchain.error || null,
    },
    ipfs: {
      connected: ipfsUp,
      gateway:   process.env.IPFS_GATEWAY || "http://127.0.0.1:8080/ipfs",
    },
    api: {
      version:     "1.0.0",
      environment: process.env.NODE_ENV || "development",
      timestamp:   new Date().toISOString(),
    },
  });
}));

// ── GET /api/network/contracts ────────────────────────────────────────────────
router.get("/contracts", asyncHandler(async (req, res) => {
  const addresses = require("../../deployment/addresses.json");
  res.json(addresses);
}));

module.exports = router;
