"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { toast } from "@/lib/toast";
import {
  formatTime,
  formatDateLong,
  getEndTime,
  timeToMinutes,
  generateTimeSlots,
} from "@/lib/agenda-helpers";
import { ModalOverlay } from "./ModalOverlay";
import type { Doctor, CatalogItem, Cita } from "../types";

interface RescheduleModalProps {
  cita: Cita;
  doctors: Doctor[];
  catalog: CatalogItem[];
  timeSlots: string[];
  onClose: () => void;
  onRescheduled: () => void;
}

interface TimelineCita {
  hora_inicio: string;
  hora_fin: string;
  paciente: { nombre: string; apellidos: string } | null;
}

export function RescheduleModal({
  cita,
  doctors,
  catalog,
  timeSlots,
  onClose,
  onRescheduled,
}: RescheduleModalProps) {
  const [newFecha, setNewFecha] = useState(cita.fecha);
  const [newHoraInicio, setNewHoraInicio] = useState(cita.hora_inicio?.substring(0, 5) || "09:00");
  const [newHoraFin, setNewHoraFin] = useState(cita.hora_fin?.substring(0, 5) || "09:30");
  const [newDoctorId, setNewDoctorId] = useState(cita.doctor_id);
  const [submitting, setSubmitting] = useState(false);

  // Timeline state
  const [timelineCitas, setTimelineCitas] = useState<TimelineCita[]>([]);
  const [timelineLoading, setTimelineLoading] = useState(false);

  const timelineSlotsAll = useMemo(() => generateTimeSlots(9, 20, 30), []);

  // Fetch timeline when date or doctor changes
  const fetchTimeline = useCallback(async (fecha: string, doctorId: string) => {
    setTimelineLoading(true);
    try {
      const params = new URLSearchParams({ fecha, doctor_id: doctorId, limit: "200" });
      const res = await fetch(`/api/citas?${params}`);
      if (!res.ok) return;
      const json = await res.json();
      setTimelineCitas(
        (json.data || []).map((c: Record<string, unknown>) => ({
          hora_inicio: c.hora_inicio as string,
          hora_fin: c.hora_fin as string,
          paciente: c.paciente as TimelineCita["paciente"],
        }))
      );
    } catch {
      // Silent
    } finally {
      setTimelineLoading(false);
    }
  }, []);

  useEffect(() => {
    if (newFecha && newDoctorId) {
      fetchTimeline(newFecha, newDoctorId);
    }
  }, [newFecha, newDoctorId, fetchTimeline]);

  const handleStartChange = (time: string) => {
    setNewHoraInicio(time);
    if (cita.hora_inicio && cita.hora_fin) {
      const originalDuration = timeToMinutes(cita.hora_fin) - timeToMinutes(cita.hora_inicio);
      if (originalDuration > 0) {
        setNewHoraFin(getEndTime(time, originalDuration));
        return;
      }
    }
    setNewHoraFin(getEndTime(time, 30));
  };

  const handleReschedule = async () => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/citas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: cita.id,
          action: "reschedule",
          newAppointmentData: {
            paciente_id: cita.paciente_id,
            doctor_id: newDoctorId,
            fecha: newFecha,
            hora_inicio: newHoraInicio,
            hora_fin: newHoraFin,
            estado: "programada",
            notas: cita.notas,
            catalogo_tratamiento_id: cita.catalogo_tratamiento_id,
            tratamiento_id: cita.tratamiento_id,
          },
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Error al reagendar");
      }
      toast.success("Cita reagendada exitosamente");
      onRescheduled();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al reagendar cita");
    } finally {
      setSubmitting(false);
    }
  };

  const patientName = cita.paciente ? `${cita.paciente.nombre} ${cita.paciente.apellidos}` : "Cita";

  // Check if a timeline slot is occupied
  const isSlotOccupied = useCallback(
    (slot: string) => {
      const slotMins = timeToMinutes(slot);
      return timelineCitas.some((c) => {
        const start = timeToMinutes(c.hora_inicio);
        const end = timeToMinutes(c.hora_fin);
        return slotMins >= start && slotMins < end;
      });
    },
    [timelineCitas]
  );

  // Get cita info for a slot
  const getSlotCita = useCallback(
    (slot: string) => {
      const slotMins = timeToMinutes(slot);
      return timelineCitas.find((c) => {
        const start = timeToMinutes(c.hora_inicio);
        const end = timeToMinutes(c.hora_fin);
        return slotMins >= start && slotMins < end;
      });
    },
    [timelineCitas]
  );

  // Check if selected range
  const isSelectedRange = useCallback(
    (slot: string) => {
      const slotMins = timeToMinutes(slot);
      const startMins = timeToMinutes(newHoraInicio);
      const endMins = timeToMinutes(newHoraFin);
      return slotMins >= startMins && slotMins < endMins;
    },
    [newHoraInicio, newHoraFin]
  );

  return (
    <ModalOverlay onClose={onClose}>
      <div className="modal-content bg-surface rounded-xl shadow-2xl max-w-3xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-bdr">
          <h2 className="text-lg font-semibold font-heading text-txt">Reagendar Cita</h2>
          <p className="text-sm text-txt-2 mt-1">
            {patientName} - Originalmente: {formatDateLong(cita.fecha)} a las {formatTime(cita.hora_inicio)}
          </p>
        </div>

        <div className="flex flex-col lg:flex-row">
          {/* Left: Controls */}
          <div className="px-6 py-4 space-y-4 lg:w-1/2">
            <div>
              <label className="block text-sm font-medium text-txt mb-1">Nueva fecha</label>
              <input
                type="date"
                value={newFecha}
                onChange={(e) => setNewFecha(e.target.value)}
                className="w-full border border-bdr-strong rounded-lg px-3 py-2 text-sm bg-surface text-txt"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-txt mb-1">Doctor</label>
              <select
                value={newDoctorId}
                onChange={(e) => setNewDoctorId(e.target.value)}
                className="w-full border border-bdr-strong rounded-lg px-3 py-2 text-sm bg-surface text-txt"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>Dr. {d.nombre} {d.apellidos}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-txt mb-1">Hora inicio</label>
                <select
                  value={newHoraInicio}
                  onChange={(e) => handleStartChange(e.target.value)}
                  className="w-full border border-bdr-strong rounded-lg px-3 py-2 text-sm bg-surface text-txt"
                >
                  {timeSlots.map((t) => (
                    <option key={t} value={t}>{formatTime(t)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-txt mb-1">Hora fin</label>
                <select
                  value={newHoraFin}
                  onChange={(e) => setNewHoraFin(e.target.value)}
                  className="w-full border border-bdr-strong rounded-lg px-3 py-2 text-sm bg-surface text-txt"
                >
                  {timeSlots.filter((t) => t > newHoraInicio).map((t) => (
                    <option key={t} value={t}>{formatTime(t)}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Right: Timeline */}
          <div className="px-4 py-4 lg:w-1/2 border-t lg:border-t-0 lg:border-l border-bdr">
            <div className="text-xs font-medium text-txt-2 uppercase tracking-wide mb-2">
              Disponibilidad del dia
            </div>
            {timelineLoading ? (
              <div className="flex justify-center py-6">
                <div className="w-5 h-5 border-2 border-brand border-t-transparent rounded-full animate-spin" />
              </div>
            ) : (
              <div className="space-y-px max-h-[300px] overflow-y-auto">
                {timelineSlotsAll.map((slot) => {
                  const occupied = isSlotOccupied(slot);
                  const selected = isSelectedRange(slot);
                  const slotCita = occupied ? getSlotCita(slot) : null;
                  const pName = slotCita?.paciente
                    ? `${slotCita.paciente.nombre} ${slotCita.paciente.apellidos}`
                    : "";

                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={occupied}
                      onClick={() => {
                        if (!occupied) handleStartChange(slot);
                      }}
                      className={`w-full flex items-center gap-2 px-2 py-1 text-xs rounded transition ${
                        selected
                          ? "bg-brand-soft text-brand-soft-text font-medium"
                          : occupied
                          ? "bg-err-soft text-err cursor-not-allowed"
                          : "hover:bg-hover text-txt-2 cursor-pointer"
                      }`}
                    >
                      <span className="w-10 font-mono shrink-0">{slot}</span>
                      {occupied ? (
                        <span className="truncate">{pName || "Ocupado"}</span>
                      ) : selected ? (
                        <span className="truncate">{patientName} (nueva)</span>
                      ) : (
                        <span className="text-txt-3">Libre</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-bdr flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 text-sm text-txt hover:bg-hover rounded-lg transition">
            Cancelar
          </button>
          <button
            onClick={handleReschedule}
            disabled={submitting}
            className="px-4 py-2 text-sm bg-brand hover:bg-brand-hover text-txt-inv rounded-lg transition disabled:opacity-50"
          >
            {submitting ? "Reagendando..." : "Reagendar"}
          </button>
        </div>
      </div>
    </ModalOverlay>
  );
}
