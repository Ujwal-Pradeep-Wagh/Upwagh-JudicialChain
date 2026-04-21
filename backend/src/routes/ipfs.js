// backend/src/routes/ipfs.js
const router     = require("express").Router();
const multer     = require("multer");
const { authenticate } = require("../middleware/auth");
const ipfsSvc    = require("../services/ipfsService");
const asyncHandler = require("../utils/asyncHandler");

const upload = multer({
  storage: multer.memoryStorage(),
  limits:  { fileSize: 50 * 1024 * 1024, files: 20 },
  fileFilter: (req, file, cb) => {
    const allowed = [
      "application/pdf",
      "image/jpeg", "image/png", "image/gif",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain",
    ];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`File type not allowed: ${file.mimetype}`));
    }
  },
});

// ── POST /api/ipfs/upload ─────────────────────────────────────────────────────
router.post(
  "/upload",
  authenticate,
  upload.array("documents", 20),
  asyncHandler(async (req, res) => {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: "No files uploaded" });
    }

    let metadata = {};
    try {
      if (req.body.metadata) metadata = JSON.parse(req.body.metadata);
    } catch { /* ignore bad metadata JSON */ }

    if (req.files.length === 1) {
      const file   = req.files[0];
      const result = await ipfsSvc.uploadDocument(file.buffer, file.originalname, {
        ...metadata,
        mimeType:   file.mimetype,
        uploadedBy: req.user?.walletAddress || req.user?.id,
      });
      return res.json(result);
    }

    // Multiple files: upload each and return a manifest
    const fileResults = await Promise.all(req.files.map(f =>
      ipfsSvc.uploadDocument(f.buffer, f.originalname, { mimeType: f.mimetype })
    ));

    // Upload manifest JSON as the root CID
    const manifestCID = await ipfsSvc.uploadJSON({
      type:      "case-documents",
      files:     fileResults.map((r, i) => ({
        filename: req.files[i].originalname,
        cid:      r.cid,
        sha256:   r.sha256,
        size:     r.size,
      })),
      metadata,
      createdAt: new Date().toISOString(),
    });

    res.json({ cid: manifestCID, files: fileResults, count: fileResults.length });
  })
);

// ── GET /api/ipfs/verify/:cid ─────────────────────────────────────────────────
router.get("/verify/:cid", authenticate, asyncHandler(async (req, res) => {
  const meta = await ipfsSvc.getMetadata(req.params.cid);
  res.json({
    cid:        req.params.cid,
    reachable:  !!meta,
    metadata:   meta,
    gatewayUrl: ipfsSvc.getGatewayUrl(req.params.cid),
  });
}));

// ── GET /api/ipfs/status ──────────────────────────────────────────────────────
router.get("/status", asyncHandler(async (req, res) => {
  const available = await ipfsSvc.isIPFSAvailable();
  res.json({ available, gateway: process.env.IPFS_GATEWAY || "http://127.0.0.1:8080/ipfs" });
}));

module.exports = router;
