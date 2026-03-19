"use client";

import { useState } from "react";
import { toast } from "@/lib/toast";
import { PatientSearchInput } from "@/components/ui/PatientSearchInput";
import type { PatientResult } from "@/lib/patient-search";
import { formatTime, getEndTime } from "@/lib/agenda-helpers";
import { ModalOverlay } from "./ModalOverlay";
import { QuickPatientModal } from "./QuickPatientModal";
import type { Doctor, CatalogItem } from "../types";

interface AddAppointmentModalProps {
  doctors: Doctor[];
  catalog: CatalogItem[];
  currentDate: string;
  timeSlots: string[];
  prefillDoctor?: string;
  prefillTime?: string;
  onClose: () => void;
  onCreated: () => void;
}

export function AddAppointmentModal({
  doctors,
  catalog,
  currentDate,
  timeSlots,
  prefillDoctor,
  prefillTime,
  onClose,
  onCreated,
}: AddAppointmentModalProps) {
  const [patient, setPatient] = useState<PatientResult | null>(null);
  const [doctorId, setDoctorId] = useState(prefillDoctor || doctors[0]?.id || "");
  const [fecha, setFecha] = useState(currentDate);
  const [horaInicio, setHoraInicio] = useState(prefillTime || "09:00");
  const [horaFin, setHoraFin] = useState(getEndTime(prefillTime || "09:00", 30));
  const [catalogoId, setCatalogoId] = useState("");
  const [notas, setNotas] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showQuickPatient, setShowQuickPatient] = useState(false);

  const handleCatalogChange = (id: string) => {
    setCatalogoId(id);
    const item = catalog.find((c) => c.id === id);
    if (item && item.duracion > 0) {
      setHoraFin(getEndTime(horaInicio, item.duracion));
    }
  };

  const handleStartChange = (time: string) => {
    setHoraInicio(time);
    const item = catalog.find((c) => c.id === catalogoId);
    if (item && item.duracion > 0) {
      setHoraFin(getEndTime(time, item.duracion));
    } else {
      setHoraFin(getEndTime(time, 30));
    }
  };

  const handleSubmit = async () => {
    if (!patient) { toast.error("Selecciona un paciente"); return; }
    if (!doctorId) { toast.error("Selecciona un doctor"); return; }
    if (!horaInicio) { toast.error("Selecciona hora de inicio"); return; }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        paciente_id: patient.id,
        doctor_id: doctorId,
        fecha,
        hora_inicio: horaInicio,
        hora_fin: horaFin,
        estado: "programada",
        notas: notas || null,
      };
      if (catalogoId) payload.catalogo_tratamiento_id = catalogoId;

      const res = await fetch("/api/citas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Error al crear cita");
      }

      toast.success("Cita creada exitosamente");
      onCreated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al crear cita");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
    <ModalOverlay onClose={onClose}>
      <div className="modal-content bg-surface rounded-xl shadow-2xl max-w-lg w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-bdr flex items-center justify-between">
          <h2 className="text-lg font-semibold font-heading text-txt">Nueva Cita</h2>
          <button onClick={onClose} className="p-1 hover:bg-hover rounded-lg transition">
            <svg className="w-5 h-5 text-txt-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="px-6 py-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-txt mb-1">Paciente</label>
            {patient ? (
              <div className="flex items-center justify-between bg-brand-soft rounded-lg px-3 py-2">
                <span className="text-sm font-medium text-brand-soft-text">
                  {patient.nombre} {patient.apellidos}
                  {patient.expediente && <span className="ml-2 text-xs text-brand">Exp: {patient.expediente}</span>}
                </span>
                <button onClick={() => setPatient(null)} className="text-brand hover:text-brand-hover text-sm">Cambiar</button>
              </div>
            ) : (
              <>
                <PatientSearchInput onSelect={setPatient} placeholder="Buscar paciente por nombre o expediente..." />
                <button
                  type="button"
                  onClick={() => setShowQuickPatient(true)}
                  className="mt-1 text-xs text-brand hover:underline"
                >
                  Crear nuevo paciente
                </button>
              </>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-txt mb-1">Doctor</label>
            <select
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              className="w-full border border-bdr-strong rounded-lg px-3 py-2 text-sm bg-surface text-txt"
            >
              <option value="">Seleccionar doctor...</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>Dr. {d.nombre} {d.apellidos}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-txt mb-1">Fecha</label>
            <input
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="w-full border border-bdr-strong rounded-lg px-3 py-2 text-sm bg-surface text-txt"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-txt mb-1">Hora inicio</label>
              <select
                value={horaInicio}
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
                value={horaFin}
                onChange={(e) => setHoraFin(e.target.value)}
                className="w-full border border-bdr-strong rounded-lg px-3 py-2 text-sm bg-surface text-txt"
              >
                {timeSlots.filter((t) => t > horaInicio).map((t) => (
                  <option key={t} value={t}>{formatTime(t)}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-txt mb-1">Tratamiento</label>
            <select
              value={catalogoId}
              onChange={(e) => handleCatalogChange(e.target.value)}
              className="w-full border border-bdr-strong rounded-lg px-3 py-2 text-sm bg-surface text-txt"
            >
              <option value="">Sin tratamiento especifico</option>
              {catalog.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre} {c.duracion > 0 ? `(${c.duracion} min)` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-txt mb-1">Notas</label>
            <textarea
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              rows={2}
              placeholder="Notas opcionales..."
              className="w-full border border-bdr-strong rounded-lg px-3 py-2 text-sm bg-surface text-txt resize-none"
            />
          </div>
        </div>

        <div className="px-6 py-4 border-t border-bdr flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-txt hover:bg-hover rounded-lg transition"
          >
            Cancelar
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting || !patient}
            className="px-4 py-2 text-sm bg-brand hover:bg-brand-hover text-txt-inv rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? "Creando..." : "Crear Cita"}
          </button>
        </div>
      </div>
    </ModalOverlay>

    {showQuickPatient && (
      <QuickPatientModal
        onClose={() => setShowQuickPatient(false)}
        onCreated={(p) => {
          setPatient(p);
          setShowQuickPatient(false);
        }}
      />
    )}
    </>
  );
}
