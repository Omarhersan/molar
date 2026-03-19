"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { toast } from "@/lib/toast";
import { PatientSearchInput } from "@/components/ui/PatientSearchInput";
import type { PatientResult } from "@/lib/patient-search";
import type { Role } from "@/config/permissions";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Stage {
  id: string;
  numero_etapa: number;
  nombre: string;
  descripcion: string;
  estado: "pendiente" | "en_progreso" | "completada";
  fecha_programada: string;
  fecha_real: string;
  notas: string;
}

interface Evolution {
  id: string;
  fecha: string;
  procedimiento: string;
  notas: string;
  doctor?: { nombre: string; apellidos: string };
}

interface Treatment {
  id: string;
  nombre: string;
  paciente_id: string;
  doctor_id: string;
  paciente: { nombre: string; apellidos: string } | null;
  doctor: { nombre: string; apellidos: string } | null;
  fecha_inicio: string;
  estado: string;
  costo_total: number;
  pagado?: number;
  saldo_pendiente?: number;
  etapas?: Stage[];
  evoluciones?: Evolution[];
  familiar_responsable?: string;
  institucion?: string;
  diagnostico?: string;
  plan_tratamiento?: string;
}

interface Doctor {
  id: string;
  nombre: string;
  apellidos: string;
}

interface Props {
  initialTreatments: Treatment[];
  doctors: Doctor[];
  userRole: Role;
}

