"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { toast } from "@/lib/toast";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Patient {
  id: string;
  nombre: string;
  apellidos: string;
  expediente?: string;
  telefono_principal?: string;
  telefono_secundario?: string;
  email?: string;
  fecha_nacimiento?: string;
  sexo?: string;
  genero?: string;
  edo_civil?: string;
  calle?: string;
  numero_ext?: string;
  numero_int?: string;
  colonia?: string;
  ciudad?: string;
  codigo_postal?: string;
  datos_desactualizados?: boolean;
  primera_cita?: boolean;
  created_at?: string;
}

interface Props {
  initialPatients: Patient[];
  initialCount: number;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDate(dateStr?: string): string {
  if (!dateStr) return "-";
  try {
    return new Date(dateStr).toLocaleDateString("es-MX", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

function calculateAge(dateStr?: string): number | null {
  if (!dateStr) return null;
  const birth = new Date(dateStr);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

function capitalizeFirst(str?: string): string {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function formatEstadoCivil(val?: string): string {
  if (!val) return "-";
  const map: Record<string, string> = {
    soltero: "Soltero/a",
    casado: "Casado/a",
    divorciado: "Divorciado/a",
    viudo: "Viudo/a",
    union_libre: "Union libre",
    separado: "Separado/a",
  };
  return map[val.toLowerCase()] || capitalizeFirst(val);
}

function formatDireccion(p: Patient): string {
  const parts: string[] = [];
  if (p.calle) {
    let line = p.calle;
    if (p.numero_ext) line += ` #${p.numero_ext}`;
    if (p.numero_int) line += ` Int. ${p.numero_int}`;
    parts.push(line);
  }
  if (p.colonia) parts.push(p.colonia);
  if (p.ciudad) parts.push(p.ciudad);
  if (p.codigo_postal) parts.push(`C.P. ${p.codigo_postal}`);
  return parts.length > 0 ? parts.join(", ") : "-";
}

function getInitials(nombre: string, apellidos: string): string {
  return `${nombre?.charAt(0) || ""}${apellidos?.charAt(0) || ""}`.toUpperCase();
}

// Empty form state
const EMPTY_FORM: Omit<Patient, "id" | "created_at" | "datos_desactualizados" | "primera_cita"> = {
  nombre: "",
  apellidos: "",
  expediente: "",
  telefono_principal: "",
  telefono_secundario: "",
  email: "",
  fecha_nacimiento: "",
  sexo: "",
  genero: "",
  edo_civil: "",
  calle: "",
  numero_ext: "",
  numero_int: "",
  colonia: "",
  ciudad: "",
  codigo_postal: "",
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function PacientesClient({ initialPatients, initialCount }: Props) {
  // State
  const [patients, setPatients] = useState<Patient[]>(initialPatients);
  const [totalCount, setTotalCount] = useState(initialCount);
  const [currentPage, setCurrentPage] = useState(1);
  const [limit] = useState(20);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // ------- Data fetching -------

  const fetchPatients = useCallback(
    async (page: number, search?: string) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(limit),
        });
        if (search) params.set("search", search);

        const res = await fetch(`/api/pacientes?${params}`);
        if (!res.ok) throw new Error("Error al cargar pacientes");

        const json = await res.json();
        setPatients(json.data || []);
        setTotalCount(json.total ?? 0);
        setCurrentPage(page);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Error de red");
      } finally {
        setLoading(false);
      }
    },
    [limit]
  );

  // ------- Search with debounce -------

  function handleSearchChange(value: string) {
    setSearchTerm(value);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      fetchPatients(1, value || undefined);
    }, 500);
  }

  function clearSearch() {
    setSearchTerm("");
    fetchPatients(1);
  }

  useEffect(() => {
    return () => clearTimeout(searchTimer.current);
  }, []);

  // ------- Pagination -------

  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  const rangeStart = totalCount === 0 ? 0 : (currentPage - 1) * limit + 1;
  const rangeEnd = Math.min(currentPage * limit, totalCount);

  function goPage(page: number) {
    if (page < 1 || page > totalPages) return;
    fetchPatients(page, searchTerm || undefined);
  }

  // ------- Select patient (load full detail) -------

  async function selectPatient(p: Patient) {
    setSelectedPatient(p);
    try {
      const res = await fetch(`/api/pacientes?detail_id=${p.id}`);
      if (res.ok) {
        const json = await res.json();
        if (json.data?.[0]) setSelectedPatient(json.data[0]);
      }
    } catch {
      // keep the basic version
    }
  }

  // ------- Add patient -------

  function openAddModal() {
    setForm({ ...EMPTY_FORM });
    setShowAddModal(true);
  }

  async function handleAdd() {
    if (!form.nombre?.trim() || !form.apellidos?.trim()) {
      toast.error("Nombre y apellidos son requeridos");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/pacientes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Error al crear paciente");
      }
      toast.success("Paciente registrado");
      setShowAddModal(false);
      fetchPatients(1, searchTerm || undefined);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al guardar");
    } finally {
      setSaving(false);
    }
  }

