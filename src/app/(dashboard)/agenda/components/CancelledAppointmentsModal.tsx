"use client";

import { useState, useEffect, useCallback } from "react";
import { formatTime } from "@/lib/agenda-helpers";
import type { Cita } from "../types";

interface CancelledAppointmentsModalProps {
  onClose: () => void;
  onRecoverCita: (cita: Cita) => void;
}

export function CancelledAppointmentsModal({ onClose, onRecoverCita }: CancelledAppointmentsModalProps) {
  const [citas, setCitas] = useState<Cita[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCancelled = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/citas?only_deleted=true&limit=500");
      if (!res.ok) return;
      const json = await res.json();
      const all = (json.data || []) as Cita[];
      // Only show cancelled (not rescheduled) appointments
      const recoverable = all.filter(
        (c) => c.deleted_at && c.motivo_cancelacion !== "reagendado"
      );
      setCitas(recoverable);
    } catch {
      // Silent fail
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCancelled();
  }, [fetchCancelled]);

  return (
    <div
      className="modal-overlay fixed inset-0 z-50 bg-overlay flex items-center justify-center"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="modal-content bg-surface rounded-xl shadow-2xl max-w-3xl w-full mx-4 max-h-[80vh] flex flex-col">
        <div className="px-6 py-4 border-b border-bdr flex items-center justify-between">
          <h2 className="text-lg font-semibold font-heading text-txt">
            Citas canceladas
          </h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-hover rounded-lg transition"
          >
            <svg className="w-5 h-5 text-txt-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-4">
          {loading && (
            <div className="flex justify-center py-8">
              <div className="w-6 h-6 border-2 border-brand border-t-transparent rounded-full animate-spin" />
            </div>
          )}

          {!loading && citas.length === 0 && (
            <p className="text-sm text-txt-2 text-center py-8">
              No hay citas canceladas pendientes de reagendar.
            </p>
          )}

          {!loading && citas.length > 0 && (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-txt-3 uppercase border-b border-bdr">
                  <th className="pb-2 pr-3">Fecha</th>
                  <th className="pb-2 pr-3">Hora</th>
                  <th className="pb-2 pr-3">Paciente</th>
                  <th className="pb-2 pr-3">Doctor</th>
                  <th className="pb-2 pr-3">Motivo</th>
                  <th className="pb-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-bdr-subtle">
                {citas.map((cita) => (
                  <tr key={cita.id}>
                    <td className="py-2 pr-3 text-txt whitespace-nowrap">
                      {cita.fecha}
                    </td>
                    <td className="py-2 pr-3 text-txt whitespace-nowrap">
                      {formatTime(cita.hora_inicio)}
                    </td>
                    <td className="py-2 pr-3 font-medium text-txt">
                      {cita.paciente ? `${cita.paciente.nombre} ${cita.paciente.apellidos}` : "-"}
                    </td>
                    <td className="py-2 pr-3 text-txt-2">
                      {cita.doctor ? `Dr. ${cita.doctor.nombre}` : "-"}
                    </td>
                    <td className="py-2 pr-3 text-xs text-err">
                      {cita.motivo_cancelacion || "Sin motivo"}
                    </td>
                    <td className="py-2">
                      <button
                        onClick={() => onRecoverCita(cita)}
                        className="text-xs px-2 py-1 bg-brand-soft text-brand-soft-text rounded hover:bg-brand-soft-hover transition"
                      >
                        Recuperar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="px-6 py-3 border-t border-bdr flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-txt hover:bg-hover rounded-lg transition"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