interface StageFormRow {
  numero_etapa: number;
  nombre: string;
  descripcion: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const TREATMENT_TYPES = [
  "Abono",
  "Ortodoncia",
  "Operatoria/quirurgica",
  "Endodoncia",
  "Cirugia",
  "Primera cita",
  "General",
  "Implantes",
  "Periodoncia",
  "Otro",
];

const STATUS_OPTIONS = [
  { value: "en_progreso", label: "En progreso" },
  { value: "completado", label: "Completado" },
  { value: "pausado", label: "Pausado" },
  { value: "cancelado", label: "Cancelado" },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(amount || 0);
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return "-";
  try {
    return new Date(dateStr).toLocaleDateString("es-MX", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

function statusStyle(estado: string): string {
  switch (estado) {
    case "en_progreso":
      return "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400";
    case "completado":
    case "completada":
      return "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400";
    case "cancelado":
      return "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400";
    case "pausado":
      return "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400";
    case "pendiente":
      return "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300";
    default:
      return "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300";
  }
}

function statusLabel(estado: string): string {
  switch (estado) {
    case "en_progreso":
      return "En progreso";
    case "completado":
      return "Completado";
    case "completada":
      return "Completada";
    case "cancelado":
      return "Cancelado";
    case "pausado":
      return "Pausado";
    case "pendiente":
      return "Pendiente";
    default:
      return estado;
  }
}

function patientName(t: Treatment): string {
  if (!t.paciente) return "Sin paciente";
  return `${t.paciente.nombre} ${t.paciente.apellidos}`;
}

function doctorName(t: Treatment): string {
  if (!t.doctor) return "-";
  return `${t.doctor.nombre} ${t.doctor.apellidos}`;
}

function calculateProgress(etapas?: Stage[]): number {
  if (!etapas || etapas.length === 0) return 0;
  const completed = etapas.filter((e) => e.estado === "completada").length;
  return Math.round((completed / etapas.length) * 100);
}

// Group treatments by patient
function groupByPatient(treatments: Treatment[]): Map<string, Treatment[]> {
  const map = new Map<string, Treatment[]>();
  for (const t of treatments) {
    const key = t.paciente_id;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(t);
  }
  return map;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function TratamientosClient({ initialTreatments, doctors, userRole }: Props) {
  // State
  const [treatments, setTreatments] = useState<Treatment[]>(initialTreatments);
  const [selectedTreatment, setSelectedTreatment] = useState<Treatment | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [balanceFilter, setBalanceFilter] = useState("all");
  const [collapsedPatients, setCollapsedPatients] = useState<Set<string>>(new Set());

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showAddStageModal, setShowAddStageModal] = useState(false);
  const [showEditStageModal, setShowEditStageModal] = useState(false);
  const [editingStage, setEditingStage] = useState<Stage | null>(null);
  const [saving, setSaving] = useState(false);

  // Create form
  const [createPatient, setCreatePatient] = useState<PatientResult | null>(null);
  const [createDoctorId, setCreateDoctorId] = useState("");
  const [createTypes, setCreateTypes] = useState<string[]>([]);
  const [createFechaInicio, setCreateFechaInicio] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [createDiagnostico, setCreateDiagnostico] = useState("");
  const [createStages, setCreateStages] = useState<StageFormRow[]>([]);

  // Stage form
  const [stageForm, setStageForm] = useState({
    nombre: "",
    numero_etapa: 1,
    fecha_programada: "",
    descripcion: "",
  });

  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // ------- Refresh treatments list -------
  const refreshList = useCallback(async () => {
    try {
      const res = await fetch("/api/tratamientos");
      if (res.ok) {
        const data = await res.json();
        setTreatments(data);
      }
    } catch {
      // keep current
    }
  }, []);

  // ------- Select treatment (load full detail) -------
  async function selectTreatment(t: Treatment) {
    setSelectedTreatment(t);
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/tratamientos/${t.id}`);
      if (res.ok) {
        const detail = await res.json();
        setSelectedTreatment(detail);
      }
    } catch {
      // keep basic version
    } finally {
      setLoadingDetail(false);
    }
  }

  // ------- Filtering -------
  const filtered = treatments.filter((t) => {
    // Doctor role: hide "Cuenta General"
    if (userRole === "doctor" && t.nombre.toLowerCase() === "cuenta general") {
      return false;
    }

    // Search
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      const pName = patientName(t).toLowerCase();
      const tName = t.nombre.toLowerCase();
      if (!pName.includes(term) && !tName.includes(term)) return false;
    }

    // Status filter
    if (statusFilter !== "all" && t.estado !== statusFilter) return false;

    // Balance filter (hidden for doctor)
    if (balanceFilter !== "all" && userRole !== "doctor") {
      const saldo = (t.costo_total || 0) - (t.pagado || 0);
      if (balanceFilter === "con_adeudo" && saldo <= 0) return false;
      if (balanceFilter === "pagado" && saldo > 0) return false;
    }

    return true;
  });

  const grouped = groupByPatient(filtered);

  // ------- Search with debounce -------
  function handleSearchChange(value: string) {
    setSearchTerm(value);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {}, 300);
  }

  useEffect(() => {
    return () => clearTimeout(searchTimer.current);
  }, []);

  // ------- Toggle patient group collapse -------
  function togglePatientGroup(patientId: string) {
    setCollapsedPatients((prev) => {
      const next = new Set(prev);
      if (next.has(patientId)) next.delete(patientId);
      else next.add(patientId);
      return next;
    });
  }

  // ------- Create treatment -------
  function openCreateModal() {
    setCreatePatient(null);
    setCreateDoctorId(doctors[0]?.id || "");
    setCreateTypes([]);
    setCreateFechaInicio(new Date().toISOString().split("T")[0]);
    setCreateDiagnostico("");
    setCreateStages([]);
    setShowCreateModal(true);
  }

  function toggleType(type: string) {
    setCreateTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    );
  }

  function addCreateStage() {
    setCreateStages((prev) => [
      ...prev,
      { numero_etapa: prev.length + 1, nombre: "", descripcion: "" },
    ]);
  }

  function removeCreateStage(idx: number) {
    setCreateStages((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      return next.map((s, i) => ({ ...s, numero_etapa: i + 1 }));
    });
  }

  function updateCreateStage(idx: number, field: keyof StageFormRow, value: string | number) {
    setCreateStages((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, [field]: value } : s))
    );
  }

  async function handleCreate() {
    if (!createPatient) {
      toast.error("Selecciona un paciente");
      return;
    }
    if (!createDoctorId) {
      toast.error("Selecciona un doctor");
      return;
    }
    if (createTypes.length === 0) {
      toast.error("Selecciona al menos un tipo de tratamiento");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/tratamientos/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paciente_id: createPatient.id,
          doctor_id: createDoctorId,
          nombres: createTypes,
          fecha_inicio: createFechaInicio,
          diagnostico: createDiagnostico,
          etapas: createStages.filter((s) => s.nombre.trim()),
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Error al crear tratamiento");
      }

      toast.success("Tratamiento(s) creado(s) exitosamente");
      setShowCreateModal(false);
      refreshList();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al crear");
    } finally {
      setSaving(false);
    }
  }

  // ------- Update treatment status -------
  async function updateTreatmentStatus(newStatus: string) {
    if (!selectedTreatment) return;
    try {
      const res = await fetch(`/api/tratamientos/${selectedTreatment.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: newStatus }),
      });
      if (!res.ok) throw new Error("Error al actualizar estado");
      setSelectedTreatment((prev) => (prev ? { ...prev, estado: newStatus } : prev));
      refreshList();
      toast.success("Estado actualizado");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error");
    }
  }

