// frontend/src/pages/Dashboard.jsx
import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useWeb3 } from "../context/Web3Context";
import api from "../utils/api";
import { formatDate, getStatusColor, shortAddress } from "../utils/format";

const ROLE_ACTIONS = {
  lawyer:  [{ to:"/cases/file", label:"📝 File New Case", primary:true }, { to:"/cases", label:"📂 My Cases" }],
  clerk:   [{ to:"/cases/file", label:"📝 Register Case", primary:true }, { to:"/cases", label:"📂 All Cases" }],
  judge:   [{ to:"/cases",      label:"📋 My Docket",     primary:true }],
  auditor: [{ to:"/cases",      label:"🔍 Browse Cases",  primary:true }],
  admin:   [{ to:"/cases",      label:"📂 All Cases",     primary:true }, { to:"/dao", label:"⚖️ Governance" }],
  public:  [{ to:"/public",     label:"🔎 Search Cases",  primary:true }],
};

export default function Dashboard() {
  const { user }  = useAuth();
  const { isConnected, account } = useWeb3();
  const [stats,   setStats]   = useState({ total:0, filed:0, hearing:0, disposed:0 });
  const [recent,  setRecent]  = useState([]);
  const [network, setNetwork] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadDashboard(); }, []);

  const loadDashboard = async () => {
    try {
      const [casesRes, netRes] = await Promise.allSettled([
        api.get("/cases?limit=5"),
        api.get("/network/status"),
      ]);

      if (casesRes.status === "fulfilled") {
        const cases = casesRes.value.data?.cases || [];
        const total = casesRes.value.data?.total || 0;
        setRecent(cases);
        setStats({
          total,
          filed:    cases.filter(c => c.status === "Filed").length,
          hearing:  cases.filter(c => c.status === "Hearing").length,
          disposed: cases.filter(c => c.status === "Disposed").length,
        });
      }
      if (netRes.status === "fulfilled") {
        setNetwork(netRes.value.data);
      }
    } catch {}
    finally { setLoading(false); }
  };

  const statCards = [
    { label:"Total Cases",  value:stats.total,    color:"#2563eb", icon:"📂" },
    { label:"Newly Filed",  value:stats.filed,    color:"#d97706", icon:"📋" },
    { label:"In Hearing",   value:stats.hearing,  color:"#7c3aed", icon:"🏛️" },
    { label:"Disposed",     value:stats.disposed, color:"#16a34a", icon:"✅" },
  ];

  const bcOk   = network?.blockchain?.connected;
  const ipfsOk = network?.ipfs?.connected;

  return (
    <div style={{ padding:"32px 40px", maxWidth:1100, margin:"0 auto" }}>

      {/* Welcome */}
      <div style={{ marginBottom:28 }}>
        <h1 style={{ margin:0, fontSize:24, fontWeight:700, color:"#111827" }}>
          Welcome, {user?.name} 👋
        </h1>
        <p style={{ margin:"5px 0 0", color:"#6b7280", fontSize:13 }}>
          Role: <strong style={{ color:"#2563eb" }}>{user?.role}</strong>
          {user?.courtId && <> &nbsp;·&nbsp; Court: <strong>{user.courtId}</strong></>}
        </p>
      </div>

      {/* Service status bar */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:10, marginBottom:28 }}>
        {[
          { label:"Blockchain",  ok:bcOk,       detail: bcOk   ? `Chain ${network?.blockchain?.chainId} · Block ${network?.blockchain?.latestBlock}` : "Not connected" },
          { label:"IPFS",        ok:ipfsOk,      detail: ipfsOk  ? "Node running"                                                                           : "Not running (mock CIDs used)" },
          { label:"MetaMask",    ok:isConnected, detail: isConnected ? shortAddress(account) : "Not connected" },
        ].map(s => (
          <div key={s.label} style={{
            background: s.ok ? "#f0fdf4" : "#fffbeb",
            border: `1px solid ${s.ok ? "#bbf7d0" : "#fde68a"}`,
            borderRadius:8, padding:"10px 14px",
            display:"flex", alignItems:"center", gap:10, fontSize:12,
          }}>
            <span style={{ fontSize:16 }}>{s.ok ? "✅" : "⚠️"}</span>
            <div>
              <div style={{ fontWeight:600, color: s.ok ? "#15803d" : "#b45309" }}>{s.label}</div>
              <div style={{ color:"#6b7280" }}>{loading ? "Checking…" : s.detail}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Stat cards */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:14, marginBottom:28 }}>
        {statCards.map(s => (
          <div key={s.label} style={{
            background:"#fff", border:"1px solid #e5e7eb", borderRadius:10,
            padding:"18px 22px", borderLeft:`4px solid ${s.color}`,
          }}>
            <div style={{ fontSize:22, marginBottom:6 }}>{s.icon}</div>
            <div style={{ fontSize:26, fontWeight:700, color:s.color }}>{loading ? "—" : s.value}</div>
            <div style={{ fontSize:11, color:"#6b7280", fontWeight:600, marginTop:2, textTransform:"uppercase", letterSpacing:"0.3px" }}>{s.label}</div>
          </div>
        ))}
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 280px", gap:22 }}>

        {/* Recent cases */}
        <div style={{ background:"#fff", border:"1px solid #e5e7eb", borderRadius:10, overflow:"hidden" }}>
          <div style={{ padding:"14px 20px", borderBottom:"1px solid #f3f4f6", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
            <h2 style={{ margin:0, fontSize:14, fontWeight:600 }}>Recent Cases</h2>
            <Link to="/cases" style={{ fontSize:12, color:"#2563eb", textDecoration:"none" }}>View all →</Link>
          </div>
          {loading ? (
            <div style={{ padding:30, textAlign:"center", color:"#9ca3af", fontSize:13 }}>Loading…</div>
          ) : recent.length === 0 ? (
            <div style={{ padding:30, textAlign:"center", color:"#9ca3af", fontSize:13 }}>
              No cases yet.{" "}
              {["lawyer","clerk"].includes(user?.role) && (
                <Link to="/cases/file" style={{ color:"#2563eb" }}>File the first one →</Link>
              )}
            </div>
          ) : (
            <table style={{ width:"100%", borderCollapse:"collapse", fontSize:12 }}>
              <thead>
                <tr style={{ background:"#f9fafb" }}>
                  {["Case No.","Title","Type","Status","Filed"].map(h => (
                    <th key={h} style={{ padding:"9px 14px", textAlign:"left", color:"#6b7280", fontWeight:600, fontSize:11 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recent.map(c => (
                  <tr key={c.caseId} style={{ borderTop:"1px solid #f3f4f6" }}>
                    <td style={{ padding:"10px 14px" }}>
                      <Link to={`/cases/${c.caseId}`} style={{ color:"#2563eb", textDecoration:"none", fontWeight:600 }}>
                        {c.caseNumber}
                      </Link>
                    </td>
                    <td style={{ padding:"10px 14px", maxWidth:180, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", color:"#374151" }}>{c.title || "—"}</td>
                    <td style={{ padding:"10px 14px", color:"#6b7280" }}>{c.caseType}</td>
                    <td style={{ padding:"10px 14px" }}>
                      <span style={{ background:getStatusColor(c.status)+"18", color:getStatusColor(c.status), padding:"2px 7px", borderRadius:5, fontSize:10, fontWeight:700 }}>
                        {c.status}
                      </span>
                    </td>
                    <td style={{ padding:"10px 14px", color:"#9ca3af", whiteSpace:"nowrap" }}>{formatDate(c.filedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Quick actions + contract info */}
        <div>
          <div style={{ background:"#fff", border:"1px solid #e5e7eb", borderRadius:10, padding:18, marginBottom:14 }}>
            <h2 style={{ margin:"0 0 14px", fontSize:13, fontWeight:600, color:"#111827" }}>Quick Actions</h2>
            <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              {(ROLE_ACTIONS[user?.role] || []).map(a => (
                <Link key={a.to} to={a.to} style={{
                  display:"block", padding:"9px 13px", borderRadius:7, textDecoration:"none", fontSize:13, fontWeight:600,
                  background: a.primary ? "#2563eb" : "#f3f4f6",
                  color:      a.primary ? "#fff"    : "#374151",
                  border:     a.primary ? "none"    : "1px solid #e5e7eb",
                }}>
                  {a.label}
                </Link>
              ))}
            </div>
          </div>

          {network?.blockchain?.connected && (
            <div style={{ background:"#f8fafc", border:"1px solid #e2e8f0", borderRadius:10, padding:14, fontSize:12 }}>
              <p style={{ margin:"0 0 8px", fontWeight:600, color:"#475569", fontSize:10, textTransform:"uppercase", letterSpacing:"0.5px" }}>Blockchain</p>
              <p style={{ margin:"0 0 4px", color:"#374151" }}>Chain ID: <strong style={{ color:"#7c3aed" }}>{network.blockchain.chainId}</strong></p>
              <p style={{ margin:"0 0 4px", color:"#374151" }}>Block: <strong>{network.blockchain.latestBlock?.toLocaleString()}</strong></p>
              <p style={{ margin:0, color:"#374151" }}>Relayer: <code style={{ fontSize:10 }}>{shortAddress(network.blockchain.relayerAddress)}</code></p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
