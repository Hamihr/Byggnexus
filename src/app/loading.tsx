"use client";

export default function Loading() {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "60vh",
        gap: "1rem",
      }}
    >
      <div
        style={{
          width: 40,
          height: 40,
          border: "3px solid #e5e7eb",
          borderTop: "3px solid #005147",
          borderRadius: "50%",
          animation: "byggnexus-spin 0.75s linear infinite",
        }}
      />
      <style>{`
        @keyframes byggnexus-spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
