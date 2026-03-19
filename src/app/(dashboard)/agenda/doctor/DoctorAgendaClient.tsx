"use client";

import { useState, useCallback, useMemo } from "react";
import { toast } from "@/lib/toast";
import { getStatusBadgeClass } from "@/lib/status-helpers";
import {
  generateTimeSlots,
  formatTime,
  formatDateLong,
  addDays,
  getTodayMX,
  STATUS_LABELS,
  STATUS_COLORS,
  MONTH_NAMES,
} from "@/lib/agenda-helpers";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Doctor {
  id: string;
  nombre: string;
  apellidos: string;
}

interface CatalogItem {
  id: string;
  nombre: string;
  duracion: number;
  codigo: string;
  color: string | null;
}

interface Cita {
  id: string;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  estado: string;
  notas: string | null;
  doctor_id: string;
  paciente_id: string;
  tratamiento_id: string | null;
  catalogo_tratamiento_id: string | null;
  deleted_at: string | null;
  motivo_cancelacion: string | null;
  created_at: string;
  doctor: { id: string; nombre: string; apellidos: string } | null;
  paciente: { id: string; nombre: string; apellidos: string } | null;
  tratamiento: { id: string; nombre: string } | null;
  catalogo_tratamiento: { id: string; nombre: string; duracion: number; codigo: string; color: string | null } | null;
}

