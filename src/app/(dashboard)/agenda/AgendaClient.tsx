"use client";

import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { toast } from "@/lib/toast";
import { PatientSearchInput } from "@/components/ui/PatientSearchInput";
import type { PatientResult } from "@/lib/patient-search";
import { getTreatmentClass } from "@/lib/treatment-helpers";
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
  WEEKDAY_NAMES,
  getEndTime,
  timeToMinutes,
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
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function AgendaClient({ initialCitas, doctors, catalog, userRole, currentUserId, initialDate }: Props) {
  // State
  const [citas, setCitas] = useState<Cita[]>(initialCitas);
  const [currentDate, setCurrentDate] = useState(initialDate);
  const [loading, setLoading] = useState(false);
  const [doctorFilter, setDoctorFilter] = useState<string>("all");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedCita, setSelectedCita] = useState<Cita | null>(null);
  const [showCancelled, setShowCancelled] = useState(false);
  const [cancelledCitas, setCancelledCitas] = useState<Cita[]>([]);
  const [showCalendar, setShowCalendar] = useState(false);
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);

  const timeSlots = useMemo(() => generateTimeSlots(), []);
  const today = useMemo(() => getTodayMX(), []);

  // -------------------------------------------------------------------------
  // Data fetching
  // -------------------------------------------------------------------------

  const fetchCitas = useCallback(async (date: string, onlyDeleted = false) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ fecha: date, limit: "200" });
      if (onlyDeleted) params.set("only_deleted", "true");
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
  }, []);

  const refreshDay = useCallback(async (date: string) => {
    const data = await fetchCitas(date);
    setCitas(data);
    if (showCancelled) {
      const cancelled = await fetchCitas(date, true);
      setCancelledCitas(cancelled);
    }
  }, [fetchCitas, showCancelled]);

  // Navigate date
  const goToDate = useCallback(async (date: string) => {
    setCurrentDate(date);
    setShowCalendar(false);
    const data = await fetchCitas(date);
    setCitas(data);
    setShowCancelled(false);
    setCancelledCitas([]);
  }, [fetchCitas]);

  const goToday = useCallback(() => goToDate(today), [today, goToDate]);
  const goPrev = useCallback(() => goToDate(addDays(currentDate, -1)), [currentDate, goToDate]);
  const goNext = useCallback(() => goToDate(addDays(currentDate, 1)), [currentDate, goToDate]);

  // Filter citas by doctor
  const filteredCitas = useMemo(
    () => doctorFilter === "all" ? citas : citas.filter((c) => c.doctor_id === doctorFilter),
    [citas, doctorFilter]
  );

  // Load cancelled
  const toggleCancelled = useCallback(async () => {
    if (!showCancelled) {
      const data = await fetchCitas(currentDate, true);
      setCancelledCitas(data);
    }
    setShowCancelled((v) => !v);
  }, [showCancelled, currentDate, fetchCitas]);

  // -------------------------------------------------------------------------
  // Actions
  // -------------------------------------------------------------------------

  const updateStatus = useCallback(async (cita: Cita, newStatus: string) => {
    try {
      const res = await fetch("/api/citas", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: cita.id, estado: newStatus }),
      });
      if (!res.ok) throw new Error("Error al actualizar estado");
      toast.success(`Cita ${STATUS_LABELS[newStatus] || newStatus}`);
      setShowDetailModal(false);
      setSelectedCita(null);
      await refreshDay(currentDate);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al actualizar");
    }
  }, [currentDate, refreshDay]);

  // -------------------------------------------------------------------------
  // Render helpers
  // -------------------------------------------------------------------------

  const getAppointmentStyle = (cita: Cita) => {
    const color = cita.catalogo_tratamiento?.color;
    if (color) return { backgroundColor: color + "20", borderLeftColor: color };
    const cls = getTreatmentClass(cita.catalogo_tratamiento?.nombre || cita.tratamiento?.nombre);
    return { className: cls };
  };

  // Count by slot for density indicator
  const slotCounts = useMemo(() => {
    const map: Record<string, number> = {};
    filteredCitas.forEach((c) => {
      const key = c.hora_inicio?.substring(0, 5);
      if (key) map[key] = (map[key] || 0) + 1;
    });
    return map;
  }, [filteredCitas]);

  // -------------------------------------------------------------------------
  // Layout
  // -------------------------------------------------------------------------

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Agenda</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition"
          >
            + Nueva Cita
          </button>
        </div>
      </div>

      {/* Date Navigator */}
      <DateNavigator
        currentDate={currentDate}
        isToday={currentDate === today}
        showCalendar={showCalendar}
        onPrev={goPrev}
        onNext={goNext}
        onToday={goToday}
        onToggleCalendar={() => setShowCalendar((v) => !v)}
        onSelectDate={goToDate}
      />

      {/* Filters bar */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Doctor filter */}
        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-600 dark:text-gray-400">Doctor:</label>
          <select
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            className="text-sm border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-1.5 bg-white dark:bg-gray-700 dark:text-white"
          >
            <option value="all">Todos ({citas.length})</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                Dr. {d.nombre} {d.apellidos?.split(" ")[0] || ""} ({citas.filter((c) => c.doctor_id === d.id).length})
              </option>
            ))}
          </select>
        </div>

        {/* Cancelled toggle */}
        <button
          onClick={toggleCancelled}
          className={`text-sm px-3 py-1.5 rounded-lg border transition ${
            showCancelled
              ? "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300"
              : "border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700"
          }`}
        >
          {showCancelled ? "Ocultar canceladas" : "Ver canceladas"}
        </button>

        {/* Summary */}
        <span className="text-sm text-gray-500 dark:text-gray-400 ml-auto">
          {filteredCitas.length} cita{filteredCitas.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Loading overlay */}
      {loading && (
        <div className="flex justify-center py-8">
          <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {/* Time Grid */}
      {!loading && (
        <TimeGrid
          timeSlots={timeSlots}
          citas={filteredCitas}
          slotCounts={slotCounts}
          onClickCita={(c) => {
            setSelectedCita(c);
            setShowDetailModal(true);
          }}
          onClickSlot={(time) => {
            setShowAddModal(true);
          }}
        />
      )}

      {/* Cancelled list */}
      {showCancelled && cancelledCitas.length > 0 && (
        <CancelledList citas={cancelledCitas} />
      )}
      {showCancelled && cancelledCitas.length === 0 && !loading && (
        <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">No hay citas canceladas para este dia.</p>
      )}

      {/* Modals */}
      {showAddModal && (
        <AddAppointmentModal
          doctors={doctors}
          catalog={catalog}
          currentDate={currentDate}
          timeSlots={timeSlots}
          onClose={() => setShowAddModal(false)}
          onCreated={() => {
            setShowAddModal(false);
            refreshDay(currentDate);
          }}
        />
      )}

      {showDetailModal && selectedCita && (
        <AppointmentDetailModal
          cita={selectedCita}
          userRole={userRole}
          onClose={() => {
            setShowDetailModal(false);
            setSelectedCita(null);
          }}
          onConfirm={() => updateStatus(selectedCita, "confirmada")}
          onComplete={() => updateStatus(selectedCita, "completada")}
          onNoShow={() => updateStatus(selectedCita, "no_asistio")}
          onCancel={() => {
            setShowDetailModal(false);
            setShowCancelModal(true);
          }}
          onReschedule={() => {
            setShowDetailModal(false);
            setShowRescheduleModal(true);
          }}
        />
      )}

      {showCancelModal && selectedCita && (
        <CancelModal
          cita={selectedCita}
          onClose={() => {
            setShowCancelModal(false);
            setSelectedCita(null);
          }}
          onCancelled={() => {
            setShowCancelModal(false);
            setSelectedCita(null);
            refreshDay(currentDate);
          }}
        />
      )}

      {showRescheduleModal && selectedCita && (
        <RescheduleModal
          cita={selectedCita}
          doctors={doctors}
          catalog={catalog}
          timeSlots={timeSlots}
          onClose={() => {
            setShowRescheduleModal(false);
            setSelectedCita(null);
          }}
          onRescheduled={() => {
            setShowRescheduleModal(false);
            setSelectedCita(null);
            refreshDay(currentDate);
          }}
        />
      )}
    </div>
  );
}

