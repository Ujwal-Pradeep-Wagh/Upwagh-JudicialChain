// frontend/src/pages/CaseListPage.jsx
import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import api from "../utils/api";
import { formatDate, getStatusColor } from "../utils/format";
import LoadingSpinner from "../components/common/LoadingSpinner";

const STATUSES   = ["", "Filed","UnderReview","Scheduled","Hearing","Disposed","Closed","Appealed"];
const CASE_TYPES = ["", "Civil","Criminal","Family","Constitutional","Commercial","Labour"];

export default function CaseListPage() {
  const [cases,   setCases]   = useState([]);
  const [total,   setTotal]   = useState(0);
  const [page,    setPage]    = useState(1);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ search:"", status:"", caseType:"", courtId:"" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: 15, ...Object.fromEntries(Object.entries(filters).filter(([,v]) => v)) });
      const res = await api.get(`/cases?${params}`);
      setCases(res.data.cases || []);
      setTotal(res.data.total || 0);
    } catch { setCases([]); }
    finally { setLoading(false); }
  }, [page, filters]);

  useEffect(() => { load(); }, [load]);

  const updateFilter = (k) => (e) => { setFilters(f => ({ ...f, [k]: e.target.value })); setPage(1); };

  const pages = Math.ceil(total / 15);

  return (
    <div style={{ padding: "28px 40px", maxWidth: 1100, margin: "0 auto" }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:24 }}>
        <div>
          <h1 style={{ margin:0, fontSize:22, fontWeight:700 }}>Cases</h1>
          <p style={{ margin:"4px 0 0", fontSize:13, color:"#6b7280" }}>{total} total records on blockchain</p>
        </div>
        <Link to="/cases/file" style={{ background:"#2563eb", color:"#fff", padding:"9px 18px", borderRadius:8, textDecoration:"none", fontSize:13, fontWeight:600 }}>
          + File New Case
        </Link>
      </div>

      {/* Filters */}
      <div style={{ display:"flex", gap:12, marginBottom:20, flexWrap:"wrap" }}>
        <input
          placeholder="Search case no. or title…"
          value={filters.search}
          onChange={updateFilter("search")}
          style={{ flex:2, minWidth:200, padding:"8px 12px", border:"1px solid #d1d5db", borderRadius:7, fontSize:13 }}
        />
        <select value={filters.status} onChange={updateFilter("status")} style={selectStyle}>
          {STATUSES.map(s => <option key={s} value={s}>{s || "All Statuses"}</option>)}
        </select>
        <select value={filters.caseType} onChange={updateFilter("caseType")} style={selectStyle}>
          {CASE_TYPES.map(t => <option key={t} value={t}>{t || "All Types"}</option>)}
        </select>
        <input
          placeholder="Court ID…"
          value={filters.courtId}
          onChange={updateFilter("courtId")}
          style={{ width:140, padding:"8px 12px", border:"1px solid #d1d5db", borderRadius:7, fontSize:13 }}
        />
      </div>

      {/* Table */}
      <div style={{ background:"#fff", border:"1px solid #e5e7eb", borderRadius:10, overflow:"hidden" }}>
        {loading ? (
          <div style={{ padding:40, display:"flex", justifyContent:"center" }}><LoadingSpinner /></div>
        ) : cases.length === 0 ? (
          <div style={{ padding:40, textAlign:"center", color:"#9ca3af" }}>No cases found.</div>
        ) : (
          <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
            <thead>
              <tr style={{ background:"#f9fafb" }}>
                {["Case No.","Title","Type","Court","Status","Filed",""].map(h => (
                  <th key={h} style={{ padding:"10px 16px", textAlign:"left", color:"#6b7280", fontWeight:600, fontSize:12, whiteSpace:"nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cases.map(c => (
                <tr key={c.caseId} style={{ borderTop:"1px solid #f3f4f6" }} onMouseEnter={e=>e.currentTarget.style.background="#f9fafb"} onMouseLeave={e=>e.currentTarget.style.background=""}>
                  <td style={{ padding:"12px 16px", fontWeight:600, color:"#2563eb" }}>
                    <Link to={`/cases/${c.caseId}`} style={{ textDecoration:"none", color:"inherit" }}>
                      {c.caseNumber}
                    </Link>
                  </td>
                  <td style={{ padding:"12px 16px", maxWidth:240, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{c.title || "—"}</td>
                  <td style={{ padding:"12px 16px" }}>{c.caseType}</td>
                  <td style={{ padding:"12px 16px", color:"#6b7280" }}>{c.courtId}</td>
                  <td style={{ padding:"12px 16px" }}>
                    <span style={{ background: getStatusColor(c.status)+"18", color: getStatusColor(c.status), padding:"3px 9px", borderRadius:6, fontSize:11, fontWeight:600 }}>
                      {c.status}
                    </span>
                  </td>
                  <td style={{ padding:"12px 16px", color:"#6b7280", whiteSpace:"nowrap" }}>{formatDate(c.filedAt)}</td>
                  <td style={{ padding:"12px 16px" }}>
                    <Link to={`/cases/${c.caseId}`} style={{ color:"#2563eb", textDecoration:"none", fontSize:12 }}>View →</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {pages > 1 && (
        <div style={{ display:"flex", justifyContent:"center", gap:8, marginTop:20 }}>
          <button onClick={() => setPage(p => Math.max(1,p-1))} disabled={page===1} style={pageBtn}>← Prev</button>
          <span style={{ padding:"6px 12px", fontSize:13, color:"#374151" }}>Page {page} of {pages}</span>
          <button onClick={() => setPage(p => Math.min(pages,p+1))} disabled={page===pages} style={pageBtn}>Next →</button>
        </div>
      )}
    </div>
  );
}

const selectStyle = { padding:"8px 10px", border:"1px solid #d1d5db", borderRadius:7, fontSize:13, background:"#fff", minWidth:130 };
const pageBtn = { padding:"6px 14px", border:"1px solid #d1d5db", borderRadius:6, background:"#fff", cursor:"pointer", fontSize:13 };
