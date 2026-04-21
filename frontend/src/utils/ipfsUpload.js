// frontend/src/utils/ipfsUpload.js
// Thin wrapper around the backend /api/ipfs/upload endpoint.
// FileCasePage calls this to get a CID before filing on-chain.

import api from "./api";

/**
 * Upload one or more files to IPFS via the backend.
 * Returns { cid, files, sha256 }
 */
const ipfsUpload = async (files, metadata = {}, onProgress) => {
  const formData = new FormData();
  files.forEach((f) => formData.append("documents", f));
  formData.append("metadata", JSON.stringify(metadata));

  const res = await api.post("/ipfs/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: onProgress
      ? (e) => onProgress(Math.round((e.loaded * 100) / e.total))
      : undefined,
  });

  return res.data; // { cid, files?, sha256? }
};

export default ipfsUpload;