// ===========================================================================
// DateNavigator
// ===========================================================================

function DateNavigator({
  currentDate,
  isToday,
  showCalendar,
  onPrev,
  onNext,
  onToday,
  onToggleCalendar,
  onSelectDate,
}: {
  currentDate: string;
  isToday: boolean;
  showCalendar: boolean;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  onToggleCalendar: () => void;
  onSelectDate: (d: string) => void;
}) {
  return (
    <div className="relative">
      <div className="flex items-center gap-2 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-2">
        <button onClick={onPrev} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition" title="Dia anterior">
          <svg className="w-5 h-5 text-gray-600 dark:text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        <button onClick={onToggleCalendar} className="flex-1 text-center px-4 py-1 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg transition">
          <span className="text-lg font-semibold text-gray-900 dark:text-white">{formatDateLong(currentDate)}</span>
        </button>

        <button onClick={onNext} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition" title="Dia siguiente">
          <svg className="w-5 h-5 text-gray-600 dark:text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>

        {!isToday && (
          <button onClick={onToday} className="px-3 py-1.5 text-sm bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/50 transition">
            Hoy
          </button>
        )}
      </div>

      {showCalendar && (
        <MiniCalendar currentDate={currentDate} onSelect={onSelectDate} />
      )}
    </div>
  );
}

