// frontend/src/components/common/ProtectedRoute.jsx
import React from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export default function ProtectedRoute({ roles, children }) {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) return <div style={{ padding: 40, textAlign: "center" }}>Loading…</div>;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user?.role)) {
    return (
      <div style={{ padding: 40, textAlign: "center", color: "#dc2626" }}>
        <h2>Access Denied</h2>
        <p>Your role ({user?.role}) does not have permission to view this page.</p>
      </div>
    );
  }
  return children ? children : <Outlet />;
}
