"use client";

import { useState, useCallback, useMemo } from "react";
import { toast } from "@/lib/toast";
import { generateTimeSlots, addDays, getTodayMX, STATUS_LABELS } from "@/lib/agenda-helpers";
import { DateNavigator } from "./components/DateNavigator";
import { MiniCalendar } from "./components/MiniCalendar";
import { CalendarGrid } from "./components/CalendarGrid";
import { OrphanBanner } from "./components/OrphanBanner";
import { CancelledAppointmentsModal } from "./components/CancelledAppointmentsModal";
import { AddAppointmentModal } from "./components/AddAppointmentModal";
import { AppointmentDetailModal } from "./components/AppointmentDetailModal";
import { CancelModal } from "./components/CancelModal";
import { RescheduleModal } from "./components/RescheduleModal";
import type { Doctor, CatalogItem, Cita } from "./types";

interface Props {
  initialCitas: Cita[];
  doctors: Doctor[];
  catalog: CatalogItem[];
  saldoMap?: Record<string, number>;
  userRole: string;
  currentUserId: string;
  initialDate: string;
}

export function AgendaClient({ initialCitas, doctors, catalog, saldoMap, userRole, currentUserId, initialDate }: Props) {
  const [citas, setCitas] = useState<Cita[]>(initialCitas);
  const [currentDate, setCurrentDate] = useState(initialDate);
  const [loading, setLoading] = useState(false);
  const [visibleDoctorIds, setVisibleDoctorIds] = useState<string[]>(() => doctors.map((d) => d.id));
  const [showAddModal, setShowAddModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedCita, setSelectedCita] = useState<Cita | null>(null);
  const [showCalendar, setShowCalendar] = useState(false);
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showCancelledModal, setShowCancelledModal] = useState(false);

  // Prefill values for new appointment (from clicking empty slot)
  const [prefillDoctor, setPrefillDoctor] = useState("");
  const [prefillTime, setPrefillTime] = useState("");

  const timeSlots = useMemo(() => generateTimeSlots(), []);
  const today = useMemo(() => getTodayMX(), []);

  // ---------------------------------------------------------------------------
  // Data fetching
  // ---------------------------------------------------------------------------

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
  }, [fetchCitas]);

  const goToDate = useCallback(async (date: string) => {
    setCurrentDate(date);
    setShowCalendar(false);
    const data = await fetchCitas(date);
    setCitas(data);
  }, [fetchCitas]);

  const goToday = useCallback(() => goToDate(today), [today, goToDate]);
  const goPrev = useCallback(() => goToDate(addDays(currentDate, -1)), [currentDate, goToDate]);
  const goNext = useCallback(() => goToDate(addDays(currentDate, 1)), [currentDate, goToDate]);

  // ---------------------------------------------------------------------------
  // Doctor visibility
  // ---------------------------------------------------------------------------

  const toggleDoctor = useCallback((id: string) => {
    setVisibleDoctorIds((prev) => prev.filter((did) => did !== id));
  }, []);

  const addDoctor = useCallback((id: string) => {
    setVisibleDoctorIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------

  const updateStatus = useCallback(async (cita: Cita, newStatus: string) => {
    const previousCitas = citas;

    // Optimistic update — instant UI
    setCitas((prev) =>
      prev.map((c) => (c.id === cita.id ? { ...c, estado: newStatus } : c))
    );
    setShowDetailModal(false);
    setSelectedCita(null);

    try {
      const res = await fetch("/api/citas", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: cita.id, estado: newStatus }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Error al actualizar estado");
      }
      toast.success(`Cita ${STATUS_LABELS[newStatus] || newStatus}`);
    } catch (err) {
      // Rollback
      setCitas(previousCitas);
      toast.error(err instanceof Error ? err.message : "Error al actualizar");
    }
  }, [citas]);

  const handleClickEmptySlot = useCallback((doctorId: string, time: string, _date: string) => {
    setPrefillDoctor(doctorId);
    setPrefillTime(time);
    setShowAddModal(true);
  }, []);

  const handleRecoverCita = useCallback((cita: Cita) => {
    setSelectedCita(cita);
    setShowCancelledModal(false);
    setShowRescheduleModal(true);
  }, []);

  // ---------------------------------------------------------------------------
  // Layout
  // ---------------------------------------------------------------------------

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-2xl font-bold font-heading text-txt">Agenda</h1>
        <div className="flex items-center gap-2">
          <a
            href={`/agenda/print?date=${currentDate}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm px-3 py-1.5 rounded-lg border border-bdr-strong text-txt-2 hover:bg-hover transition"
          >
            Resumen
          </a>
          <button
            onClick={() => setShowCancelledModal(true)}
            className="text-sm px-3 py-1.5 rounded-lg border border-bdr-strong text-txt-2 hover:bg-hover transition"
          >
            Reagendar
          </button>
          <button
            onClick={() => {
              setPrefillDoctor("");
              setPrefillTime("");
              setShowAddModal(true);
            }}
            className="px-4 py-2 bg-brand hover:bg-brand-hover text-txt-inv text-sm font-medium rounded-lg transition"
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

      {/* Summary bar */}
      <div className="flex items-center justify-between text-sm text-txt-2">
        <span>
          {citas.length} cita{citas.length !== 1 ? "s" : ""} &middot; {visibleDoctorIds.length} doctor{visibleDoctorIds.length !== 1 ? "es" : ""}
        </span>
        {loading && (
          <div className="w-5 h-5 border-2 border-brand border-t-transparent rounded-full animate-spin" />
        )}
      </div>

      {/* Orphan appointments banner */}
      <OrphanBanner onRecoverCita={handleRecoverCita} />

      {/* Main content: Grid + Sidebar */}
      <div className="flex flex-col lg:flex-row gap-4">
        {/* Calendar Grid */}
        <div className="flex-1 min-w-0">
          <CalendarGrid
            doctors={doctors}
            citas={citas}
            visibleDoctorIds={visibleDoctorIds}
            selectedDate={currentDate}
            saldoMap={saldoMap}
            onToggleDoctor={toggleDoctor}
            onAddDoctor={addDoctor}
            onClickEmptySlot={handleClickEmptySlot}
            onClickCita={(c) => {
              setSelectedCita(c);
              setShowDetailModal(true);
            }}
          />
        </div>

        {/* Sidebar — visible only on desktop */}
        <div className="hidden lg:block w-72 shrink-0 space-y-4">
          <MiniCalendar currentDate={currentDate} onSelect={goToDate} inline />
          <div className="bg-surface border border-bdr rounded-xl p-4">
            <div className="font-heading text-xs font-medium uppercase tracking-wider text-txt-3 mb-2">
              Resumen del dia
            </div>
            <div className="space-y-1 text-sm text-txt">
              <div className="flex justify-between">
                <span>Total citas</span>
                <span className="font-medium">{citas.length}</span>
              </div>
              <div className="flex justify-between">
                <span>Doctores</span>
                <span className="font-medium">{visibleDoctorIds.length}</span>
              </div>
              {doctors.map((d) => {
                const count = citas.filter((c) => c.doctor_id === d.id).length;
                if (count === 0) return null;
                return (
                  <div key={d.id} className="flex justify-between text-xs text-txt-2 pl-2">
                    <span>Dr. {d.nombre}</span>
                    <span>{count}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      {showAddModal && (
        <AddAppointmentModal
          doctors={doctors}
          catalog={catalog}
          currentDate={currentDate}
          timeSlots={timeSlots}
          prefillDoctor={prefillDoctor}
          prefillTime={prefillTime}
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

      {showCancelledModal && (
        <CancelledAppointmentsModal
          onClose={() => setShowCancelledModal(false)}
          onRecoverCita={handleRecoverCita}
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
