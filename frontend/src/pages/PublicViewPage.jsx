// frontend/src/pages/PublicViewPage.jsx
import React, { useState } from "react";
import { Link } from "react-router-dom";
import api from "../utils/api";
import { formatDate, getStatusColor } from "../utils/format";

export default function PublicViewPage() {
  const [query,  setQuery]  = useState("");
  const [result, setResult] = useState(null);
  const [error,  setError]  = useState("");
  const [loading,setLoading]= useState(false);

  const search = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true); setError(""); setResult(null);
    try {
      const res = await api.get(`/cases/number/${encodeURIComponent(query.trim())}`);
      setResult(res.data);
    } catch {
      setError("Case not found or not publicly accessible.");
    } finally { setLoading(false); }
  };

  return (
    <div style={{ minHeight:"80vh", display:"flex", flexDirection:"column", alignItems:"center", padding:"60px 20px" }}>
      <span style={{ fontSize:48, marginBottom:12 }}>⚖️</span>
      <h1 style={{ fontSize:26, fontWeight:700, margin:"0 0 8px", textAlign:"center" }}>Public Case Search</h1>
      <p style={{ color:"#6b7280", marginBottom:32, textAlign:"center", maxWidth:480 }}>
        Search for publicly available judgments and case status by entering the case number below.
      </p>

      <form onSubmit={search} style={{ display:"flex", gap:10, width:"100%", maxWidth:480 }}>
        <input
          value={query} onChange={e => setQuery(e.target.value)}
          placeholder="Enter case number e.g. CIV/2024/001"
          style={{ flex:1, padding:"10px 14px", border:"1px solid #d1d5db", borderRadius:8, fontSize:14 }}
        />
        <button type="submit" disabled={loading} style={{ padding:"10px 20px", background:"#2563eb", color:"#fff", border:"none", borderRadius:8, fontWeight:600, cursor:"pointer" }}>
          {loading ? "…" : "Search"}
        </button>
      </form>

      {error && <p style={{ color:"#dc2626", marginTop:16 }}>{error}</p>}

      {result && (
        <div style={{ background:"#fff", border:"1px solid #e5e7eb", borderRadius:10, padding:24, marginTop:28, width:"100%", maxWidth:560 }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:16 }}>
            <div>
              <h2 style={{ margin:0, fontSize:17, fontWeight:700 }}>{result.title}</h2>
              <span style={{ fontSize:13, color:"#6b7280" }}>{result.caseNumber} · {result.caseType}</span>
            </div>
            <span style={{ background: getStatusColor(result.status)+"18", color: getStatusColor(result.status), padding:"4px 10px", borderRadius:6, fontSize:12, fontWeight:600 }}>{result.status}</span>
          </div>
          <dl style={{ display:"grid", gridTemplateColumns:"140px 1fr", gap:"8px 0", fontSize:13, margin:0 }}>
            <dt style={{ color:"#9ca3af", fontWeight:500 }}>Court</dt><dd style={{ margin:0 }}>{result.courtId}</dd>
            <dt style={{ color:"#9ca3af", fontWeight:500 }}>Filed</dt><dd style={{ margin:0 }}>{formatDate(result.filedAt)}</dd>
            {result.ipfsCID && <>
              <dt style={{ color:"#9ca3af", fontWeight:500 }}>Documents</dt>
              <dd style={{ margin:0 }}>
                <a href={`https://ipfs.io/ipfs/${result.ipfsCID}`} target="_blank" rel="noreferrer" style={{ color:"#2563eb" }}>View on IPFS ↗</a>
              </dd>
            </>}
          </dl>
        </div>
      )}
    </div>
  );
}