  // ------- Edit patient -------

  function openEditModal() {
    if (!selectedPatient) return;
    setForm({
      nombre: selectedPatient.nombre || "",
      apellidos: selectedPatient.apellidos || "",
      expediente: selectedPatient.expediente || "",
      telefono_principal: selectedPatient.telefono_principal || "",
      telefono_secundario: selectedPatient.telefono_secundario || "",
      email: selectedPatient.email || "",
      fecha_nacimiento: selectedPatient.fecha_nacimiento || "",
      sexo: selectedPatient.sexo || "",
      genero: selectedPatient.genero || "",
      edo_civil: selectedPatient.edo_civil || "",
      calle: selectedPatient.calle || "",
      numero_ext: selectedPatient.numero_ext || "",
      numero_int: selectedPatient.numero_int || "",
      colonia: selectedPatient.colonia || "",
      ciudad: selectedPatient.ciudad || "",
      codigo_postal: selectedPatient.codigo_postal || "",
    });
    setShowEditModal(true);
  }

  async function handleEdit() {
    if (!selectedPatient) return;
    if (!form.nombre?.trim() || !form.apellidos?.trim()) {
      toast.error("Nombre y apellidos son requeridos");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/pacientes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: selectedPatient.id, ...form }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Error al actualizar");
      }
      toast.success("Paciente actualizado");
      setShowEditModal(false);
      // Refresh detail
      const updated = { ...selectedPatient, ...form };
      setSelectedPatient(updated);
      fetchPatients(currentPage, searchTerm || undefined);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al guardar");
    } finally {
      setSaving(false);
    }
  }

  // ------- Form field updater -------

  function updateForm(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  // ------- Render helpers -------

  function renderFormField(
    label: string,
    field: string,
    opts?: {
      type?: string;
      required?: boolean;
      selectOptions?: { value: string; label: string }[];
      disabled?: boolean;
      placeholder?: string;
    }
  ) {
    const val = (form as Record<string, string>)[field] || "";
    return (
      <div key={field}>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          {label}
          {opts?.required && <span className="text-red-500 ml-0.5">*</span>}
        </label>
        {opts?.selectOptions ? (
          <select
            value={val}
            onChange={(e) => updateForm(field, e.target.value)}
            disabled={opts?.disabled}
            className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 dark:text-white focus:ring-blue-500 focus:border-blue-500 disabled:opacity-50"
          >
            <option value="">Seleccionar...</option>
            {opts.selectOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        ) : (
          <input
            type={opts?.type || "text"}
            value={val}
            onChange={(e) => updateForm(field, e.target.value)}
            disabled={opts?.disabled}
            placeholder={opts?.placeholder}
            className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 dark:text-white focus:ring-blue-500 focus:border-blue-500 disabled:opacity-50"
          />
        )}
      </div>
    );
  }

  // ------- Modal form content (shared between add/edit) -------

  function renderPatientForm() {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {renderFormField("Nombre", "nombre", { required: true })}
        {renderFormField("Apellidos", "apellidos", { required: true })}
        {renderFormField("Expediente", "expediente", {
          placeholder: "Auto-generado si se deja vacio",
        })}
        {renderFormField("Fecha de nacimiento", "fecha_nacimiento", { type: "date" })}
        {renderFormField("Sexo", "sexo", {
          selectOptions: [
            { value: "masculino", label: "Masculino" },
            { value: "femenino", label: "Femenino" },
          ],
        })}
        {renderFormField("Genero", "genero")}
        {renderFormField("Estado civil", "edo_civil", {
          selectOptions: [
            { value: "soltero", label: "Soltero/a" },
            { value: "casado", label: "Casado/a" },
            { value: "divorciado", label: "Divorciado/a" },
            { value: "viudo", label: "Viudo/a" },
            { value: "union_libre", label: "Union libre" },
            { value: "separado", label: "Separado/a" },
          ],
        })}
        {renderFormField("Telefono principal", "telefono_principal", { type: "tel" })}
        {renderFormField("Telefono secundario", "telefono_secundario", { type: "tel" })}
        {renderFormField("Email", "email", { type: "email" })}

        <div className="sm:col-span-2">
          <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2 mt-2">
            Direccion
          </p>
        </div>
        {renderFormField("Calle", "calle")}
        {renderFormField("Numero exterior", "numero_ext")}
        {renderFormField("Numero interior", "numero_int")}
        {renderFormField("Colonia", "colonia")}
        {renderFormField("Ciudad", "ciudad")}
        {renderFormField("Codigo postal", "codigo_postal")}
      </div>
    );
  }

  // =========================================================================
  // JSX
  // =========================================================================

  return (
    <div className="h-full flex flex-col">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Pacientes
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {totalCount} pacientes registrados
          </p>
        </div>
        <button
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Nuevo paciente
        </button>
      </div>

      {/* Search */}
      <div className="mb-4">
        <div className="relative max-w-md">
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
            placeholder="Buscar por nombre, expediente o telefono..."
            className="w-full pl-10 pr-10 py-2.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 dark:text-white focus:ring-blue-500 focus:border-blue-500"
          />
          {searchTerm && (
            <button
              onClick={clearSearch}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Main content: table + detail panel */}
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-3 gap-6 min-h-0">
        {/* Patients list — 2 columns on xl */}
        <div className="xl:col-span-2 flex flex-col min-h-0">
          <div className="flex-1 overflow-auto rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
            {loading ? (
              <div className="flex items-center justify-center h-40">
                <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : patients.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-40 text-gray-500 dark:text-gray-400">
                <svg className="w-12 h-12 mb-2 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
                <p className="text-sm">
                  {searchTerm ? "Sin resultados para la busqueda" : "No hay pacientes registrados"}
                </p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-700/50 sticky top-0">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400">
                      Expediente
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400">
                      Nombre
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400 hidden md:table-cell">
                      Telefono
                    </th>
                    <th className="px-4 py-3 text-left font-medium text-gray-500 dark:text-gray-400 hidden lg:table-cell">
                      Email
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {patients.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => selectPatient(p)}
                      className={`cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/50 ${
                        selectedPatient?.id === p.id
                          ? "bg-blue-50 dark:bg-blue-900/20"
                          : ""
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-gray-600 dark:text-gray-300">
                            {p.expediente || "-"}
                          </span>
                          {p.primera_cita && (
                            <span className="inline-block px-1.5 py-0.5 text-[10px] font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 rounded">
                              Nuevo
                            </span>
                          )}
                          {p.datos_desactualizados && (
                            <span className="inline-block px-1.5 py-0.5 text-[10px] font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 rounded">
                              Actualizar
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center text-xs font-semibold text-blue-700 dark:text-blue-300 flex-shrink-0">
                            {getInitials(p.nombre, p.apellidos)}
                          </div>
                          <span className="font-medium text-gray-900 dark:text-white truncate">
                            {p.nombre} {p.apellidos}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-300 hidden md:table-cell">
                        {p.telefono_principal || "-"}
                      </td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-300 hidden lg:table-cell truncate max-w-[200px]">
                        {p.email || "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between mt-4 text-sm">
            <span className="text-gray-500 dark:text-gray-400">
              {totalCount > 0
                ? `Mostrando ${rangeStart} a ${rangeEnd} de ${totalCount} resultados`
                : "Sin resultados"}
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => goPage(currentPage - 1)}
                disabled={currentPage <= 1}
                className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Anterior
              </button>
              <span className="flex items-center px-3 text-gray-600 dark:text-gray-400">
                {currentPage} / {totalPages}
              </span>
              <button
                onClick={() => goPage(currentPage + 1)}
                disabled={currentPage >= totalPages}
                className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Siguiente
              </button>
            </div>
          </div>
        </div>

        {/* Detail panel — right column on xl */}
        <div className="xl:col-span-1">
          {selectedPatient ? (
            <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-6 sticky top-0 overflow-y-auto max-h-[calc(100vh-12rem)]">
              {/* Close button */}
              <button
                onClick={() => setSelectedPatient(null)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>

              {/* Avatar + name */}
              <div className="flex items-center gap-4 mb-6">
                <div className="w-14 h-14 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center text-lg font-bold text-blue-700 dark:text-blue-300">
                  {getInitials(selectedPatient.nombre, selectedPatient.apellidos)}
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                    {selectedPatient.nombre} {selectedPatient.apellidos}
                  </h2>
                  {selectedPatient.expediente && (
                    <span className="text-xs text-gray-500 dark:text-gray-400 font-mono">
                      Exp: {selectedPatient.expediente}
                    </span>
                  )}
                </div>
              </div>

              {/* Personal info */}
              <div className="mb-5">
                <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">
                  Informacion personal
                </h3>
                <div className="space-y-2 text-sm">
                  <DetailRow
                    label="Fecha de nacimiento"
                    value={formatDate(selectedPatient.fecha_nacimiento)}
                  />
                  <DetailRow
                    label="Edad"
                    value={
                      calculateAge(selectedPatient.fecha_nacimiento) !== null
                        ? `${calculateAge(selectedPatient.fecha_nacimiento)} anios`
                        : "-"
                    }
                  />
                  <DetailRow
                    label="Sexo"
                    value={capitalizeFirst(selectedPatient.sexo) || "-"}
                  />
                  {selectedPatient.genero && (
                    <DetailRow
                      label="Genero"
                      value={capitalizeFirst(selectedPatient.genero)}
                    />
                  )}
                  <DetailRow
                    label="Estado civil"
                    value={formatEstadoCivil(selectedPatient.edo_civil)}
                  />
                </div>
              </div>

              {/* Contact */}
              <div className="mb-5">
                <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">
                  Contacto
                </h3>
                <div className="space-y-2 text-sm">
                  <DetailRow
                    label="Telefono principal"
                    value={selectedPatient.telefono_principal || "-"}
                  />
                  <DetailRow
                    label="Telefono secundario"
                    value={selectedPatient.telefono_secundario || "-"}
                  />
                  <DetailRow
                    label="Email"
                    value={selectedPatient.email || "-"}
                  />
                </div>
              </div>

              {/* Address */}
              <div className="mb-6">
                <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">
                  Direccion
                </h3>
                <p className="text-sm text-gray-700 dark:text-gray-300">
                  {formatDireccion(selectedPatient)}
                </p>
              </div>

              {/* Actions */}
              <div className="flex flex-col gap-2">
                <button
                  onClick={openEditModal}
                  className="w-full px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
                >
                  Editar
                </button>
                <button
                  disabled
                  className="w-full px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Ver Citas
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-6 flex flex-col items-center justify-center text-gray-400 dark:text-gray-500 h-60">
              <svg className="w-12 h-12 mb-3 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                />
              </svg>
              <p className="text-sm">Selecciona un paciente para ver su informacion</p>
            </div>
          )}
        </div>
      </div>

      {/* ==================== Add Patient Modal ==================== */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => !saving && setShowAddModal(false)}
          />
          <div className="relative w-full max-w-2xl max-h-[90vh] mx-4 bg-white dark:bg-gray-800 rounded-xl shadow-2xl flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                Nuevo paciente
              </h2>
              <button
                onClick={() => !saving && setShowAddModal(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            {/* Body */}
            <div className="px-6 py-4 overflow-y-auto flex-1">
              {renderPatientForm()}
            </div>
            {/* Footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 dark:border-gray-700">
              <button
                onClick={() => setShowAddModal(false)}
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={handleAdd}
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50 inline-flex items-center gap-2"
              >
                {saving && (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== Edit Patient Modal ==================== */}
      {showEditModal && selectedPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => !saving && setShowEditModal(false)}
          />
          <div className="relative w-full max-w-2xl max-h-[90vh] mx-4 bg-white dark:bg-gray-800 rounded-xl shadow-2xl flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                Editar paciente
              </h2>
              <button
                onClick={() => !saving && setShowEditModal(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            {/* Body */}
            <div className="px-6 py-4 overflow-y-auto flex-1">
              {renderPatientForm()}
            </div>
            {/* Footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 dark:border-gray-700">
              <button
                onClick={() => setShowEditModal(false)}
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={handleEdit}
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

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-gray-500 dark:text-gray-400">{label}</span>
      <span className="text-gray-900 dark:text-white font-medium text-right max-w-[60%] truncate">
        {value}
      </span>
    </div>
  );
}
