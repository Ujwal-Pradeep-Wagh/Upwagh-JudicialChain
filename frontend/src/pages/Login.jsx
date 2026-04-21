// frontend/src/pages/Login.jsx
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [error, setError]       = useState("");
  const [loading, setLoading]   = useState(false);
  const { login } = useAuth();
  const navigate  = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      navigate("/");
    } catch (err) {
      setError(err?.error || "Invalid credentials");
    } finally {
      setLoading(false);
    }
  };

  const fill = (role) => {
    const creds = {
      admin:   ["admin@court.local",  "Admin@1234"],
      judge:   ["judge@court.local",  "Judge@1234"],
      lawyer:  ["lawyer@court.local", "Lawyer@1234"],
      clerk:   ["clerk@court.local",  "Clerk@1234"],
      auditor: ["audit@court.local",  "Audit@1234"],
    };
    setEmail(creds[role][0]);
    setPassword(creds[role][1]);
  };

  return (
    <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:"#f3f4f6" }}>
      <div style={{ background:"#fff", borderRadius:12, padding:40, width:400, boxShadow:"0 4px 24px rgba(0,0,0,0.08)" }}>
        {/* Header */}
        <div style={{ textAlign:"center", marginBottom:32 }}>
          <div style={{ fontSize:40, marginBottom:8 }}>⚖️</div>
          <h1 style={{ margin:0, fontSize:22, fontWeight:700, color:"#111827" }}>JudicialChain</h1>
          <p style={{ margin:"6px 0 0", color:"#6b7280", fontSize:13 }}>
            Blockchain-Based Case Management System
          </p>
        </div>

        {/* Quick-fill test accounts (dev only) */}
        {process.env.NODE_ENV !== "production" && (
          <div style={{ background:"#f0f9ff", border:"1px solid #bae6fd", borderRadius:8, padding:12, marginBottom:20 }}>
            <p style={{ margin:"0 0 8px", fontSize:11, fontWeight:600, color:"#0369a1" }}>
              🔧 DEV — Quick Login
            </p>
            <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
              {["admin","judge","lawyer","clerk","auditor"].map(r => (
                <button key={r} onClick={() => fill(r)} style={{
                  fontSize:11, padding:"3px 10px", borderRadius:5, cursor:"pointer",
                  background:"#e0f2fe", border:"1px solid #7dd3fc", color:"#0369a1", fontWeight:600,
                }}>
                  {r}
                </button>
              ))}
            </div>
            <p style={{ margin:"8px 0 0", fontSize:10, color:"#64748b" }}>
              First run <code>POST /api/auth/seed</code> to create these users
            </p>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom:16 }}>
            <label style={labelStyle}>Email</label>
            <input
              type="email" value={email} onChange={e => setEmail(e.target.value)}
              placeholder="you@court.gov" required
              style={inputStyle}
            />
          </div>
          <div style={{ marginBottom:20 }}>
            <label style={labelStyle}>Password</label>
            <input
              type="password" value={password} onChange={e => setPassword(e.target.value)}
              placeholder="••••••••" required
              style={inputStyle}
            />
          </div>

          {error && (
            <div style={{ background:"#fef2f2", border:"1px solid #fecaca", borderRadius:6, padding:"10px 14px", marginBottom:16, color:"#dc2626", fontSize:13 }}>
              {error}
            </div>
          )}

          <button type="submit" disabled={loading} style={{
            width:"100%", padding:"10px 0", borderRadius:8, border:"none",
            background: loading ? "#93c5fd" : "#2563eb", color:"#fff",
            fontWeight:600, fontSize:15, cursor: loading ? "default" : "pointer",
          }}>
            {loading ? "Signing in…" : "Sign In"}
          </button>
        </form>
      </div>
    </div>
  );
}

const labelStyle = { display:"block", fontSize:13, fontWeight:500, color:"#374151", marginBottom:6 };
const inputStyle  = {
  width:"100%", padding:"9px 12px", borderRadius:7, border:"1px solid #d1d5db",
  fontSize:14, outline:"none", boxSizing:"border-box",
};
