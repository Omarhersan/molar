"use client";

import { useRef, useEffect } from "react";
import {
  usePatientSearch,
  type PatientResult,
} from "@/lib/patient-search";

interface Props {
  onSelect: (patient: PatientResult) => void;
  placeholder?: string;
  className?: string;
}

export function PatientSearchInput({
  onSelect,
  placeholder = "Buscar paciente...",
  className = "",
}: Props) {
  const { query, results, isOpen, loading, onChange, close } =
    usePatientSearch();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        close();
      }
    }
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [close]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative">
        <svg
          className="w-5 h-5 text-txt-3 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
        <input
          type="text"
          value={query}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full pl-10 pr-4 py-2.5 text-sm border border-bdr-strong rounded-lg bg-surface-inset text-txt focus:ring-focus focus:border-brand"
        />
        {loading && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            <div className="w-4 h-4 border-2 border-brand border-t-transparent rounded-full animate-spin" />
          </div>
        )}
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-surface border border-bdr rounded-lg shadow-lg max-h-60 overflow-y-auto">
          {results.length === 0 ? (
            <div className="px-4 py-2 text-sm text-txt-2">
              No se encontraron pacientes
            </div>
          ) : (
            results.map((p) => (
              <div
                key={p.id}
                onClick={() => {
                  onSelect(p);
                  close();
                }}
                className="px-4 py-2 hover:bg-hover cursor-pointer text-sm border-b border-bdr-subtle last:border-0"
              >
                <span className="font-medium text-txt">
                  {p.nombre} {p.apellidos}
                </span>
                {p.expediente && (
                  <span className="ml-2 text-xs text-txt-2">
                    Exp: {p.expediente}
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