interface Props {
  initialCitas: Cita[];
  doctors: Doctor[];
  catalog: CatalogItem[];
  userRole: string;
  currentUserId: string;
  initialDate: string;
  isDoctorRole: boolean;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function DoctorAgendaClient({
  initialCitas,
  doctors,
  catalog,
  userRole,
  currentUserId,
  initialDate,
  isDoctorRole,
}: Props) {
  const [citas, setCitas] = useState<Cita[]>(initialCitas);
  const [currentDate, setCurrentDate] = useState(initialDate);
  const [loading, setLoading] = useState(false);
  const [doctorFilter, setDoctorFilter] = useState<string>(isDoctorRole ? currentUserId : "all");
  const [selectedCita, setSelectedCita] = useState<Cita | null>(null);

  const timeSlots = useMemo(() => generateTimeSlots(), []);
  const today = useMemo(() => getTodayMX(), []);

  // -------------------------------------------------------------------------
  // Data fetching
  // -------------------------------------------------------------------------

  const fetchCitas = useCallback(
    async (date: string) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ fecha: date, limit: "200" });
        if (isDoctorRole) params.set("doctor_id", currentUserId);
        const res = await fetch(`/api/citas?${params}`);
        if (!res.ok) throw new Error("Error al cargar citas");
        const json = await res.json();
        return (json.data || []) as Cita[];
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Error al cargar citas");
        return [];
      } finally {
        setLoading(false);
      }
    },
    [isDoctorRole, currentUserId]
  );

  const goToDate = useCallback(
    async (date: string) => {
      setCurrentDate(date);
      const data = await fetchCitas(date);
      setCitas(data);
    },
    [fetchCitas]
  );

  const goToday = useCallback(() => goToDate(today), [today, goToDate]);
  const goPrev = useCallback(() => goToDate(addDays(currentDate, -1)), [currentDate, goToDate]);
  const goNext = useCallback(() => goToDate(addDays(currentDate, 1)), [currentDate, goToDate]);

  // Filter by doctor if recepcion/admin viewing multiple doctors
  const filteredCitas = useMemo(
    () => (doctorFilter === "all" ? citas : citas.filter((c) => c.doctor_id === doctorFilter)),
    [citas, doctorFilter]
  );

  // Group by time
  const citasBySlot = useMemo(() => {
    const map: Record<string, Cita[]> = {};
    filteredCitas.forEach((c) => {
      const key = c.hora_inicio?.substring(0, 5);
      if (key) {
        if (!map[key]) map[key] = [];
        map[key].push(c);
      }
    });
    return map;
  }, [filteredCitas]);

  // Status update (doctors can confirm/complete)
  const updateStatus = useCallback(
    async (cita: Cita, newStatus: string) => {
      try {
        const res = await fetch("/api/citas", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: cita.id, estado: newStatus }),
        });
        if (!res.ok) throw new Error("Error al actualizar");
        toast.success(`Cita ${STATUS_LABELS[newStatus] || newStatus}`);
        setSelectedCita(null);
        const data = await fetchCitas(currentDate);
        setCitas(data);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Error al actualizar");
      }
    },
    [currentDate, fetchCitas]
  );

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          {isDoctorRole ? "Mi Agenda" : "Agenda de Doctores"}
        </h1>
        <span className="text-sm text-gray-500 dark:text-gray-400">
          {filteredCitas.length} cita{filteredCitas.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Date Nav */}
      <div className="flex items-center gap-2 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-2">
        <button onClick={goPrev} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition">
          <svg className="w-5 h-5 text-gray-600 dark:text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <span className="flex-1 text-center text-lg font-semibold text-gray-900 dark:text-white">
          {formatDateLong(currentDate)}
        </span>
        <button onClick={goNext} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition">
          <svg className="w-5 h-5 text-gray-600 dark:text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
        {currentDate !== today && (
          <button onClick={goToday} className="px-3 py-1.5 text-sm bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/50 transition">
            Hoy
          </button>
        )}
      </div>

      {/* Doctor filter (for non-doctor roles only) */}
      {!isDoctorRole && doctors.length > 1 && (
        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-600 dark:text-gray-400">Doctor:</label>
          <select
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            className="text-sm border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-1.5 bg-white dark:bg-gray-700 dark:text-white"
          >
            <option value="all">Todos</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                Dr. {d.nombre} {d.apellidos?.split(" ")[0] || ""}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex justify-center py-8">
          <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {/* Time slots */}
      {!loading && filteredCitas.length === 0 && (
        <div className="text-center py-12 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
          <svg className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <p className="text-gray-500 dark:text-gray-400">No hay citas para este dia</p>
        </div>
      )}

      {!loading && filteredCitas.length > 0 && (
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden divide-y divide-gray-100 dark:divide-gray-700">
          {timeSlots.map((slot) => {
            const slotCitas = citasBySlot[slot];
            if (!slotCitas) return null;

            return (
              <div key={slot} className="flex min-h-[3.5rem]">
                {/* Time */}
                <div className="w-20 shrink-0 px-3 py-3 text-sm text-gray-500 dark:text-gray-400 font-mono border-r border-gray-100 dark:border-gray-700">
                  {formatTime(slot)}
                </div>

                {/* Cards */}
                <div className="flex-1 p-2 space-y-1">
                  {slotCitas.map((cita) => {
                    const statusColors = STATUS_COLORS[cita.estado] || STATUS_COLORS.programada;
                    const patientName = cita.paciente
                      ? `${cita.paciente.nombre} ${cita.paciente.apellidos}`
                      : "Sin paciente";
                    const treatmentName =
                      cita.catalogo_tratamiento?.nombre ||
                      cita.tratamiento?.nombre ||
                      "";
                    const catalogColor = cita.catalogo_tratamiento?.color;
                    const isSelected = selectedCita?.id === cita.id;

                    return (
                      <div key={cita.id}>
                        <button
                          onClick={() => setSelectedCita(isSelected ? null : cita)}
                          className={`w-full text-left rounded-lg border px-3 py-2 transition ${statusColors.bg} ${statusColors.border} ${
                            isSelected ? "ring-2 ring-blue-400" : "hover:shadow"
                          }`}
                          style={catalogColor ? { borderLeftColor: catalogColor, borderLeftWidth: "4px" } : undefined}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-gray-900 dark:text-white truncate">
                              {patientName}
                            </span>
                            <span className={`text-xs px-1.5 py-0.5 rounded-full shrink-0 ${getStatusBadgeClass(cita.estado)}`}>
                              {STATUS_LABELS[cita.estado] || cita.estado}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-1 text-xs text-gray-600 dark:text-gray-400">
                            <span>
                              {formatTime(cita.hora_inicio)}
                              {cita.hora_fin ? ` - ${formatTime(cita.hora_fin)}` : ""}
                            </span>
                            {treatmentName && (
                              <>
                                <span className="text-gray-300 dark:text-gray-600">|</span>
                                <span className="truncate">{treatmentName}</span>
                              </>
                            )}
                          </div>
                          {!isDoctorRole && cita.doctor && (
                            <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                              Dr. {cita.doctor.nombre}
                            </div>
                          )}
                          {cita.notas && (
                            <div className="text-xs text-gray-400 dark:text-gray-500 mt-1 line-clamp-1">
                              {cita.notas}
                            </div>
                          )}
                        </button>

                        {/* Inline actions when selected */}
                        {isSelected && (
                          <div className="flex flex-wrap gap-2 mt-1 ml-1">
                            {cita.estado === "programada" && (
                              <>
                                <SmallAction label="Confirmar" color="green" onClick={() => updateStatus(cita, "confirmada")} />
                                <SmallAction label="Completar" color="gray" onClick={() => updateStatus(cita, "completada")} />
                                <SmallAction label="No Asistio" color="red" onClick={() => updateStatus(cita, "no_asistio")} />
                              </>
                            )}
                            {cita.estado === "confirmada" && (
                              <>
                                <SmallAction label="Completar" color="gray" onClick={() => updateStatus(cita, "completada")} />
                                <SmallAction label="No Asistio" color="red" onClick={() => updateStatus(cita, "no_asistio")} />
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// SmallAction
// ---------------------------------------------------------------------------

function SmallAction({ label, color, onClick }: { label: string; color: string; onClick: () => void }) {
  const colorClasses: Record<string, string> = {
    green: "text-green-700 dark:text-green-300 hover:bg-green-50 dark:hover:bg-green-900/30",
    red: "text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-900/30",
    gray: "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700",
  };
  return (
    <button
      onClick={onClick}
      className={`text-xs px-2 py-1 rounded transition ${colorClasses[color] || colorClasses.gray}`}
    >
      {label}
    </button>
  );
}
