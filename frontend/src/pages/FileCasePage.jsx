// frontend/src/pages/FileCasePage.jsx
import React, { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth }     from "../context/AuthContext";
import { useToast }    from "../context/ToastContext";
import ipfsUpload      from "../utils/ipfsUpload";
import api             from "../utils/api";
import "./FileCasePage.css";

const CASE_TYPES = ["Civil","Criminal","Family","Constitutional","Commercial","Labour"];
const PARTY_ROLES = ["Petitioner","Respondent","Intervenor","Third Party"];

export default function FileCasePage() {
  const navigate    = useNavigate();
  const { user }    = useAuth();
  const { addToast } = useToast();

  const [step,         setStep]         = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [txStatus,     setTxStatus]     = useState(null);
  const [form, setForm] = useState({
    caseNumber: "", title: "", caseType: "Civil", courtId: "", isPublic: true,
  });
  const [parties, setParties] = useState([
    { name: "", role: "Petitioner", walletAddress: "" },
    { name: "", role: "Respondent", walletAddress: "" },
  ]);
  const [files,     setFiles]     = useState([]);
  const [ipfsCID,   setIpfsCID]   = useState(null);
  const [uploadPct, setUploadPct] = useState(0);

  // ── Form helpers ────────────────────────────────────────────────────────────
  const updateForm = (field) => (e) =>
    setForm(f => ({ ...f, [field]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const updateParty = (idx, field) => (e) =>
    setParties(ps => ps.map((p, i) => i === idx ? { ...p, [field]: e.target.value } : p));

  const addParty    = () => setParties(ps => [...ps, { name:"", role:"Intervenor", walletAddress:"" }]);
  const removeParty = (idx) => setParties(ps => ps.filter((_, i) => i !== idx));

  const handleFileSelect = (e) => setFiles(prev => [...prev, ...Array.from(e.target.files)]);
  const removeFile       = (idx) => setFiles(fs => fs.filter((_, i) => i !== idx));

  // ── IPFS Upload ──────────────────────────────────────────────────────────────
  const handleUploadToIPFS = useCallback(async () => {
    if (files.length === 0) { addToast("Select at least one document first.", "error"); return; }
    setTxStatus("uploading");
    setUploadPct(0);
    try {
      const result = await ipfsUpload(files, {
        caseNumber:  form.caseNumber,
        uploadedBy:  user?.walletAddress || user?.id,
        uploadedAt:  new Date().toISOString(),
      }, (pct) => setUploadPct(pct));
      setIpfsCID(result.cid);
      addToast(`Uploaded to IPFS! CID: ${result.cid.slice(0,20)}…`, "success");
    } catch (err) {
      addToast(`Upload failed: ${err?.error || err?.message || "Unknown error"}`, "error");
    } finally {
      setTxStatus(null);
    }
  }, [files, form.caseNumber, user, addToast]);

  // ── Submit case ──────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!ipfsCID) { addToast("Upload documents to IPFS first.", "error"); return; }
    setIsSubmitting(true);
    try {
      setTxStatus("signing");
      const payload = {
        caseNumber: form.caseNumber.trim(),
        title:      form.title.trim(),
        caseType:   form.caseType,
        courtId:    form.courtId.trim(),
        isPublic:   form.isPublic,
        ipfsCID,
        parties: parties.map(p => ({
          name:          p.name.trim(),
          role:          p.role,
          walletAddress: p.walletAddress.trim() || "0x0000000000000000000000000000000000000000",
        })),
      };
      setTxStatus("confirming");
      const res = await api.post("/cases", payload);
      setTxStatus("done");
      addToast(`Case filed on blockchain! ID: ${res.data.caseId}`, "success");
      navigate(`/cases/${res.data.caseId}`);
    } catch (err) {
      addToast(`Failed: ${err?.error || err?.errors?.[0]?.msg || err?.message || "Unknown error"}`, "error");
    } finally {
      setIsSubmitting(false);
      setTxStatus(null);
    }
  };

  const canProceed = () => {
    if (step === 1) return form.caseNumber.trim() && form.title.trim() && form.courtId.trim();
    if (step === 2) return parties.every(p => p.name.trim() && p.role);
    if (step === 3) return files.length > 0;
    return true;
  };

  return (
    <div className="file-case-container">
      {/* Header */}
      <div className="file-case-header">
        <h1>File New Case</h1>
        <p className="subtitle">Case details will be permanently recorded on the blockchain</p>
      </div>

      {/* Step indicator */}
      <div className="step-indicator">
        {["Case Details","Parties","Documents","Review"].map((label, i) => (
          <div key={i} className={`step ${step > i+1 ? "done" : ""} ${step === i+1 ? "active" : ""}`}>
            <div className="step-number">{step > i+1 ? "✓" : i+1}</div>
            <span>{label}</span>
          </div>
        ))}
      </div>

      <div className="step-content">

        {/* ── Step 1: Case Details ─────────────────────────────────────────── */}
        {step === 1 && (
          <div className="form-section">
            <div className="form-row">
              <div className="form-group">
                <label>Case Number *</label>
                <input type="text" placeholder="e.g. CIV/2024/001"
                  value={form.caseNumber} onChange={updateForm("caseNumber")} />
              </div>
              <div className="form-group">
                <label>Case Type *</label>
                <select value={form.caseType} onChange={updateForm("caseType")}>
                  {CASE_TYPES.map(t => <option key={t}>{t}</option>)}
                </select>
              </div>
            </div>
            <div className="form-group">
              <label>Case Title *</label>
              <input type="text" placeholder="e.g. Sharma vs Mehta Property Dispute"
                value={form.title} onChange={updateForm("title")} />
            </div>
            <div className="form-group">
              <label>Court ID *</label>
              <input type="text" placeholder="e.g. COURT-MUMBAI-001"
                value={form.courtId} onChange={updateForm("courtId")} />
            </div>
            <div className="form-group checkbox-group">
              <label>
                <input type="checkbox" checked={form.isPublic} onChange={updateForm("isPublic")} />
                Make judgment publicly visible
              </label>
              <span className="hint">Public cases can be searched without login.</span>
            </div>
          </div>
        )}

        {/* ── Step 2: Parties ──────────────────────────────────────────────── */}
        {step === 2 && (
          <div className="form-section">
            <p className="section-hint">Add all parties involved. Minimum 2 required (Petitioner + Respondent).</p>
            {parties.map((party, idx) => (
              <div key={idx} className="party-card">
                <div className="party-header">
                  <span>Party {idx + 1}</span>
                  {idx >= 2 && <button className="btn-remove" onClick={() => removeParty(idx)}>✕ Remove</button>}
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Full Name *</label>
                    <input type="text" placeholder="Party full name"
                      value={party.name} onChange={updateParty(idx, "name")} />
                  </div>
                  <div className="form-group">
                    <label>Role *</label>
                    <select value={party.role} onChange={updateParty(idx, "role")}>
                      {PARTY_ROLES.map(r => <option key={r}>{r}</option>)}
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label>Wallet Address (optional)</label>
                  <input type="text" placeholder="0x... (leave blank if not on blockchain)"
                    value={party.walletAddress} onChange={updateParty(idx, "walletAddress")} />
                </div>
              </div>
            ))}
            <button className="btn-secondary" onClick={addParty}>+ Add Another Party</button>
          </div>
        )}

        {/* ── Step 3: Documents ────────────────────────────────────────────── */}
        {step === 3 && (
          <div className="form-section">
            <p className="section-hint">
              Upload case documents to IPFS. The CID (unique hash) will be stored on the blockchain as proof.
              If IPFS is not running, a mock CID is used — you can still test the full flow.
            </p>

            <div className="dropzone"
              onDragOver={e => e.preventDefault()}
              onDrop={e => { e.preventDefault(); setFiles(prev => [...prev, ...Array.from(e.dataTransfer.files)]); }}>
              <span style={{fontSize:32}}>📄</span>
              <span>Drag &amp; drop files here, or</span>
              <label className="btn-upload">
                Browse Files
                <input type="file" multiple accept=".pdf,.doc,.docx,.jpg,.png,.txt"
                  onChange={handleFileSelect} hidden />
              </label>
              <span className="hint">PDF, DOC, DOCX, JPG, PNG, TXT — max 50MB each</span>
            </div>

            {files.length > 0 && (
              <div className="file-list">
                {files.map((f, i) => (
                  <div key={i} className="file-item">
                    <span className="file-icon">📄</span>
                    <span className="file-name">{f.name}</span>
                    <span className="file-size">({(f.size/1024).toFixed(1)} KB)</span>
                    <button onClick={() => removeFile(i)}>✕</button>
                  </div>
                ))}
              </div>
            )}

            {files.length > 0 && !ipfsCID && (
              <button className="btn-primary" onClick={handleUploadToIPFS}
                disabled={txStatus === "uploading"}>
                {txStatus === "uploading"
                  ? `Uploading to IPFS… ${uploadPct}%`
                  : "⬆ Upload to IPFS"}
              </button>
            )}

            {ipfsCID && (
              <div className="cid-badge">
                <span>✅ IPFS CID:</span>
                <code>{ipfsCID}</code>
              </div>
            )}
          </div>
        )}

        {/* ── Step 4: Review ───────────────────────────────────────────────── */}
        {step === 4 && (
          <div className="form-section review-section">
            <div className="review-block">
              <h3>Case Details</h3>
              <table><tbody>
                <tr><td>Case Number</td><td>{form.caseNumber}</td></tr>
                <tr><td>Title</td>       <td>{form.title}</td></tr>
                <tr><td>Type</td>        <td>{form.caseType}</td></tr>
                <tr><td>Court</td>       <td>{form.courtId}</td></tr>
                <tr><td>Visibility</td>  <td>{form.isPublic ? "Public" : "Private"}</td></tr>
              </tbody></table>
            </div>

            <div className="review-block">
              <h3>Parties ({parties.length})</h3>
              {parties.map((p, i) => (
                <div key={i} className="review-party">
                  <strong>{p.role}:</strong> {p.name}
                </div>
              ))}
            </div>

            <div className="review-block">
              <h3>Documents</h3>
              <p style={{margin:"0 0 4px",fontSize:13}}>{files.length} file(s) uploaded</p>
              <span className="cid-small">{ipfsCID}</span>
            </div>

            <div className="blockchain-notice">
              <span>⛓️</span>
              <p>
                By submitting, you are sending a blockchain transaction.
                This record will be <strong>permanent and immutable</strong>.
                Verify all details before proceeding.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="step-nav">
        {step > 1 && (
          <button className="btn-secondary" onClick={() => setStep(s => s-1)} disabled={isSubmitting}>
            ← Back
          </button>
        )}
        {step < 4 && (
          <button className="btn-primary" onClick={() => setStep(s => s+1)} disabled={!canProceed()}>
            Next →
          </button>
        )}
        {step === 4 && (
          <button className="btn-primary btn-submit" onClick={handleSubmit}
            disabled={isSubmitting || !ipfsCID}>
            {isSubmitting
              ? txStatus === "signing"    ? "⏳ Sign in MetaMask…"
              : txStatus === "confirming" ? "⏳ Confirming on-chain…"
              : "⏳ Filing…"
              : "⛓️  File Case on Blockchain"}
          </button>
        )}
      </div>
    </div>
  );
}
