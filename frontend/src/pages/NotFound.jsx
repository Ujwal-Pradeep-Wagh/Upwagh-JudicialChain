// frontend/src/pages/NotFound.jsx
import React from "react";
import { Link } from "react-router-dom";
export default function NotFound() {
  return (
    <div style={{ textAlign:"center", padding:"80px 20px" }}>
      <div style={{ fontSize:60 }}>⚖️</div>
      <h1 style={{ fontSize:28, fontWeight:700, margin:"12px 0 8px" }}>404 — Page Not Found</h1>
      <p style={{ color:"#6b7280", marginBottom:24 }}>The page you're looking for doesn't exist.</p>
      <Link to="/" style={{ background:"#2563eb", color:"#fff", padding:"10px 24px", borderRadius:8, textDecoration:"none", fontWeight:600 }}>
        Go to Dashboard
      </Link>
    </div>
  );
}
