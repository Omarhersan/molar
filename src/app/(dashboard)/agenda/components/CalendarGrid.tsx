"use client";

import { useMemo } from "react";
import { generateTimeSlots, timeToMinutes } from "@/lib/agenda-helpers";
import { calculateAppointmentLayout } from "@/lib/appointment-layout";
import { DoctorColumnHeader, AddDoctorButton } from "./DoctorColumnHeader";
import { GridAppointmentCard } from "./GridAppointmentCard";
import type { Doctor, Cita } from "../types";

interface CalendarGridProps {
  doctors: Doctor[];
  citas: Cita[];
  visibleDoctorIds: string[];
  selectedDate: string;
  saldoMap?: Record<string, number>;
  onToggleDoctor: (id: string) => void;
  onAddDoctor: (id: string) => void;
  onClickEmptySlot: (doctorId: string, time: string, date: string) => void;
  onClickCita: (cita: Cita) => void;
}

export function CalendarGrid({
  doctors,
  citas,
  visibleDoctorIds,
  selectedDate,
  saldoMap,
  onToggleDoctor,
  onAddDoctor,
  onClickEmptySlot,
  onClickCita,
}: CalendarGridProps) {
  const timeSlots = useMemo(() => generateTimeSlots(9, 20, 30), []);
  const visibleDoctors = useMemo(
    () => doctors.filter((d) => visibleDoctorIds.includes(d.id)),
    [doctors, visibleDoctorIds]
  );

  // Pre-calculate layouts per doctor
  const doctorDataMap = useMemo(() => {
    const map = new Map<string, { apps: Cita[]; layoutMap: Map<string, { width: string; left: string; zIndex: number }> }>();
    visibleDoctors.forEach((doctor) => {
      const doctorApps = citas.filter((c) => c.doctor_id === doctor.id);
      const layoutMap = calculateAppointmentLayout(doctorApps);
      map.set(doctor.id, { apps: doctorApps, layoutMap });
    });
    return map;
  }, [visibleDoctors, citas]);

  return (
    <div className="agenda-grid bg-surface rounded-xl shadow-sm border border-bdr relative h-full overflow-auto">
      {/* Header Row */}
      <div className="flex-none flex border-b border-bdr bg-surface-inset backdrop-blur-sm sticky top-0 z-40 min-w-fit">
        {/* Time column header */}
        <div className="flex-none w-[80px] border-r border-bdr p-3 text-xs font-semibold uppercase tracking-wider text-txt-3 text-center sticky left-0 bg-surface-inset backdrop-blur-sm z-50">
          Hora
        </div>
        {/* Doctor headers */}
        {visibleDoctors.map((doctor) => (
          <DoctorColumnHeader key={doctor.id} doctor={doctor} onDismiss={onToggleDoctor} />
        ))}
        {/* Add doctor button */}
        <AddDoctorButton allDoctors={doctors} visibleIds={visibleDoctorIds} onAdd={onAddDoctor} />
      </div>

      {/* Body */}
      <div className="min-w-fit flex-1 flex flex-col min-h-0">
        {timeSlots.map((time) => (
          <div key={time} className="calendar-row flex border-b border-bdr-subtle flex-1 min-h-[3rem] relative">
            {/* Time cell */}
            <div className="flex-none w-[80px] border-r border-bdr p-2 font-mono text-xs tabular-nums text-txt-3 text-center bg-surface-inset sticky left-0 z-30 flex items-center justify-center">
              {time}
            </div>

            {/* Doctor cells */}
            {visibleDoctors.map((doctor) => {
              const doctorData = doctorDataMap.get(doctor.id) || { apps: [], layoutMap: new Map() };
              const currentSlotMins = timeToMinutes(time);

              // Appointments STARTING at this time
              const startingApps = doctorData.apps.filter(
                (app) => app.hora_inicio.substring(0, 5) === time
              );

              // Is slot occupied by any appointment?
              const isOccupied = doctorData.apps.some((app) => {
                const startMins = timeToMinutes(app.hora_inicio);
                const endMins = timeToMinutes(app.hora_fin);
                return currentSlotMins >= startMins && currentSlotMins < endMins;
              });

              return (
                <div
                  key={doctor.id}
                  className="flex-none w-[200px] border-r border-bdr-subtle p-1 relative group bg-surface hover:bg-hover transition-colors"
                >
                  {/* Empty slot click target */}
                  <div
                    className={`absolute inset-0 z-0 flex items-center justify-center text-txt-3 text-xs cursor-pointer hover:bg-brand-soft transition-colors ${
                      isOccupied ? "opacity-0 hover:opacity-100" : ""
                    }`}
                    onClick={() => onClickEmptySlot(doctor.id, time, selectedDate)}
                    title="Agregar cita"
                  >
                    <span className="font-medium text-brand text-lg opacity-0 group-hover:opacity-100">+</span>
                  </div>

                  {/* Appointment cards starting here */}
                  {startingApps.map((cita) => {
                    const layout = doctorData.layoutMap.get(cita.id) || { width: "90%", left: "0%", zIndex: 10 };
                    const startMins = timeToMinutes(cita.hora_inicio);
                    const endMins = timeToMinutes(cita.hora_fin);
                    const durationMins = endMins - startMins;
                    const slots = Math.max(1, Math.ceil(durationMins / 30));

                    return (
                      <GridAppointmentCard
                        key={cita.id}
                        cita={cita}
                        slots={slots}
                        layout={layout}
                        saldo={cita.paciente_id && saldoMap ? saldoMap[cita.paciente_id] : undefined}
                        onClick={() => onClickCita(cita)}
                      />
                    );
                  })}
                </div>
              );
            })}

            {/* Spacer for add doctor column */}
            <div className="flex-none w-[150px] bg-surface-inset" />
          </div>
        ))}
      </div>
    </div>
  );
}
