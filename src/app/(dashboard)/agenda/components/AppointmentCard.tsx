"use client";

import { formatTime, STATUS_COLORS, STATUS_LABELS } from "@/lib/agenda-helpers";
import { getStatusBadgeClass } from "@/lib/status-helpers";
import type { Cita } from "../types";

interface AppointmentCardProps {
  cita: Cita;
  onClick: () => void;
}

export function AppointmentCard({ cita, onClick }: AppointmentCardProps) {
  const statusColors = STATUS_COLORS[cita.estado] || STATUS_COLORS.programada;
  const catalogColor = cita.catalogo_tratamiento?.color;
  const treatmentName = cita.catalogo_tratamiento?.nombre || cita.tratamiento?.nombre || "Sin tratamiento";
  const patientName = cita.paciente ? `${cita.paciente.nombre} ${cita.paciente.apellidos}` : "Sin paciente";
  const doctorName = cita.doctor ? `Dr. ${cita.doctor.nombre}` : "";

  return (
    <button
      onClick={onClick}
      className={`flex-1 min-w-[180px] max-w-full text-left rounded-lg border px-3 py-2 transition hover:shadow-md ${statusColors.bg} ${statusColors.border}`}
      style={catalogColor ? { borderLeftColor: catalogColor, borderLeftWidth: "4px" } : undefined}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium font-heading text-txt truncate">{patientName}</span>
        <span className={`text-xs px-1.5 py-0.5 rounded-full ${getStatusBadgeClass(cita.estado)}`}>
          {STATUS_LABELS[cita.estado] || cita.estado}
        </span>
      </div>
      <div className="flex items-center gap-2 mt-1 text-xs text-txt-2">
        <span>{formatTime(cita.hora_inicio)}{cita.hora_fin ? ` - ${formatTime(cita.hora_fin)}` : ""}</span>
        <span className="text-txt-3">|</span>
        <span className="truncate">{treatmentName}</span>
      </div>
      {doctorName && (
        <div className="text-xs text-txt-2 mt-0.5">{doctorName}</div>
      )}
    </button>
  );
}