  // ------- Update treatment field -------
  async function updateTreatmentField(field: string, value: string | number) {
    if (!selectedTreatment) return;
    try {
      const res = await fetch(`/api/tratamientos/${selectedTreatment.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: value }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Error al actualizar");
      }
      setSelectedTreatment((prev) => (prev ? { ...prev, [field]: value } : prev));
      refreshList();
      toast.success("Actualizado");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error");
    }
  }

  // ------- Delete treatment -------
  async function handleDeleteTreatment() {
    if (!selectedTreatment) return;
    if (!confirm("Eliminar este tratamiento? Esta accion no se puede deshacer.")) return;

    try {
      const res = await fetch(`/api/tratamientos/${selectedTreatment.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Error al eliminar");
      toast.success("Tratamiento eliminado");
      setSelectedTreatment(null);
      refreshList();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error");
    }
  }

  // ------- Add Stage -------
  function openAddStageModal() {
    if (!selectedTreatment) return;
    const nextNum = (selectedTreatment.etapas?.length || 0) + 1;
    setStageForm({ nombre: "", numero_etapa: nextNum, fecha_programada: "", descripcion: "" });
    setShowAddStageModal(true);
  }

  async function handleAddStage() {
    if (!selectedTreatment) return;
    if (!stageForm.nombre.trim()) {
      toast.error("Nombre de etapa requerido");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/etapas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tratamiento_id: selectedTreatment.id,
          ...stageForm,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Error al crear etapa");
      }
      toast.success("Etapa agregada");
      setShowAddStageModal(false);
      // Reload detail
      selectTreatment(selectedTreatment);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error");
    } finally {
      setSaving(false);
    }
  }

  // ------- Edit Stage -------
  function openEditStageModal(stage: Stage) {
    setEditingStage(stage);
    setStageForm({
      nombre: stage.nombre,
      numero_etapa: stage.numero_etapa,
      fecha_programada: stage.fecha_programada || "",
      descripcion: stage.descripcion || "",
    });
    setShowEditStageModal(true);
  }

  async function handleEditStage() {
    if (!editingStage) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/etapas/${editingStage.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(stageForm),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Error al actualizar etapa");
      }
      toast.success("Etapa actualizada");
      setShowEditStageModal(false);
      setEditingStage(null);
      if (selectedTreatment) selectTreatment(selectedTreatment);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error");
    } finally {
      setSaving(false);
    }
  }

