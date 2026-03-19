"use client";

import { formatTime, STATUS_COLORS } from "@/lib/agenda-helpers";
import { getTreatmentClass } from "@/lib/treatment-helpers";
import { AppointmentTooltip } from "./AppointmentTooltip";
import type { Cita } from "../types";

interface GridAppointmentCardProps {
  cita: Cita;
  slots: number;
  layout: { width: string; left: string; zIndex: number };
  saldo?: number;
  onClick: () => void;
}

export function GridAppointmentCard({ cita, slots, layout, saldo, onClick }: GridAppointmentCardProps) {
  const statusColors = STATUS_COLORS[cita.estado] || STATUS_COLORS.programada;
  const catalogColor = cita.catalogo_tratamiento?.color;
  const treatmentName = cita.catalogo_tratamiento?.nombre || cita.tratamiento?.nombre || "";
  const patientName = cita.paciente ? `${cita.paciente.nombre} ${cita.paciente.apellidos}` : "Sin paciente";
  const treatmentClass = !catalogColor ? getTreatmentClass(treatmentName) : "";

  const cardStyle: React.CSSProperties = {
    height: `calc(${slots * 100}% + ${slots - 1}px - 0.5rem)`,
    width: layout.width,
    left: `calc(${layout.left} + 0.25rem)`,
    zIndex: layout.zIndex,
    ...(catalogColor
      ? { backgroundColor: catalogColor + "20", borderColor: catalogColor }
      : {}),
  };

  return (
    <AppointmentTooltip expediente={cita.paciente?.expediente} saldo={saldo}>
      <button
        className={`rounded-md ${slots === 1 ? "px-1 py-0" : "p-2"} text-xs border cursor-pointer hover:shadow-md transition-all ${statusColors.bg} ${statusColors.border} ${treatmentClass} appointment-card absolute top-1 flex flex-col justify-center overflow-hidden text-left`}
        style={cardStyle}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
      >
        {slots <= 1 ? (
          <div className="flex items-center gap-1 h-full">
            <div className="font-heading font-semibold truncate text-[11px] leading-none shrink-0" style={{ maxWidth: "60%" }}>
              {patientName}
            </div>
            {treatmentName && (
              <div className="truncate text-txt-2 text-[10px] leading-none flex-1">
                - {treatmentName}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-0.5">
            <div className="font-heading font-semibold truncate text-[11px] leading-tight flex justify-between">
              <span>{patientName}</span>
              <span className="font-mono tabular-nums text-txt-2 font-normal">{formatTime(cita.hora_inicio)}</span>
            </div>
            {treatmentName && (
              <div className="truncate text-txt-2 text-[9px] leading-tight mt-0.5">
                {treatmentName}
              </div>
            )}
          </div>
        )}
      </button>
    </AppointmentTooltip>
  );
}
