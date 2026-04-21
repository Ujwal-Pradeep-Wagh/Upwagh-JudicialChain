// frontend/src/components/common/LoadingSpinner.jsx
import React from "react";

export default function LoadingSpinner({ fullPage }) {
  const style = fullPage
    ? { display:"flex", alignItems:"center", justifyContent:"center", height:"60vh" }
    : { display:"inline-flex", alignItems:"center" };
  return (
    <div style={style}>
      <div style={{
        width: 32, height: 32,
        border: "3px solid #e5e7eb",
        borderTop: "3px solid #2563eb",
        borderRadius: "50%",
        animation: "spin 0.7s linear infinite",
      }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}
