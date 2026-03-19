"use client";

import { formatTime } from "@/lib/agenda-helpers";
import type { Cita } from "../types";

interface CancelledListProps {
  citas: Cita[];
}

export function CancelledList({ citas }: CancelledListProps) {
  return (
    <div className="bg-err-soft border border-err-border rounded-lg p-4">
      <h3 className="text-sm font-semibold text-err-text mb-3">
        Citas canceladas ({citas.length})
      </h3>
      <div className="space-y-2">
        {citas.map((c) => {
          const patientName = c.paciente ? `${c.paciente.nombre} ${c.paciente.apellidos}` : "Sin paciente";
          return (
            <div key={c.id} className="flex items-center justify-between bg-surface rounded-lg px-3 py-2 border border-err-border">
              <div>
                <span className="text-sm font-medium text-txt">{patientName}</span>
                <span className="text-xs text-txt-2 ml-2">
                  {formatTime(c.hora_inicio)}{c.hora_fin ? ` - ${formatTime(c.hora_fin)}` : ""}
                </span>
              </div>
              <div className="text-xs text-err">
                {c.motivo_cancelacion || "Sin motivo"}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
