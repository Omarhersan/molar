"use client";

import { useMemo } from "react";
import { formatTime } from "@/lib/agenda-helpers";
import { AppointmentCard } from "./AppointmentCard";
import type { Cita } from "../types";

interface TimeGridProps {
  timeSlots: string[];
  citas: Cita[];
  slotCounts: Record<string, number>;
  onClickCita: (c: Cita) => void;
  onClickSlot: (time: string) => void;
}

export function TimeGrid({ timeSlots, citas, slotCounts, onClickCita, onClickSlot }: TimeGridProps) {
  const citasBySlot = useMemo(() => {
    const map: Record<string, Cita[]> = {};
    citas.forEach((c) => {
      const key = c.hora_inicio?.substring(0, 5);
      if (key) {
        if (!map[key]) map[key] = [];
        map[key].push(c);
      }
    });
    return map;
  }, [citas]);

  return (
    <div className="bg-surface border border-bdr rounded-lg overflow-hidden">
      {timeSlots.map((slot) => {
        const slotCitas = citasBySlot[slot] || [];
        const hasAppointments = slotCitas.length > 0;

        return (
          <div
            key={slot}
            className={`flex border-b border-bdr-subtle last:border-0 min-h-[3rem] ${
              !hasAppointments ? "hover:bg-hover cursor-pointer" : ""
            }`}
            onClick={() => !hasAppointments && onClickSlot(slot)}
          >
            <div className="w-20 shrink-0 px-3 py-2 text-sm text-txt-2 font-mono border-r border-bdr-subtle flex items-start pt-3">
              {formatTime(slot)}
            </div>
            <div className="flex-1 p-1 flex flex-wrap gap-1">
              {slotCitas.map((cita) => (
                <AppointmentCard key={cita.id} cita={cita} onClick={() => onClickCita(cita)} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
