// frontend/src/pages/DAOPage.jsx
import React from "react";
export default function DAOPage() {
  return (
    <div style={{ padding:"40px", textAlign:"center", maxWidth:600, margin:"0 auto" }}>
      <span style={{ fontSize:48 }}>🏛️</span>
      <h1 style={{ fontSize:22, fontWeight:700, margin:"12px 0 8px" }}>DAO Governance</h1>
      <p style={{ color:"#6b7280" }}>
        Propose and vote on system-level changes — court registrations, contract upgrades, policy changes — via on-chain governance.
      </p>
      <div style={{ background:"#f0f9ff", border:"1px solid #bae6fd", borderRadius:10, padding:20, marginTop:24, fontSize:13, color:"#0369a1", textAlign:"left" }}>
        <strong>Coming up:</strong> To interact with DAO proposals directly from MetaMask, connect your wallet (Admin/Voter role required) and use the DAO smart contract at the address shown in <code>deployment/addresses.json</code>.
      </div>
    </div>
  );
}
