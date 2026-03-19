"use client";

import { useEffect, useRef } from "react";

export function ModalOverlay({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, [onClose]);

  return (
    <div
      ref={overlayRef}
      className="modal-overlay fixed inset-0 z-50 bg-overlay flex items-center justify-center"
      onClick={(e) => e.target === overlayRef.current && onClose()}
    >
      {children}
    </div>
  );
}