  // ------- Complete Stage -------
  async function completeStage(stage: Stage) {
    try {
      const res = await fetch(`/api/etapas/${stage.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: "completada" }),
      });
      if (!res.ok) throw new Error("Error");
      toast.success("Etapa completada");
      if (selectedTreatment) selectTreatment(selectedTreatment);
    } catch {
      toast.error("Error al completar etapa");
    }
  }

  // ------- Delete Stage -------
  async function deleteStage(stage: Stage) {
    if (!confirm("Eliminar esta etapa?")) return;
    try {
      const res = await fetch(`/api/etapas/${stage.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Error");
      toast.success("Etapa eliminada");
      if (selectedTreatment) selectTreatment(selectedTreatment);
    } catch {
      toast.error("Error al eliminar etapa");
    }
  }

  // =========================================================================
  // Inline edit state for detail panel fields
  // =========================================================================

  const [editField, setEditField] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");

  function startEditField(field: string, currentValue: string | number) {
    setEditField(field);
    setEditValue(String(currentValue || ""));
  }

  function cancelEditField() {
    setEditField(null);
    setEditValue("");
  }

  async function saveEditField(field: string) {
    const val = field === "costo_total" ? parseFloat(editValue) || 0 : editValue;
    await updateTreatmentField(field, val);
    setEditField(null);
    setEditValue("");
  }

  // =========================================================================
  // JSX
  // =========================================================================

  return (
    <div className="h-full flex flex-col">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Tratamientos</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {filtered.length} tratamiento{filtered.length !== 1 ? "s" : ""}
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Nuevo Tratamiento
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <svg
            className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Buscar por paciente o tratamiento..."
            className="w-full pl-10 pr-10 py-2.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 dark:text-white focus:ring-blue-500 focus:border-blue-500"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Status filter */}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 dark:text-white"
        >
          <option value="all">Todos los estados</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>

        {/* Balance filter (hidden for doctor) */}
        {userRole !== "doctor" && (
          <select
            value={balanceFilter}
            onChange={(e) => setBalanceFilter(e.target.value)}
            className="px-3 py-2.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 dark:text-white"
          >
            <option value="all">Todos los saldos</option>
            <option value="con_adeudo">Con adeudo</option>
            <option value="pagado">Pagado</option>
          </select>
        )}
      </div>

      {/* Main content: list + detail panel */}
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-3 gap-6 min-h-0">
        {/* Treatments list — 2 columns */}
        <div className="xl:col-span-2 flex flex-col min-h-0">
          <div className="flex-1 overflow-auto rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-40 text-gray-500 dark:text-gray-400">
                <svg className="w-12 h-12 mb-2 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                  />
                </svg>
                <p className="text-sm">
                  {searchTerm ? "Sin resultados para la busqueda" : "No hay tratamientos"}
                </p>
              </div>
            ) : (
              <div>
                {/* Table header */}
                <div className="grid grid-cols-12 gap-2 px-4 py-3 bg-gray-50 dark:bg-gray-700/50 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide sticky top-0 z-10">
                  <div className="col-span-3">Paciente</div>
                  <div className="col-span-3">Tratamiento</div>
                  <div className="col-span-2 hidden md:block">Doctor</div>
                  <div className="col-span-1 hidden lg:block">Inicio</div>
                  <div className="col-span-1">Estado</div>
                  {userRole !== "doctor" && <div className="col-span-2 text-right">Saldo</div>}
                </div>

                {/* Grouped rows */}
                {Array.from(grouped.entries()).map(([patientId, patTreatments]) => {
                  const isCollapsed = collapsedPatients.has(patientId);
                  const firstT = patTreatments[0];
                  const pName = patientName(firstT);

                  return (
                    <div key={patientId} className="border-b border-gray-100 dark:border-gray-700 last:border-0">
                      {/* Patient group header */}
                      <div
                        onClick={() => togglePatientGroup(patientId)}
                        className="flex items-center gap-2 px-4 py-2 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/30 select-none"
                      >
                        <svg
                          className={`w-4 h-4 text-gray-400 transition-transform ${isCollapsed ? "" : "rotate-90"}`}
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                        <div className="w-7 h-7 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center text-xs font-semibold text-blue-700 dark:text-blue-300 flex-shrink-0">
                          {pName.charAt(0).toUpperCase()}
                        </div>
                        <span className="font-medium text-sm text-gray-900 dark:text-white">
                          {pName}
                        </span>
                        <span className="text-xs text-gray-400 dark:text-gray-500">
                          ({patTreatments.length})
                        </span>
                      </div>

                      {/* Treatment rows */}
                      {!isCollapsed &&
                        patTreatments.map((t) => {
                          const saldo = (t.costo_total || 0) - (t.pagado || 0);
                          return (
                            <div
                              key={t.id}
                              onClick={() => selectTreatment(t)}
                              className={`grid grid-cols-12 gap-2 px-4 py-2.5 pl-12 cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/50 text-sm ${
                                selectedTreatment?.id === t.id
                                  ? "bg-blue-50 dark:bg-blue-900/20"
                                  : ""
                              }`}
                            >
                              <div className="col-span-3 truncate text-gray-600 dark:text-gray-400">
                                {pName}
                              </div>
                              <div className="col-span-3 font-medium text-gray-900 dark:text-white truncate">
                                {t.nombre}
                              </div>
                              <div className="col-span-2 text-gray-600 dark:text-gray-400 hidden md:block truncate">
                                {doctorName(t)}
                              </div>
                              <div className="col-span-1 text-gray-500 dark:text-gray-400 hidden lg:block text-xs">
                                {formatDate(t.fecha_inicio)}
                              </div>
                              <div className="col-span-1">
                                <span
                                  className={`inline-block px-2 py-0.5 text-[11px] font-medium rounded-full ${statusStyle(t.estado)}`}
                                >
                                  {statusLabel(t.estado)}
                                </span>
                              </div>
                              {userRole !== "doctor" && (
                                <div className="col-span-2 text-right">
                                  <span
                                    className={`text-sm font-medium ${
                                      saldo > 0
                                        ? "text-red-600 dark:text-red-400"
                                        : "text-green-600 dark:text-green-400"
                                    }`}
                                  >
                                    {formatCurrency(saldo)}
                                  </span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Detail panel — right column */}
        <div className="xl:col-span-1">
          {selectedTreatment ? (
            <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 sticky top-0 overflow-y-auto max-h-[calc(100vh-12rem)]">
              {/* Detail header */}
              <div className="p-5 border-b border-gray-200 dark:border-gray-700">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1 min-w-0">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white truncate">
                      {selectedTreatment.nombre}
                    </h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {patientName(selectedTreatment)}
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedTreatment(null)}
                    className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 ml-2"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                {/* Status dropdown */}
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-xs text-gray-500 dark:text-gray-400">Estado:</span>
                  <select
                    value={selectedTreatment.estado}
                    onChange={(e) => updateTreatmentStatus(e.target.value)}
                    className={`text-xs font-medium px-2 py-1 rounded-full border-0 cursor-pointer ${statusStyle(selectedTreatment.estado)}`}
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Doctor & Date */}
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-500 dark:text-gray-400">Doctor</span>
                    <span className="text-gray-900 dark:text-white font-medium">
                      {doctorName(selectedTreatment)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500 dark:text-gray-400">Inicio</span>
                    <span className="text-gray-900 dark:text-white">
                      {formatDate(selectedTreatment.fecha_inicio)}
                    </span>
                  </div>
                </div>

                {/* Progress bar */}
                {selectedTreatment.etapas && selectedTreatment.etapas.length > 0 && (
                  <div className="mt-3">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-gray-500 dark:text-gray-400">Progreso</span>
                      <span className="text-gray-700 dark:text-gray-300 font-medium">
                        {calculateProgress(selectedTreatment.etapas)}%
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                      <div
                        className="bg-blue-600 rounded-full h-2 transition-all"
                        style={{ width: `${calculateProgress(selectedTreatment.etapas)}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {loadingDetail ? (
                <div className="flex items-center justify-center h-32">
                  <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : (
                <div className="p-5 space-y-5">
                  {/* Financial (not for doctor) */}
                  {userRole !== "doctor" && (
                    <div>
                      <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">
                        Financiero
                      </h3>
                      <div className="space-y-1 text-sm">
                        <div className="flex justify-between items-center">
                          <span className="text-gray-500 dark:text-gray-400">Costo total</span>
                          {editField === "costo_total" ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                className="w-24 px-2 py-0.5 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 dark:text-white"
                                autoFocus
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") saveEditField("costo_total");
                                  if (e.key === "Escape") cancelEditField();
                                }}
                              />
                              <button
                                onClick={() => saveEditField("costo_total")}
                                className="text-green-600 hover:text-green-700"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                              </button>
                              <button
                                onClick={cancelEditField}
                                className="text-gray-400 hover:text-gray-600"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                              </button>
                            </div>
                          ) : (
                            <span
                              className="text-gray-900 dark:text-white font-medium cursor-pointer hover:text-blue-600"
                              onClick={() => startEditField("costo_total", selectedTreatment.costo_total)}
                            >
                              {formatCurrency(selectedTreatment.costo_total)}
                            </span>
                          )}
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-500 dark:text-gray-400">Pagado</span>
                          <span className="text-green-600 dark:text-green-400 font-medium">
                            {formatCurrency(selectedTreatment.pagado || 0)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-500 dark:text-gray-400">Saldo</span>
                          <span
                            className={`font-semibold ${
                              (selectedTreatment.saldo_pendiente || 0) > 0
                                ? "text-red-600 dark:text-red-400"
                                : "text-green-600 dark:text-green-400"
                            }`}
                          >
                            {formatCurrency(selectedTreatment.saldo_pendiente || 0)}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Clinical Summary */}
                  <div>
                    <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">
                      Resumen clinico
                    </h3>
                    <div className="space-y-2 text-sm">
                      {/* Diagnostico */}
                      <div>
                        <span className="text-gray-500 dark:text-gray-400 text-xs">Diagnostico</span>
                        {editField === "diagnostico" ? (
                          <div className="mt-1">
                            <textarea
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              rows={2}
                              className="w-full px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 dark:text-white"
                              autoFocus
                            />
                            <div className="flex gap-1 mt-1">
                              <button
                                onClick={() => saveEditField("diagnostico")}
                                className="text-xs text-green-600 hover:text-green-700"
                              >
                                Guardar
                              </button>
                              <button
                                onClick={cancelEditField}
                                className="text-xs text-gray-400 hover:text-gray-600"
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p
                            className="text-gray-700 dark:text-gray-300 cursor-pointer hover:text-blue-600 dark:hover:text-blue-400"
                            onClick={() => startEditField("diagnostico", selectedTreatment.diagnostico || "")}
                          >
                            {selectedTreatment.diagnostico || "- Sin diagnostico -"}
                          </p>
                        )}
                      </div>

                      {/* Plan tratamiento */}
                      <div>
                        <span className="text-gray-500 dark:text-gray-400 text-xs">Plan de tratamiento</span>
                        {editField === "plan_tratamiento" ? (
                          <div className="mt-1">
                            <textarea
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              rows={2}
                              className="w-full px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 dark:text-white"
                              autoFocus
                            />
                            <div className="flex gap-1 mt-1">
                              <button
                                onClick={() => saveEditField("plan_tratamiento")}
                                className="text-xs text-green-600 hover:text-green-700"
                              >
                                Guardar
                              </button>
                              <button
                                onClick={cancelEditField}
                                className="text-xs text-gray-400 hover:text-gray-600"
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p
                            className="text-gray-700 dark:text-gray-300 cursor-pointer hover:text-blue-600 dark:hover:text-blue-400"
                            onClick={() => startEditField("plan_tratamiento", selectedTreatment.plan_tratamiento || "")}
                          >
                            {selectedTreatment.plan_tratamiento || "- Sin plan -"}
                          </p>
                        )}
                      </div>

                      {/* Familiar responsable */}
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400 text-xs">Familiar responsable</span>
                        {editField === "familiar_responsable" ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              className="w-32 px-2 py-0.5 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 dark:text-white"
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === "Enter") saveEditField("familiar_responsable");
                                if (e.key === "Escape") cancelEditField();
                              }}
                            />
                            <button onClick={() => saveEditField("familiar_responsable")} className="text-green-600">
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                            </button>
                          </div>
                        ) : (
                          <span
                            className="text-gray-700 dark:text-gray-300 cursor-pointer hover:text-blue-600"
                            onClick={() => startEditField("familiar_responsable", selectedTreatment.familiar_responsable || "")}
                          >
                            {selectedTreatment.familiar_responsable || "-"}
                          </span>
                        )}
                      </div>

                      {/* Institucion */}
                      <div className="flex justify-between">
                        <span className="text-gray-500 dark:text-gray-400 text-xs">Institucion</span>
                        {editField === "institucion" ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              className="w-32 px-2 py-0.5 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 dark:text-white"
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === "Enter") saveEditField("institucion");
                                if (e.key === "Escape") cancelEditField();
                              }}
                            />
                            <button onClick={() => saveEditField("institucion")} className="text-green-600">
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                            </button>
                          </div>
                        ) : (
                          <span
                            className="text-gray-700 dark:text-gray-300 cursor-pointer hover:text-blue-600"
                            onClick={() => startEditField("institucion", selectedTreatment.institucion || "")}
                          >
                            {selectedTreatment.institucion || "-"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Stages */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                        Etapas ({selectedTreatment.etapas?.length || 0})
                      </h3>
                      <button
                        onClick={openAddStageModal}
                        className="text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400 font-medium"
                      >
                        + Agregar
                      </button>
                    </div>

                    {selectedTreatment.etapas && selectedTreatment.etapas.length > 0 ? (
                      <div className="space-y-2">
                        {selectedTreatment.etapas.map((stage) => (
                          <div
                            key={stage.id}
                            className="p-3 rounded-lg border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/30"
                          >
                            <div className="flex items-start justify-between">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-mono text-gray-400">
                                    #{stage.numero_etapa}
                                  </span>
                                  <span className="text-sm font-medium text-gray-900 dark:text-white truncate">
                                    {stage.nombre}
                                  </span>
                                  <span
                                    className={`inline-block px-1.5 py-0.5 text-[10px] font-medium rounded-full ${statusStyle(stage.estado)}`}
                                  >
                                    {statusLabel(stage.estado)}
                                  </span>
                                </div>
                                {stage.descripcion && (
                                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">
                                    {stage.descripcion}
                                  </p>
                                )}
                                <div className="flex gap-3 mt-1 text-[11px] text-gray-400">
                                  {stage.fecha_programada && (
                                    <span>Prog: {formatDate(stage.fecha_programada)}</span>
                                  )}
                                  {stage.fecha_real && (
                                    <span>Real: {formatDate(stage.fecha_real)}</span>
                                  )}
                                </div>
                              </div>

                              {/* Stage actions */}
                              <div className="flex items-center gap-1 ml-2 flex-shrink-0">
                                {stage.estado !== "completada" && (
                                  <button
                                    onClick={() => completeStage(stage)}
                                    title="Completar"
                                    className="p-1 text-green-500 hover:text-green-700 dark:hover:text-green-400"
                                  >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                  </button>
                                )}
                                <button
                                  onClick={() => openEditStageModal(stage)}
                                  title="Editar"
                                  className="p-1 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth={2}
                                      d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                                    />
                                  </svg>
                                </button>
                                <button
                                  onClick={() => deleteStage(stage)}
                                  title="Eliminar"
                                  className="p-1 text-gray-400 hover:text-red-600 dark:hover:text-red-400"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth={2}
                                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                    />
                                  </svg>
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-gray-400 dark:text-gray-500 italic">
                        Sin etapas registradas
                      </p>
                    )}
                  </div>

                  {/* Evolutions */}
                  <div>
                    <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">
                      Evoluciones ({selectedTreatment.evoluciones?.length || 0})
                    </h3>

                    {selectedTreatment.evoluciones && selectedTreatment.evoluciones.length > 0 ? (
                      <div className="space-y-2">
                        {selectedTreatment.evoluciones.map((evo) => (
                          <div
                            key={evo.id}
                            className="p-2.5 rounded-lg border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/30 text-xs"
                          >
                            <div className="flex justify-between mb-1">
                              <span className="text-gray-500 dark:text-gray-400">
                                {formatDate(evo.fecha)}
                              </span>
                              <span className="text-gray-700 dark:text-gray-300 font-medium">
                                {evo.doctor
                                  ? `${evo.doctor.nombre} ${evo.doctor.apellidos}`
                                  : "-"}
                              </span>
                            </div>
                            {evo.procedimiento && (
                              <p className="text-gray-800 dark:text-gray-200 font-medium">
                                {evo.procedimiento}
                              </p>
                            )}
                            {evo.notas && (
                              <p className="text-gray-600 dark:text-gray-400 mt-0.5">
                                {evo.notas}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-gray-400 dark:text-gray-500 italic">
                        Sin evoluciones
                      </p>
                    )}
                  </div>

                  {/* Action toolbar */}
                  <div className="flex flex-col gap-2 pt-3 border-t border-gray-200 dark:border-gray-700">
                    <button
                      onClick={handleDeleteTreatment}
                      className="w-full px-4 py-2 text-sm font-medium text-red-600 dark:text-red-400 border border-red-300 dark:border-red-700 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                    >
                      Eliminar tratamiento
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-6 flex flex-col items-center justify-center text-gray-400 dark:text-gray-500 h-60">
              <svg className="w-12 h-12 mb-3 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                />
              </svg>
              <p className="text-sm">Selecciona un tratamiento para ver los detalles</p>
            </div>
          )}
        </div>
      </div>

      {/* ==================== Create Treatment Modal ==================== */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => !saving && setShowCreateModal(false)}
          />
          <div className="relative w-full max-w-2xl max-h-[90vh] mx-4 bg-white dark:bg-gray-800 rounded-xl shadow-2xl flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                Nuevo Tratamiento
              </h2>
              <button
                onClick={() => !saving && setShowCreateModal(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Body */}
            <div className="px-6 py-4 overflow-y-auto flex-1 space-y-5">
              {/* Patient Search */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Paciente <span className="text-red-500">*</span>
                </label>
                {createPatient ? (
                  <div className="flex items-center gap-2">
                    <div className="flex-1 px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-50 dark:bg-gray-700 dark:text-white">
                      {createPatient.nombre} {createPatient.apellidos}
                      {createPatient.expediente && (
                        <span className="ml-2 text-xs text-gray-500">
                          Exp: {createPatient.expediente}
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => setCreatePatient(null)}
                      className="px-2 py-1 text-xs text-gray-500 hover:text-gray-700 border border-gray-300 dark:border-gray-600 rounded"
                    >
                      Cambiar
                    </button>
                  </div>
                ) : (
                  <PatientSearchInput
                    onSelect={(p) => setCreatePatient(p)}
                    placeholder="Buscar paciente por nombre..."
                  />
                )}
              </div>

              {/* Treatment Types (multi-select checkboxes) */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Tipo de tratamiento <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {TREATMENT_TYPES.map((type) => (
                    <label
                      key={type}
                      className={`flex items-center gap-2 px-3 py-2 text-sm rounded-lg border cursor-pointer transition-colors ${
                        createTypes.includes(type)
                          ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400"
                          : "border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={createTypes.includes(type)}
                        onChange={() => toggleType(type)}
                        className="sr-only"
                      />
                      <div
                        className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${
                          createTypes.includes(type)
                            ? "bg-blue-600 border-blue-600"
                            : "border-gray-300 dark:border-gray-500"
                        }`}
                      >
                        {createTypes.includes(type) && (
                          <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </div>
                      <span className="truncate">{type}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Doctor select */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Doctor <span className="text-red-500">*</span>
                </label>
                <select
                  value={createDoctorId}
                  onChange={(e) => setCreateDoctorId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 dark:text-white"
                >
                  <option value="">Seleccionar doctor...</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nombre} {d.apellidos}
                    </option>
                  ))}
                </select>
              </div>

              {/* Fecha inicio */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Fecha de inicio
                </label>
                <input
                  type="date"
                  value={createFechaInicio}
                  onChange={(e) => setCreateFechaInicio(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 dark:text-white"
                />
              </div>

              {/* Diagnostico */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Diagnostico
                </label>
                <textarea
                  value={createDiagnostico}
                  onChange={(e) => setCreateDiagnostico(e.target.value)}
                  rows={2}
                  placeholder="Diagnostico inicial..."
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 dark:text-white"
                />
              </div>

              {/* Inline stages builder */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Etapas
                  </label>
                  <button
                    onClick={addCreateStage}
                    className="text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400 font-medium"
                  >
                    + Agregar etapa
                  </button>
                </div>

                {createStages.length > 0 ? (
                  <div className="space-y-2">
                    {createStages.map((stage, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2 p-3 border border-gray-200 dark:border-gray-600 rounded-lg bg-gray-50 dark:bg-gray-700/30"
                      >
                        <span className="text-xs font-mono text-gray-400 mt-2 flex-shrink-0 w-6">
                          #{stage.numero_etapa}
                        </span>
                        <div className="flex-1 space-y-2">
                          <input
                            type="text"
                            value={stage.nombre}
                            onChange={(e) => updateCreateStage(idx, "nombre", e.target.value)}
                            placeholder="Nombre de la etapa"
                            className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 dark:text-white"
                          />
                          <input
                            type="text"
                            value={stage.descripcion}
                            onChange={(e) => updateCreateStage(idx, "descripcion", e.target.value)}
                            placeholder="Descripcion (opcional)"
                            className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 dark:text-white"
                          />
                        </div>
                        <button
                          onClick={() => removeCreateStage(idx)}
                          className="text-gray-400 hover:text-red-500 mt-2 flex-shrink-0"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400 dark:text-gray-500 italic">
                    Sin etapas. Puedes agregarlas ahora o despues.
                  </p>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 dark:border-gray-700">
              <button
                onClick={() => setShowCreateModal(false)}
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={handleCreate}
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50 inline-flex items-center gap-2"
              >
                {saving && (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
                Crear tratamiento{createTypes.length > 1 ? "s" : ""}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== Add Stage Modal ==================== */}
      {showAddStageModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => !saving && setShowAddStageModal(false)}
          />
          <div className="relative w-full max-w-md mx-4 bg-white dark:bg-gray-800 rounded-xl shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                Agregar Etapa
              </h2>
              <button
                onClick={() => !saving && setShowAddStageModal(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Body */}
            <div className="px-6 py-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Nombre <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={stageForm.nombre}
                  onChange={(e) => setStageForm((f) => ({ ...f, nombre: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Numero de etapa <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  min={1}
                  value={stageForm.numero_etapa}
                  onChange={(e) =>
                    setStageForm((f) => ({
                      ...f,
                      numero_etapa: parseInt(e.target.value) || 1,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Fecha programada
                </label>
                <input
                  type="date"
                  value={stageForm.fecha_programada}
                  onChange={(e) => setStageForm((f) => ({ ...f, fecha_programada: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Descripcion
                </label>
                <textarea
                  value={stageForm.descripcion}
                  onChange={(e) => setStageForm((f) => ({ ...f, descripcion: e.target.value }))}
                  rows={2}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 dark:text-white"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 dark:border-gray-700">
              <button
                onClick={() => setShowAddStageModal(false)}
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={handleAddStage}
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50 inline-flex items-center gap-2"
              >
                {saving && (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
                Agregar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== Edit Stage Modal ==================== */}
      {showEditStageModal && editingStage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => !saving && setShowEditStageModal(false)}
          />
          <div className="relative w-full max-w-md mx-4 bg-white dark:bg-gray-800 rounded-xl shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                Editar Etapa
              </h2>
              <button
                onClick={() => !saving && setShowEditStageModal(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Body */}
            <div className="px-6 py-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Nombre <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={stageForm.nombre}
                  onChange={(e) => setStageForm((f) => ({ ...f, nombre: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Numero de etapa
                </label>
                <input
                  type="number"
                  min={1}
                  value={stageForm.numero_etapa}
                  onChange={(e) =>
                    setStageForm((f) => ({
                      ...f,
                      numero_etapa: parseInt(e.target.value) || 1,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Fecha programada
                </label>
                <input
                  type="date"
                  value={stageForm.fecha_programada}
                  onChange={(e) => setStageForm((f) => ({ ...f, fecha_programada: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Descripcion
                </label>
                <textarea
                  value={stageForm.descripcion}
                  onChange={(e) => setStageForm((f) => ({ ...f, descripcion: e.target.value }))}
                  rows={2}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 dark:text-white"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 dark:border-gray-700">
              <button
                onClick={() => setShowEditStageModal(false)}
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={handleEditStage}
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50 inline-flex items-center gap-2"
              >
                {saving && (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
                Guardar cambios
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