// ===========================================================================
// MiniCalendar
// ===========================================================================

function MiniCalendar({ currentDate, onSelect }: { currentDate: string; onSelect: (d: string) => void }) {
  const [viewYear, viewMonth] = useMemo(() => {
    const [y, m] = currentDate.split("-").map(Number);
    return [y, m - 1];
  }, [currentDate]);

  const [year, setYear] = useState(viewYear);
  const [month, setMonth] = useState(viewMonth);
  const today = useMemo(() => getTodayMX(), []);

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDow = new Date(year, month, 1).getDay();
  const days: (number | null)[] = [];
  for (let i = 0; i < firstDow; i++) days.push(null);
  for (let d = 1; d <= daysInMonth; d++) days.push(d);

  const prevMonth = () => {
    if (month === 0) { setMonth(11); setYear((y) => y - 1); }
    else setMonth((m) => m - 1);
  };
  const nextMonth = () => {
    if (month === 11) { setMonth(0); setYear((y) => y + 1); }
    else setMonth((m) => m + 1);
  };

  return (
    <div className="absolute z-50 mt-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl p-4 w-72">
      <div className="flex items-center justify-between mb-3">
        <button onClick={prevMonth} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        </button>
        <span className="text-sm font-medium text-gray-900 dark:text-white">{MONTH_NAMES[month]} {year}</span>
        <button onClick={nextMonth} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {["Do", "Lu", "Ma", "Mi", "Ju", "Vi", "Sa"].map((d) => (
          <span key={d} className="text-xs text-gray-500 dark:text-gray-400 font-medium py-1">{d}</span>
        ))}
        {days.map((d, i) => {
          if (d === null) return <span key={`e-${i}`} />;
          const dateStr = `${year}-${(month + 1).toString().padStart(2, "0")}-${d.toString().padStart(2, "0")}`;
          const isSelected = dateStr === currentDate;
          const isToday = dateStr === today;
          return (
            <button
              key={dateStr}
              onClick={() => onSelect(dateStr)}
              className={`text-sm py-1 rounded transition ${
                isSelected
                  ? "bg-blue-600 text-white"
                  : isToday
                  ? "bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300 font-medium"
                  : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
              }`}
            >
              {d}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ===========================================================================
// TimeGrid
// ===========================================================================

function TimeGrid({
  timeSlots,
  citas,
  slotCounts,
  onClickCita,
  onClickSlot,
}: {
  timeSlots: string[];
  citas: Cita[];
  slotCounts: Record<string, number>;
  onClickCita: (c: Cita) => void;
  onClickSlot: (time: string) => void;
}) {
  // Group citas by start time slot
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
    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
      {timeSlots.map((slot) => {
        const slotCitas = citasBySlot[slot] || [];
        const hasAppointments = slotCitas.length > 0;

        return (
          <div
            key={slot}
            className={`flex border-b border-gray-100 dark:border-gray-700 last:border-0 min-h-[3rem] ${
              !hasAppointments ? "hover:bg-gray-50 dark:hover:bg-gray-750 cursor-pointer" : ""
            }`}
            onClick={() => !hasAppointments && onClickSlot(slot)}
          >
            {/* Time label */}
            <div className="w-20 shrink-0 px-3 py-2 text-sm text-gray-500 dark:text-gray-400 font-mono border-r border-gray-100 dark:border-gray-700 flex items-start pt-3">
              {formatTime(slot)}
            </div>

            {/* Appointments */}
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

// ===========================================================================
// AppointmentCard
// ===========================================================================

function AppointmentCard({ cita, onClick }: { cita: Cita; onClick: () => void }) {
  const statusColors = STATUS_COLORS[cita.estado] || STATUS_COLORS.programada;
  const catalogColor = cita.catalogo_tratamiento?.color;
  const treatmentName = cita.catalogo_tratamiento?.nombre || cita.tratamiento?.nombre || "Sin tratamiento";
  const patientName = cita.paciente ? `${cita.paciente.nombre} ${cita.paciente.apellidos}` : "Sin paciente";
  const doctorName = cita.doctor ? `Dr. ${cita.doctor.nombre}` : "";

  return (
    <button
      onClick={onClick}
      className={`flex-1 min-w-[200px] max-w-full text-left rounded-lg border px-3 py-2 transition hover:shadow-md ${statusColors.bg} ${statusColors.border}`}
      style={catalogColor ? { borderLeftColor: catalogColor, borderLeftWidth: "4px" } : undefined}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-gray-900 dark:text-white truncate">{patientName}</span>
        <span className={`text-xs px-1.5 py-0.5 rounded-full ${getStatusBadgeClass(cita.estado)}`}>
          {STATUS_LABELS[cita.estado] || cita.estado}
        </span>
      </div>
      <div className="flex items-center gap-2 mt-1 text-xs text-gray-600 dark:text-gray-400">
        <span>{formatTime(cita.hora_inicio)}{cita.hora_fin ? ` - ${formatTime(cita.hora_fin)}` : ""}</span>
        <span className="text-gray-300 dark:text-gray-600">|</span>
        <span className="truncate">{treatmentName}</span>
      </div>
      {doctorName && (
        <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{doctorName}</div>
      )}
    </button>
  );
}

// ===========================================================================
// CancelledList
// ===========================================================================

function CancelledList({ citas }: { citas: Cita[] }) {
  return (
    <div className="bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800 rounded-lg p-4">
      <h3 className="text-sm font-semibold text-red-700 dark:text-red-300 mb-3">
        Citas canceladas ({citas.length})
      </h3>
      <div className="space-y-2">
        {citas.map((c) => {
          const patientName = c.paciente ? `${c.paciente.nombre} ${c.paciente.apellidos}` : "Sin paciente";
          return (
            <div key={c.id} className="flex items-center justify-between bg-white dark:bg-gray-800 rounded-lg px-3 py-2 border border-red-100 dark:border-red-900">
              <div>
                <span className="text-sm font-medium text-gray-900 dark:text-white">{patientName}</span>
                <span className="text-xs text-gray-500 dark:text-gray-400 ml-2">
                  {formatTime(c.hora_inicio)}{c.hora_fin ? ` - ${formatTime(c.hora_fin)}` : ""}
                </span>
              </div>
              <div className="text-xs text-red-600 dark:text-red-400">
                {c.motivo_cancelacion || "Sin motivo"}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ===========================================================================
// AddAppointmentModal
// ===========================================================================

function AddAppointmentModal({
  doctors,
  catalog,
  currentDate,
  timeSlots,
  onClose,
  onCreated,
}: {
  doctors: Doctor[];
  catalog: CatalogItem[];
  currentDate: string;
  timeSlots: string[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [patient, setPatient] = useState<PatientResult | null>(null);
  const [doctorId, setDoctorId] = useState(doctors[0]?.id || "");
  const [fecha, setFecha] = useState(currentDate);
  const [horaInicio, setHoraInicio] = useState("09:00");
  const [horaFin, setHoraFin] = useState("09:30");
  const [catalogoId, setCatalogoId] = useState("");
  const [notas, setNotas] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Auto-set end time based on treatment duration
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
      // Default 30 min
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
    <ModalOverlay onClose={onClose}>
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-lg w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Nueva Cita</h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition">
            <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="px-6 py-4 space-y-4">
          {/* Patient search */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Paciente</label>
            {patient ? (
              <div className="flex items-center justify-between bg-blue-50 dark:bg-blue-900/20 rounded-lg px-3 py-2">
                <span className="text-sm font-medium text-blue-700 dark:text-blue-300">
                  {patient.nombre} {patient.apellidos}
                  {patient.expediente && <span className="ml-2 text-xs text-blue-500">Exp: {patient.expediente}</span>}
                </span>
                <button onClick={() => setPatient(null)} className="text-blue-500 hover:text-blue-700 text-sm">Cambiar</button>
              </div>
            ) : (
              <PatientSearchInput onSelect={setPatient} placeholder="Buscar paciente por nombre o expediente..." />
            )}
          </div>

          {/* Doctor */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Doctor</label>
            <select
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 dark:text-white"
            >
              <option value="">Seleccionar doctor...</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>Dr. {d.nombre} {d.apellidos}</option>
              ))}
            </select>
          </div>

          {/* Date */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Fecha</label>
            <input
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 dark:text-white"
            />
          </div>

          {/* Time */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Hora inicio</label>
              <select
                value={horaInicio}
                onChange={(e) => handleStartChange(e.target.value)}
                className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 dark:text-white"
              >
                {timeSlots.map((t) => (
                  <option key={t} value={t}>{formatTime(t)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Hora fin</label>
              <select
                value={horaFin}
                onChange={(e) => setHoraFin(e.target.value)}
                className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 dark:text-white"
              >
                {timeSlots.filter((t) => t > horaInicio).map((t) => (
                  <option key={t} value={t}>{formatTime(t)}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Treatment from catalog */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Tratamiento</label>
            <select
              value={catalogoId}
              onChange={(e) => handleCatalogChange(e.target.value)}
              className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 dark:text-white"
            >
              <option value="">Sin tratamiento especifico</option>
              {catalog.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre} {c.duracion > 0 ? `(${c.duracion} min)` : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Notas</label>
            <textarea
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              rows={2}
              placeholder="Notas opcionales..."
              className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 dark:text-white resize-none"
            />
          </div>
        </div>

        <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition"
          >
            Cancelar
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting || !patient}
            className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? "Creando..." : "Crear Cita"}
          </button>
        </div>
      </div>
    </ModalOverlay>
  );
}

// ===========================================================================
// AppointmentDetailModal
// ===========================================================================

function AppointmentDetailModal({
  cita,
  userRole,
  onClose,
  onConfirm,
  onComplete,
  onNoShow,
  onCancel,
  onReschedule,
}: {
  cita: Cita;
  userRole: string;
  onClose: () => void;
  onConfirm: () => void;
  onComplete: () => void;
  onNoShow: () => void;
  onCancel: () => void;
  onReschedule: () => void;
}) {
  const patientName = cita.paciente ? `${cita.paciente.nombre} ${cita.paciente.apellidos}` : "Sin paciente";
  const doctorName = cita.doctor ? `Dr. ${cita.doctor.nombre} ${cita.doctor.apellidos}` : "Sin doctor";
  const treatmentName = cita.catalogo_tratamiento?.nombre || cita.tratamiento?.nombre || "Sin tratamiento";
  const statusColors = STATUS_COLORS[cita.estado] || STATUS_COLORS.programada;
  const canEdit = ["owner", "admin", "recepcion"].includes(userRole);

  return (
    <ModalOverlay onClose={onClose}>
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-md w-full mx-4">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Detalle de Cita</h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition">
            <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="px-6 py-4 space-y-3">
          {/* Status badge */}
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

        {/* Actions */}
        {canEdit && (
          <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 space-y-2">
            {cita.estado === "programada" && (
              <div className="flex flex-wrap gap-2">
                <ActionButton onClick={onConfirm} color="green" label="Confirmar" />
                <ActionButton onClick={onComplete} color="gray" label="Completar" />
                <ActionButton onClick={onNoShow} color="red" label="No Asistio" />
              </div>
            )}
            {cita.estado === "confirmada" && (
              <div className="flex flex-wrap gap-2">
                <ActionButton onClick={onComplete} color="gray" label="Completar" />
                <ActionButton onClick={onNoShow} color="red" label="No Asistio" />
              </div>
            )}
            {["programada", "confirmada"].includes(cita.estado) && (
              <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-100 dark:border-gray-700">
                <ActionButton onClick={onReschedule} color="blue" label="Reagendar" />
                <ActionButton onClick={onCancel} color="red" label="Cancelar" />
              </div>
            )}
          </div>
        )}

        <div className="px-6 py-3 border-t border-gray-200 dark:border-gray-700 flex justify-end">
          <button onClick={onClose} className="px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition">
            Cerrar
          </button>
        </div>
      </div>
    </ModalOverlay>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">{label}</span>
      <p className="text-sm text-gray-900 dark:text-white">{value}</p>
    </div>
  );
}

function ActionButton({ onClick, color, label }: { onClick: () => void; color: string; label: string }) {
  const colorClasses: Record<string, string> = {
    green: "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 hover:bg-green-100 dark:hover:bg-green-900/40 border-green-200 dark:border-green-800",
    red: "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/40 border-red-200 dark:border-red-800",
    blue: "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/40 border-blue-200 dark:border-blue-800",
    gray: "bg-gray-50 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 border-gray-200 dark:border-gray-600",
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

// ===========================================================================
// CancelModal
// ===========================================================================

function CancelModal({
  cita,
  onClose,
  onCancelled,
}: {
  cita: Cita;
  onClose: () => void;
  onCancelled: () => void;
}) {
  const [motivo, setMotivo] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleCancel = async () => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/citas", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: cita.id,
          motivo_cancelacion: motivo || "cancelada",
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Error al cancelar");
      }
      toast.success("Cita cancelada");
      onCancelled();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al cancelar cita");
    } finally {
      setSubmitting(false);
    }
  };

  const patientName = cita.paciente ? `${cita.paciente.nombre} ${cita.paciente.apellidos}` : "Cita";

  return (
    <ModalOverlay onClose={onClose}>
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-md w-full mx-4">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Cancelar Cita</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {patientName} - {formatTime(cita.hora_inicio)}
          </p>
        </div>
        <div className="px-6 py-4">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Motivo de cancelacion</label>
          <textarea
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            rows={3}
            placeholder="Motivo de cancelacion (opcional)..."
            className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 dark:text-white resize-none"
          />
        </div>
        <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition">
            Volver
          </button>
          <button
            onClick={handleCancel}
            disabled={submitting}
            className="px-4 py-2 text-sm bg-red-600 hover:bg-red-700 text-white rounded-lg transition disabled:opacity-50"
          >
            {submitting ? "Cancelando..." : "Cancelar Cita"}
          </button>
        </div>
      </div>
    </ModalOverlay>
  );
}

// ===========================================================================
// RescheduleModal
// ===========================================================================

function RescheduleModal({
  cita,
  doctors,
  catalog,
  timeSlots,
  onClose,
  onRescheduled,
}: {
  cita: Cita;
  doctors: Doctor[];
  catalog: CatalogItem[];
  timeSlots: string[];
  onClose: () => void;
  onRescheduled: () => void;
}) {
  const [newFecha, setNewFecha] = useState(cita.fecha);
  const [newHoraInicio, setNewHoraInicio] = useState(cita.hora_inicio?.substring(0, 5) || "09:00");
  const [newHoraFin, setNewHoraFin] = useState(cita.hora_fin?.substring(0, 5) || "09:30");
  const [newDoctorId, setNewDoctorId] = useState(cita.doctor_id);
  const [submitting, setSubmitting] = useState(false);

  const handleStartChange = (time: string) => {
    setNewHoraInicio(time);
    // Preserve duration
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

  return (
    <ModalOverlay onClose={onClose}>
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-lg w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Reagendar Cita</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {patientName} - Originalmente: {formatDateLong(cita.fecha)} a las {formatTime(cita.hora_inicio)}
          </p>
        </div>

        <div className="px-6 py-4 space-y-4">
          {/* New date */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nueva fecha</label>
            <input
              type="date"
              value={newFecha}
              onChange={(e) => setNewFecha(e.target.value)}
              className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 dark:text-white"
            />
          </div>

          {/* New time */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nueva hora inicio</label>
              <select
                value={newHoraInicio}
                onChange={(e) => handleStartChange(e.target.value)}
                className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 dark:text-white"
              >
                {timeSlots.map((t) => (
                  <option key={t} value={t}>{formatTime(t)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nueva hora fin</label>
              <select
                value={newHoraFin}
                onChange={(e) => setNewHoraFin(e.target.value)}
                className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 dark:text-white"
              >
                {timeSlots.filter((t) => t > newHoraInicio).map((t) => (
                  <option key={t} value={t}>{formatTime(t)}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Doctor */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Doctor</label>
            <select
              value={newDoctorId}
              onChange={(e) => setNewDoctorId(e.target.value)}
              className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 dark:text-white"
            >
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>Dr. {d.nombre} {d.apellidos}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition">
            Cancelar
          </button>
          <button
            onClick={handleReschedule}
            disabled={submitting}
            className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition disabled:opacity-50"
          >
            {submitting ? "Reagendando..." : "Reagendar"}
          </button>
        </div>
      </div>
    </ModalOverlay>
  );
}

// ===========================================================================
// ModalOverlay (shared)
// ===========================================================================

function ModalOverlay({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, [onClose]);

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center"
      onClick={(e) => e.target === overlayRef.current && onClose()}
    >
      {children}
    </div>
  );
}
