// frontend/src/pages/HearingPage.jsx
import React, { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth }  from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import api from "../utils/api";

const OUTCOMES = [
  "Adjourned","PartHeard","Concluded","ExPartePassed",
  "Dismissed","SettledOutOfCourt","JudgmentReserved","JudgmentPronounced",
];

export default function HearingPage() {
  const { caseId } = useParams();
  const navigate   = useNavigate();
  const { user }   = useAuth();
  const { addToast } = useToast();
  const [saving,   setSaving]   = useState(false);
  const [form, setForm] = useState({
    scheduledAt:     "",
    actuallyHeldAt:  "",
    nextHearingDate: "",
    presidingJudge:  user?.walletAddress || "",
    outcome:         "Adjourned",
    orderSummary:    "",
    ipfsCID:         "",
  });

  const update = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.ipfsCID.trim()) { addToast("Upload an order document to IPFS first.", "error"); return; }
    setSaving(true);
    try {
      const payload = { ...form, caseId: parseInt(caseId) };
      const res = await api.post("/hearings", payload);
      addToast(`Hearing logged on-chain! ID: ${res.data.hearingId}`, "success");
      navigate(`/cases/${caseId}`);
    } catch (err) {
      addToast(`Error: ${err?.error || err?.message || "Unknown error"}`, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ padding:"32px 40px", maxWidth:680, margin:"0 auto" }}>
      <button onClick={() => navigate(-1)} style={{ background:"none", border:"none", color:"#2563eb", cursor:"pointer", fontSize:13, marginBottom:16, padding:0 }}>
        ← Back to Case
      </button>
      <h1 style={{ fontSize:22, fontWeight:700, margin:"0 0 6px" }}>Log Hearing — Case #{caseId}</h1>
      <p style={{ color:"#6b7280", fontSize:13, margin:"0 0 28px" }}>This record will be permanently stored on the blockchain.</p>

      <form onSubmit={handleSubmit} style={{ display:"flex", flexDirection:"column", gap:18 }}>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
          <div>
            <label style={lbl}>Scheduled Date &amp; Time *</label>
            <input type="datetime-local" value={form.scheduledAt} onChange={update("scheduledAt")} required style={inp} />
          </div>
          <div>
            <label style={lbl}>Actually Held At *</label>
            <input type="datetime-local" value={form.actuallyHeldAt} onChange={update("actuallyHeldAt")} required style={inp} />
          </div>
        </div>

        <div>
          <label style={lbl}>Next Hearing Date (leave blank if disposed)</label>
          <input type="datetime-local" value={form.nextHearingDate} onChange={update("nextHearingDate")} style={inp} />
        </div>

        <div>
          <label style={lbl}>Presiding Judge Wallet Address *</label>
          <input type="text" value={form.presidingJudge} onChange={update("presidingJudge")} placeholder="0x..." required style={inp} />
        </div>

        <div>
          <label style={lbl}>Hearing Outcome *</label>
          <select value={form.outcome} onChange={update("outcome")} required style={inp}>
            {OUTCOMES.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>

        <div>
          <label style={lbl}>Order Summary * <span style={{ color:"#9ca3af", fontWeight:400 }}>(stored on-chain)</span></label>
          <textarea
            value={form.orderSummary} onChange={update("orderSummary")} required
            rows={4} maxLength={2000} placeholder="Brief summary of the court's order…"
            style={{ ...inp, resize:"vertical" }}
          />
          <span style={{ fontSize:11, color:"#9ca3af" }}>{form.orderSummary.length}/2000 chars</span>
        </div>

        <div>
          <label style={lbl}>Order Document IPFS CID *</label>
          <input
            type="text" value={form.ipfsCID} onChange={update("ipfsCID")} required
            placeholder="QmXxx... (upload the signed order PDF to IPFS first)"
            style={inp}
          />
          <p style={{ margin:"4px 0 0", fontSize:12, color:"#6b7280" }}>
            Upload the signed order PDF via the <strong>Documents</strong> tab on the case page, then paste the CID here.
          </p>
        </div>

        <div style={{ background:"#fef9c3", border:"1px solid #fde047", borderRadius:8, padding:"12px 16px", display:"flex", gap:10 }}>
          <span>⚠️</span>
          <p style={{ margin:0, fontSize:12, color:"#713f12" }}>
            Once submitted, this hearing record <strong>cannot be deleted or modified</strong>. Verify all details before proceeding.
          </p>
        </div>

        <button type="submit" disabled={saving} style={{
          padding:"11px 0", borderRadius:8, border:"none",
          background: saving ? "#93c5fd" : "#2563eb", color:"#fff",
          fontWeight:700, fontSize:14, cursor: saving ? "default" : "pointer",
        }}>
          {saving ? "Recording on Blockchain…" : "⛓️  Log Hearing on Blockchain"}
        </button>
      </form>
    </div>
  );
}

const lbl = { display:"block", fontSize:12, fontWeight:600, color:"#374151", marginBottom:5 };
const inp = { width:"100%", padding:"9px 12px", border:"1px solid #d1d5db", borderRadius:7, fontSize:13, boxSizing:"border-box", outline:"none" };
