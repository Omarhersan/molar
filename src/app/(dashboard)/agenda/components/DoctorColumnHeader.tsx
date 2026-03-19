"use client";

import { useState, useRef, useEffect } from "react";
import type { Doctor } from "../types";

interface DoctorColumnHeaderProps {
  doctor: Doctor;
  onDismiss: (id: string) => void;
}

export function DoctorColumnHeader({ doctor, onDismiss }: DoctorColumnHeaderProps) {
  return (
    <div className="flex-none w-[200px] border-r border-bdr p-3 text-center relative group">
      <div className="flex items-center justify-center gap-1">
        <span className="font-heading text-sm font-medium text-txt">Dr. {doctor.nombre} {doctor.apellidos?.split(" ")[0] || ""}</span>
        <button
          className="opacity-0 group-hover:opacity-100 absolute top-1 right-1 p-1 text-txt-3 hover:text-err transition-all rounded-full hover:bg-err-soft"
          onClick={() => onDismiss(doctor.id)}
          title="Ocultar doctor"
        >
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}

interface AddDoctorButtonProps {
  allDoctors: Doctor[];
  visibleIds: string[];
  onAdd: (id: string) => void;
}

export function AddDoctorButton({ allDoctors, visibleIds, onAdd }: AddDoctorButtonProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const hiddenDoctors = allDoctors.filter((d) => !visibleIds.includes(d.id));

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  if (hiddenDoctors.length === 0) return null;

  return (
    <div ref={ref} className="flex-none w-[150px] p-3 text-center flex items-center justify-center bg-surface-inset relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 text-sm text-txt-3 hover:text-brand transition-colors"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
        Doctor
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1 bg-surface rounded-xl shadow-xl border border-bdr z-50 max-h-60 overflow-y-auto w-56">
          <div className="p-2 border-b border-bdr-subtle bg-surface-inset text-xs font-semibold text-txt-2 uppercase tracking-wider">
            Seleccionar Doctor
          </div>
          {hiddenDoctors.map((d) => (
            <button
              key={d.id}
              onClick={() => {
                onAdd(d.id);
                setOpen(false);
              }}
              className="w-full px-4 py-3 hover:bg-brand-soft text-sm text-txt border-b border-bdr-subtle last:border-0 text-left transition-colors"
            >
              Dr. {d.nombre} {d.apellidos}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
