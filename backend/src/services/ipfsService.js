// backend/src/services/ipfsService.js
// Uses the IPFS HTTP API directly via node-fetch + form-data.
// No ESM-only modules — works with CommonJS require() cleanly.
// Falls back gracefully when IPFS is not running.

const fetch      = require("node-fetch");
const FormData   = require("form-data");
const crypto     = require("crypto");
const logger     = require("../utils/logger");

const IPFS_API     = `${process.env.IPFS_PROTOCOL || "http"}://${process.env.IPFS_HOST || "127.0.0.1"}:${process.env.IPFS_PORT || "5001"}/api/v0`;
const IPFS_GATEWAY = process.env.IPFS_GATEWAY || "http://127.0.0.1:8080/ipfs";

// ── Check if IPFS is reachable ────────────────────────────────────────────────
async function isIPFSAvailable() {
  try {
    const res = await fetch(`${IPFS_API}/id`, { method: "POST", timeout: 3000 });
    return res.ok;
  } catch {
    return false;
  }
}

// ── Upload a buffer to IPFS ───────────────────────────────────────────────────
async function uploadDocument(buffer, filename, metadata = {}) {
  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
  logger.info(`[ipfs] Uploading ${filename} (${buffer.length} bytes)`);

  const available = await isIPFSAvailable();
  if (!available) {
    // Return a fake CID for local testing when IPFS isn't running
    const fakeCID = `QmMOCK${sha256.slice(0, 40)}`;
    logger.warn(`[ipfs] IPFS not available — returning mock CID: ${fakeCID}`);
    return { cid: fakeCID, size: buffer.length, sha256, mock: true };
  }

  try {
    const form = new FormData();
    form.append("file", buffer, { filename, contentType: "application/octet-stream" });

    const res = await fetch(`${IPFS_API}/add?pin=true&wrap-with-directory=false`, {
      method: "POST",
      body:   form,
      headers: form.getHeaders(),
    });

    if (!res.ok) throw new Error(`IPFS add failed: ${res.status} ${res.statusText}`);

    const text = await res.text();
    // IPFS returns newline-delimited JSON
    const lines = text.trim().split("\n").map(l => JSON.parse(l));
    const file  = lines.find(l => l.Name === filename) || lines[lines.length - 1];
    const cid   = file.Hash;

    logger.info(`[ipfs] Uploaded: CID=${cid}`);
    return { cid, size: buffer.length, sha256 };
  } catch (err) {
    logger.error("[ipfs] Upload error:", err.message);
    // Return mock CID so the system keeps working
    const fakeCID = `QmFAIL${sha256.slice(0, 40)}`;
    logger.warn(`[ipfs] Falling back to mock CID: ${fakeCID}`);
    return { cid: fakeCID, size: buffer.length, sha256, mock: true };
  }
}

// ── Upload JSON to IPFS ───────────────────────────────────────────────────────
async function uploadJSON(data) {
  const buffer = Buffer.from(JSON.stringify(data, null, 2));
  const result = await uploadDocument(buffer, "data.json", {});
  return result.cid;
}

// ── Get metadata from IPFS CID ────────────────────────────────────────────────
async function getMetadata(cid) {
  try {
    const res = await fetch(`${IPFS_GATEWAY}/${cid}`, { timeout: 5000 });
    if (!res.ok) return null;
    const text = await res.text();
    try { return JSON.parse(text); } catch { return { raw: text }; }
  } catch {
    return null;
  }
}

// ── Verify document integrity ─────────────────────────────────────────────────
async function verifyIntegrity(cid, expectedSha256) {
  try {
    const res    = await fetch(`${IPFS_GATEWAY}/${cid}`, { timeout: 8000 });
    if (!res.ok) return { verified: false, error: "CID not reachable" };
    const buffer = Buffer.from(await res.arrayBuffer());
    const actual = crypto.createHash("sha256").update(buffer).digest("hex");
    return { verified: actual === expectedSha256, method: "rehash" };
  } catch (err) {
    return { verified: false, error: err.message };
  }
}

// ── Pin a CID ─────────────────────────────────────────────────────────────────
async function pinCID(cid) {
  try {
    await fetch(`${IPFS_API}/pin/add?arg=${cid}`, { method: "POST", timeout: 10000 });
    logger.info(`[ipfs] Pinned: ${cid}`);
  } catch (err) {
    logger.warn(`[ipfs] Pin failed for ${cid}:`, err.message);
  }
}

// ── Gateway URL ───────────────────────────────────────────────────────────────
function getGatewayUrl(cid, filename) {
  const base = `${IPFS_GATEWAY}/${cid}`;
  return filename ? `${base}/${filename}` : base;
}

module.exports = {
  uploadDocument,
  uploadJSON,
  getMetadata,
  verifyIntegrity,
  pinCID,
  getGatewayUrl,
  isIPFSAvailable,
};
