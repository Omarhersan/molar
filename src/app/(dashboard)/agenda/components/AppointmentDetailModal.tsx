"use client";

import { formatTime, STATUS_LABELS } from "@/lib/agenda-helpers";
import { getStatusBadgeClass } from "@/lib/status-helpers";
import { canTransition } from "@/lib/status-transitions";
import { ModalOverlay } from "./ModalOverlay";
import type { Cita } from "../types";

interface AppointmentDetailModalProps {
  cita: Cita;
  userRole: string;
  onClose: () => void;
  onConfirm: () => void;
  onComplete: () => void;
  onNoShow: () => void;
  onCancel: () => void;
  onReschedule: () => void;
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="text-xs text-txt-2 uppercase tracking-wide">{label}</span>
      <p className="text-sm text-txt">{value}</p>
    </div>
  );
}

function ActionButton({ onClick, color, label }: { onClick: () => void; color: string; label: string }) {
  const colorClasses: Record<string, string> = {
    green: "bg-ok-soft text-ok-text hover:bg-ok-soft border-ok-border",
    red: "bg-err-soft text-err-text hover:bg-err-soft border-err-border",
    blue: "bg-brand-soft text-brand-soft-text hover:bg-brand-soft border-brand",
    gray: "bg-surface-inset text-txt hover:bg-hover border-bdr",
  };
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 text-sm rounded-lg border transition ${colorClasses[color] || colorClasses.gray}`}
    >
      {label}
    </button>
  );
}

export function AppointmentDetailModal({
  cita,
  userRole,
  onClose,
  onConfirm,
  onComplete,
  onNoShow,
  onCancel,
  onReschedule,
}: AppointmentDetailModalProps) {
  const patientName = cita.paciente ? `${cita.paciente.nombre} ${cita.paciente.apellidos}` : "Sin paciente";
  const doctorName = cita.doctor ? `Dr. ${cita.doctor.nombre} ${cita.doctor.apellidos}` : "Sin doctor";
  const treatmentName = cita.catalogo_tratamiento?.nombre || cita.tratamiento?.nombre || "Sin tratamiento";
  const canEdit = ["owner", "admin", "recepcion"].includes(userRole);

  return (
    <ModalOverlay onClose={onClose}>
      <div className="modal-content bg-surface rounded-xl shadow-2xl max-w-md w-full mx-4">
        <div className="px-6 py-4 border-b border-bdr flex items-center justify-between">
          <h2 className="text-lg font-semibold font-heading text-txt">Detalle de Cita</h2>
          <button onClick={onClose} className="p-1 hover:bg-hover rounded-lg transition">
            <svg className="w-5 h-5 text-txt-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="px-6 py-4 space-y-3">
          <div className="flex items-center gap-2">
            <span className={`text-xs px-2 py-1 rounded-full font-medium ${getStatusBadgeClass(cita.estado)}`}>
              {STATUS_LABELS[cita.estado] || cita.estado}
            </span>
          </div>

          <DetailRow label="Paciente" value={patientName} />
          <DetailRow label="Doctor" value={doctorName} />
          <DetailRow label="Tratamiento" value={treatmentName} />
          <DetailRow
            label="Horario"
            value={`${formatTime(cita.hora_inicio)}${cita.hora_fin ? ` - ${formatTime(cita.hora_fin)}` : ""}`}
          />
          {cita.notas && <DetailRow label="Notas" value={cita.notas} />}
        </div>

        {canEdit && (
          <div className="px-6 py-4 border-t border-bdr space-y-2">
            {/* Status transition buttons — only show valid transitions */}
            <div className="flex flex-wrap gap-2">
              {canTransition(cita.estado, "confirmada", cita.motivo_cancelacion) && (
                <ActionButton onClick={onConfirm} color="green" label="Confirmar" />
              )}
              {canTransition(cita.estado, "completada", cita.motivo_cancelacion) && (
                <ActionButton onClick={onComplete} color="gray" label="Completar" />
              )}
              {canTransition(cita.estado, "no_asistio", cita.motivo_cancelacion) && (
                <ActionButton onClick={onNoShow} color="red" label="No Asistio" />
              )}
              {canTransition(cita.estado, "programada", cita.motivo_cancelacion) && (
                <ActionButton onClick={onConfirm} color="blue" label="Reactivar" />
              )}
            </div>
            {/* Reschedule / Cancel — only for active appointments */}
            {canTransition(cita.estado, "cancelada", cita.motivo_cancelacion) && (
              <div className="flex flex-wrap gap-2 pt-2 border-t border-bdr-subtle">
                <ActionButton onClick={onReschedule} color="blue" label="Reagendar" />
                <ActionButton onClick={onCancel} color="red" label="Cancelar" />
              </div>
            )}
          </div>
        )}

        <div className="px-6 py-3 border-t border-bdr flex justify-end">
          <button onClick={onClose} className="px-4 py-2 text-sm text-txt hover:bg-hover rounded-lg transition">
            Cerrar
          </button>
        </div>
      </div>
    </ModalOverlay>
  );
}
