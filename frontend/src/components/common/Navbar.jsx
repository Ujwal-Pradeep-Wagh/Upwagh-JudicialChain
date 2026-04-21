// frontend/src/components/common/Navbar.jsx
import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useWeb3 } from "../../context/Web3Context";
import { shortAddress } from "../../utils/format";

const ROLE_LABELS = {
  admin: "Admin", judge: "Judge", lawyer: "Lawyer",
  clerk: "Clerk", auditor: "Auditor", public: "Public",
};
const ROLE_COLORS = {
  admin: "#7c3aed", judge: "#0891b2", lawyer: "#2563eb",
  clerk: "#16a34a", auditor: "#d97706", public: "#6b7280",
};

export default function Navbar() {
  const { user, logout, isAuthenticated } = useAuth();
  const { account, isConnected, connect, disconnect, isConnecting } = useWeb3();
  const navigate = useNavigate();

  const handleLogout = () => { logout(); navigate("/login"); };

  return (
    <nav style={{
      display: "flex", alignItems: "center", justifyContent: "space-between",
      padding: "0 24px", height: 56, borderBottom: "1px solid #e5e7eb",
      background: "#fff", position: "sticky", top: 0, zIndex: 100,
    }}>
      {/* Logo */}
      <Link to="/" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none" }}>
        <span style={{ fontSize: 22 }}>⚖️</span>
        <span style={{ fontWeight: 700, fontSize: 15, color: "#111827" }}>
          JudicialChain
        </span>
      </Link>

      {/* Nav links */}
      {isAuthenticated && (
        <div style={{ display: "flex", gap: 20, fontSize: 14 }}>
          <Link to="/"         style={navLink}>Dashboard</Link>
          <Link to="/cases"    style={navLink}>Cases</Link>
          {["lawyer","clerk"].includes(user?.role) && (
            <Link to="/cases/file" style={navLink}>File Case</Link>
          )}
          {["admin","voter"].includes(user?.role) && (
            <Link to="/dao" style={navLink}>DAO</Link>
          )}
          <Link to="/public"   style={navLink}>Public View</Link>
        </div>
      )}

      {/* Right: wallet + user */}
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        {/* MetaMask button */}
        {isAuthenticated && (
          isConnected
            ? <button onClick={disconnect} style={walletBtn("#dcfce7", "#16a34a")}>
                🦊 {shortAddress(account)}
              </button>
            : <button onClick={connect} disabled={isConnecting} style={walletBtn("#eff6ff", "#2563eb")}>
                {isConnecting ? "Connecting…" : "🦊 Connect Wallet"}
              </button>
        )}

        {/* User badge */}
        {isAuthenticated ? (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{
              background: ROLE_COLORS[user?.role] + "20",
              color: ROLE_COLORS[user?.role],
              fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 10,
            }}>
              {ROLE_LABELS[user?.role]}
            </span>
            <span style={{ fontSize: 13, color: "#374151", fontWeight: 500 }}>
              {user?.name?.split(" ")[0]}
            </span>
            <button onClick={handleLogout} style={{
              background: "none", border: "1px solid #d1d5db", borderRadius: 6,
              padding: "4px 10px", fontSize: 12, cursor: "pointer", color: "#6b7280",
            }}>
              Logout
            </button>
          </div>
        ) : (
          <Link to="/login" style={{
            background: "#2563eb", color: "#fff", padding: "6px 16px",
            borderRadius: 6, textDecoration: "none", fontSize: 13, fontWeight: 500,
          }}>
            Login
          </Link>
        )}
      </div>
    </nav>
  );
}

const navLink = {
  color: "#374151", textDecoration: "none", fontWeight: 500,
  padding: "4px 0", borderBottom: "2px solid transparent",
};

const walletBtn = (bg, color) => ({
  background: bg, color, border: `1px solid ${color}40`,
  borderRadius: 6, padding: "5px 12px", fontSize: 12,
  fontWeight: 600, cursor: "pointer",
});
