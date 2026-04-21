// frontend/src/pages/AuditPage.jsx
import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../utils/api";
import { shortAddress } from "../utils/format";

export default function AuditPage() {
  const { caseId } = useParams();
  const navigate   = useNavigate();
  const [trail, setTrail] = useState({ onChain: [], offChain: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/cases/${caseId}/audit-trail`)
      .then(res => setTrail(res.data || { onChain:[], offChain:[] }))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [caseId]);

  const typeColor = { CaseFiled:"#2563eb", StatusUpdated:"#d97706", DocumentUpdated:"#7c3aed", HearingLogged:"#16a34a" };

  return (
    <div style={{ padding:"28px 40px", maxWidth:900, margin:"0 auto" }}>
      <button onClick={() => navigate(-1)} style={{ background:"none", border:"none", color:"#2563eb", cursor:"pointer", fontSize:13, marginBottom:16 }}>← Back</button>
      <h1 style={{ fontSize:22, fontWeight:700, margin:"0 0 6px" }}>Blockchain Audit Trail — Case #{caseId}</h1>
      <p style={{ color:"#6b7280", fontSize:13, margin:"0 0 24px" }}>
        Every event below is permanently recorded on the Ethereum blockchain and cannot be altered.
      </p>

      {loading ? <p>Loading…</p> : trail.onChain.length === 0 ? (
        <div style={{ background:"#f9fafb", borderRadius:10, padding:40, textAlign:"center", color:"#9ca3af" }}>
          No on-chain events found for this case.<br />
          <small>Ensure the blockchain node is running and the case was filed on-chain.</small>
        </div>
      ) : (
        <div style={{ position:"relative" }}>
          {trail.onChain.map((e, i) => (
            <div key={i} style={{ display:"flex", gap:16, marginBottom:20 }}>
              <div style={{ display:"flex", flexDirection:"column", alignItems:"center" }}>
                <div style={{ width:12, height:12, borderRadius:"50%", background: typeColor[e.type] || "#6b7280", marginTop:4 }} />
                {i < trail.onChain.length-1 && <div style={{ width:2, flex:1, background:"#e5e7eb", marginTop:4 }} />}
              </div>
              <div style={{ background:"#fff", border:"1px solid #e5e7eb", borderRadius:8, padding:"12px 16px", flex:1 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                  <span style={{ background: (typeColor[e.type]||"#6b7280")+"18", color: typeColor[e.type]||"#6b7280", fontSize:11, fontWeight:600, padding:"2px 8px", borderRadius:5 }}>{e.type}</span>
                  <span style={{ fontSize:11, color:"#9ca3af" }}>Block #{e.blockNumber}</span>
                </div>
                {e.data && <pre style={{ margin:"8px 0 0", fontSize:11, color:"#374151", background:"#f9fafb", padding:"8px 10px", borderRadius:6, overflow:"auto" }}>{JSON.stringify(e.data, null, 2)}</pre>}
                <a href={`${process.env.REACT_APP_EXPLORER_URL || "#"}/tx/${e.txHash}`} target="_blank" rel="noreferrer" style={{ fontSize:11, color:"#2563eb", marginTop:6, display:"block" }}>
                  Tx: {shortAddress(e.txHash)}
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
