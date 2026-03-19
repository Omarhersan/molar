"use client";

import { useState, useRef, useCallback } from "react";

interface AppointmentTooltipProps {
  expediente?: string;
  saldo?: number;
  children: React.ReactNode;
}

export function AppointmentTooltip({ expediente, saldo, children }: AppointmentTooltipProps) {
  const [visible, setVisible] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const ref = useRef<HTMLDivElement>(null);

  const handleMouseEnter = useCallback((e: React.MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setPos({ x: rect.left, y: rect.top - 8 });
    setVisible(true);
  }, []);

  const handleMouseLeave = useCallback(() => {
    setVisible(false);
  }, []);

  // Don't render tooltip if no data
  if (!expediente && (saldo === undefined || saldo === null)) {
    return <>{children}</>;
  }

  const formatCurrency = (n: number) =>
    new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);

  return (
    <div
      ref={ref}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="relative"
    >
      {children}
      {visible && (
        <div
          className="fixed z-[9999] bg-surface border border-bdr rounded-xl shadow-lg p-3 text-xs pointer-events-none max-w-[220px]"
          style={{
            left: pos.x,
            top: pos.y,
            transform: "translateY(-100%)",
          }}
        >
          {expediente && (
            <div className="font-semibold text-txt">
              Exp: {expediente}
            </div>
          )}
          {saldo !== undefined && saldo !== null && (
            <div className={`mt-1 ${saldo > 0 ? "text-err" : "text-brand"}`}>
              Saldo: {formatCurrency(saldo)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
