"use client";

import { useEffect } from "react";

export function PrintTrigger() {
  useEffect(() => {
    window.print();
  }, []);

  return (
    <div style={{ marginTop: 20, textAlign: "center", padding: 20 }}>
      <button
        onClick={() => window.print()}
        style={{
          padding: "12px 24px",
          fontSize: 16,
          cursor: "pointer",
          background: "#007bff",
          color: "white",
          border: "none",
          borderRadius: 4,
        }}
      >
        Imprimir
      </button>
    </div>
  );
}
