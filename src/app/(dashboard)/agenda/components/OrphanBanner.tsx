"use client";

import { useState, useEffect, useCallback } from "react";
import { formatTime } from "@/lib/agenda-helpers";
import type { Cita } from "../types";

interface OrphanBannerProps {
  onRecoverCita: (cita: Cita) => void;
}

const CACHE_KEY = "orphan-appointments-cache";
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export function OrphanBanner({ onRecoverCita }: OrphanBannerProps) {
  const [orphans, setOrphans] = useState<Cita[]>([]);
  const [showModal, setShowModal] = useState(false);

  const fetchOrphans = useCallback(async () => {
    // Check cache first
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (raw) {
        const cached = JSON.parse(raw);
        if (Date.now() - cached.timestamp < CACHE_TTL) {
          setOrphans(cached.data);
          return;
        }
        sessionStorage.removeItem(CACHE_KEY);
      }
    } catch {
      sessionStorage.removeItem(CACHE_KEY);
    }

    // Fetch
    try {
      const res = await fetch("/api/alertas/citas-huerfanas");
      if (!res.ok) return;
      const json = await res.json();
      const citas = json.citas || [];
      setOrphans(citas);
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ timestamp: Date.now(), data: citas }));
    } catch {
      // Silent fail — non-critical feature
    }
  }, []);

  useEffect(() => {
    // Deferred fetch — don't block initial render
    const timer = setTimeout(fetchOrphans, 1500);
    return () => clearTimeout(timer);
  }, [fetchOrphans]);

  if (orphans.length === 0) return null;

  return (
    <>
      {/* Banner */}
      <div className="flex items-center justify-between gap-3 bg-err-soft border border-err-border rounded-xl px-4 py-3">
        <span className="text-sm text-err-text">
          {orphans.length} cita{orphans.length !== 1 ? "s" : ""} con doctores inactivos necesita{orphans.length !== 1 ? "n" : ""} reagendarse
        </span>
        <button
          onClick={() => setShowModal(true)}
          className="text-sm px-3 py-1 bg-red-100/80 text-err-text rounded-lg hover:bg-red-200/80 transition shrink-0"
        >
          Ver detalles
        </button>
      </div>

      {/* Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 bg-overlay flex items-center justify-center"
          onClick={(e) => e.target === e.currentTarget && setShowModal(false)}
        >
          <div className="bg-surface rounded-xl shadow-2xl max-w-2xl w-full mx-4 max-h-[80vh] flex flex-col">
            <div className="px-6 py-4 border-b border-bdr flex items-center justify-between">
              <h2 className="text-lg font-semibold font-heading text-txt">
                Citas con doctores inactivos
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 hover:bg-hover rounded-lg transition"
              >
                <svg className="w-5 h-5 text-txt-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="overflow-y-auto flex-1 p-4">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-txt-3 uppercase border-b border-bdr">
                    <th className="pb-2 pr-3">Fecha</th>
                    <th className="pb-2 pr-3">Hora</th>
                    <th className="pb-2 pr-3">Paciente</th>
                    <th className="pb-2 pr-3">Doctor</th>
                    <th className="pb-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-bdr-subtle">
                  {orphans.map((cita) => {
                    const paciente = Array.isArray(cita.paciente) ? cita.paciente[0] : cita.paciente;
                    const doctor = Array.isArray(cita.doctor) ? cita.doctor[0] : cita.doctor;
                    return (
                      <tr key={cita.id}>
                        <td className="py-2 pr-3 text-txt">{cita.fecha}</td>
                        <td className="py-2 pr-3 text-txt">{formatTime(cita.hora_inicio)}</td>
                        <td className="py-2 pr-3 font-medium text-txt">
                          {paciente ? `${paciente.nombre} ${paciente.apellidos}` : "-"}
                        </td>
                        <td className="py-2 pr-3 text-err">
                          {doctor ? `Dr. ${doctor.nombre}` : "-"}
                          <span className="text-xs ml-1">(inactivo)</span>
                        </td>
                        <td className="py-2">
                          <button
                            onClick={() => {
                              onRecoverCita(cita);
                              setShowModal(false);
                            }}
                            className="text-xs px-2 py-1 bg-brand-soft text-brand-soft-text rounded hover:bg-brand-soft-hover transition"
                          >
                            Reagendar
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
