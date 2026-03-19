"use client";

import { useState, useCallback } from "react";
import { toast } from "@/lib/toast";
import { PatientSearchInput } from "@/components/ui/PatientSearchInput";
import type { PatientResult } from "@/lib/patient-search";
import type { Role } from "@/config/permissions";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Treatment {
  id: string;
  nombre: string;
}

interface Etapa {
  id: string;
  nombre: string;
}

interface Doctor {
  id: string;
  nombre: string;
  apellidos: string;
}

interface Evolucion {
  id: string;
  paciente_id: string;
  tratamiento_id: string;
  etapa_id: string | null;
  doctor_id: string;
  fecha: string;
  hora: string;
  procedimiento_realizado: string;
  observaciones: string | null;
  firma: string | null;
  tratamiento: { id: string; nombre: string } | null;
  doctor: { id: string; nombre: string; apellidos: string } | null;
  etapa: { id: string; nombre: string } | null;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

// ---------------------------------------------------------------------------
// NIP Pad Component
// ---------------------------------------------------------------------------

function NipPad({
  onVerify,
  loading,
}: {
  onVerify: (nip: string) => void;
  loading: boolean;
}) {
  const [digits, setDigits] = useState<string>("");
  const [error, setError] = useState("");

  const handleDigit = (d: string) => {
    if (digits.length >= 4) return;
    const next = digits + d;
    setDigits(next);
    setError("");
    if (next.length === 4) {
      onVerify(next);
    }
  };

  const handleBackspace = () => {
    setDigits((prev) => prev.slice(0, -1));
    setError("");
  };

  const handleClear = () => {
    setDigits("");
    setError("");
  };

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Display */}
      <div className="flex gap-3 mb-2">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={`w-12 h-14 flex items-center justify-center text-2xl font-bold border-2 rounded-lg ${
              digits.length > i
                ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-600"
                : "border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-gray-400"
            }`}
          >
            {digits.length > i ? "\u2022" : ""}
          </div>
        ))}
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}
      {loading && (
        <p className="text-sm text-blue-500">Verificando...</p>
      )}

      {/* Keypad */}
      <div className="grid grid-cols-3 gap-2 w-56">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button
            key={d}
            onClick={() => handleDigit(d)}
            disabled={loading || digits.length >= 4}
            className="h-14 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-xl font-bold text-gray-800 dark:text-gray-200 disabled:opacity-50 transition-colors"
          >
            {d}
          </button>
        ))}
        <button
          onClick={handleClear}
          disabled={loading}
          className="h-14 rounded-lg bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/40 text-sm font-medium text-red-600 disabled:opacity-50 transition-colors"
        >
          Borrar
        </button>
        <button
          onClick={() => handleDigit("0")}
          disabled={loading || digits.length >= 4}
          className="h-14 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-xl font-bold text-gray-800 dark:text-gray-200 disabled:opacity-50 transition-colors"
        >
          0
        </button>
        <button
          onClick={handleBackspace}
          disabled={loading || digits.length === 0}
          className="h-14 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-lg text-gray-800 dark:text-gray-200 disabled:opacity-50 transition-colors"
        >
          <svg
            className="w-6 h-6 mx-auto"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2M3 12l6.414-6.414A2 2 0 0110.828 5H21a1 1 0 011 1v12a1 1 0 01-1 1H10.828a2 2 0 01-1.414-.586L3 12z"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface Props {
  userRole: Role;
  userId: string;
}

export function EvolucionClient({ userRole, userId }: Props) {
  // Patient state
  const [selectedPatient, setSelectedPatient] = useState<PatientResult | null>(null);

  // Evoluciones list
  const [evoluciones, setEvoluciones] = useState<Evolucion[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 50,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(false);

  // Patient treatments + etapas + doctors
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [etapas, setEtapas] = useState<Etapa[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);

  // Add modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState({
    tratamiento_id: "",
    etapa_id: "",
    doctor_id: "",
    fecha: new Date().toISOString().split("T")[0],
    hora: new Date().toTimeString().slice(0, 5),
    procedimiento_realizado: "",
    observaciones: "",
  });
  const [addStep, setAddStep] = useState<"form" | "nip">("form");
  const [nipLoading, setNipLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // View modal
  const [showViewModal, setShowViewModal] = useState(false);
  const [viewEvolucion, setViewEvolucion] = useState<Evolucion | null>(null);

  // Edit modal
  const [showEditModal, setShowEditModal] = useState(false);
  const [editEvolucion, setEditEvolucion] = useState<Evolucion | null>(null);
  const [editForm, setEditForm] = useState({
    procedimiento_realizado: "",
    observaciones: "",
    etapa_id: "",
  });
  const [editStep, setEditStep] = useState<"form" | "nip">("form");
  const [editNipLoading, setEditNipLoading] = useState(false);
  const [editSubmitting, setEditSubmitting] = useState(false);

  // ------- Data fetching -------

  const fetchEvoluciones = useCallback(
    async (patientId: string, page = 1) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          paciente_id: patientId,
          page: String(page),
          limit: "50",
        });

        const res = await fetch(`/api/evoluciones?${params}`);
        if (!res.ok) throw new Error("Error al cargar evoluciones");

        const json = await res.json();
        setEvoluciones(json.data || []);
        setPagination(
          json.pagination || { page: 1, limit: 50, total: 0, totalPages: 0 }
        );
      } catch {
        toast.error("Error al cargar evoluciones");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const fetchPatientData = async (patientId: string) => {
    try {
      // Fetch treatments
      const txRes = await fetch(`/api/tratamientos?paciente_id=${patientId}`);
      if (txRes.ok) {
        const data = await txRes.json();
        setTreatments(data || []);
      }

      // Fetch doctors
      const docRes = await fetch("/api/users?rol=doctor");
      if (docRes.ok) {
        const data = await docRes.json();
        setDoctors(Array.isArray(data) ? data : data.data || []);
      }
    } catch {
      // silently fail, non-critical
    }
  };

  const fetchEtapas = async (tratamientoId: string) => {
    try {
      const res = await fetch(`/api/etapas?tratamiento_id=${tratamientoId}`);
      if (res.ok) {
        const data = await res.json();
        setEtapas(Array.isArray(data) ? data : data.data || []);
      }
    } catch {
      setEtapas([]);
    }
  };

  // ------- Patient selection -------

  const handlePatientSelect = (patient: PatientResult) => {
    setSelectedPatient(patient);
    fetchEvoluciones(patient.id);
    fetchPatientData(patient.id);
  };

  // ------- Add evolution -------

  const openAddModal = () => {
    const defaultDoctorId = userRole === "doctor" ? userId : "";
    setAddForm({
      tratamiento_id: "",
      etapa_id: "",
      doctor_id: defaultDoctorId,
      fecha: new Date().toISOString().split("T")[0],
      hora: new Date().toTimeString().slice(0, 5),
      procedimiento_realizado: "",
      observaciones: "",
    });
    setAddStep("form");
    setEtapas([]);
    setShowAddModal(true);
  };

  const handleAddTreatmentChange = (tratamientoId: string) => {
    setAddForm((f) => ({ ...f, tratamiento_id: tratamientoId, etapa_id: "" }));
    if (tratamientoId) {
      fetchEtapas(tratamientoId);
    } else {
      setEtapas([]);
    }
  };

  const handleAddFormNext = () => {
    if (!addForm.tratamiento_id) {
      toast.error("Selecciona un tratamiento");
      return;
    }
    if (!addForm.doctor_id) {
      toast.error("Selecciona un doctor");
      return;
    }
    if (!addForm.procedimiento_realizado.trim()) {
      toast.error("Ingresa el procedimiento realizado");
      return;
    }
    setAddStep("nip");
  };

  const handleAddNipVerify = async (nip: string) => {
    setNipLoading(true);
    try {
      const nipRes = await fetch("/api/users/nip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify", nip }),
      });

      const nipData = await nipRes.json();
      if (!nipData.success) {
        toast.error(
          nipData.error || "NIP incorrecto" +
          (nipData.remaining !== undefined ? ` (${nipData.remaining} intentos restantes)` : "")
        );
        setNipLoading(false);
        return;
      }

      // NIP verified, create evolution
      setSubmitting(true);
      const res = await fetch("/api/evoluciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paciente_id: selectedPatient!.id,
          tratamiento_id: addForm.tratamiento_id,
          etapa_id: addForm.etapa_id || null,
          doctor_id: addForm.doctor_id,
          fecha: addForm.fecha,
          hora: addForm.hora,
          procedimiento_realizado: addForm.procedimiento_realizado.trim(),
          observaciones: addForm.observaciones.trim() || null,
          firma: nipData.firma || null,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Error al crear evolución");
      }

      toast.success("Evolución registrada");
      setShowAddModal(false);
      fetchEvoluciones(selectedPatient!.id, pagination.page);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Error al crear evolución";
      toast.error(msg);
    } finally {
      setNipLoading(false);
      setSubmitting(false);
    }
  };

  // ------- View evolution -------

  const openViewModal = (ev: Evolucion) => {
    setViewEvolucion(ev);
    setShowViewModal(true);
  };

  // ------- Edit evolution -------

  const openEditModal = (ev: Evolucion) => {
    // Only creating doctor or owner/admin can edit
    if (!["owner", "admin"].includes(userRole) && ev.doctor_id !== userId) {
      toast.error("Solo el doctor que creó la evolución puede editarla");
      return;
    }
    setEditEvolucion(ev);
    setEditForm({
      procedimiento_realizado: ev.procedimiento_realizado,
      observaciones: ev.observaciones || "",
      etapa_id: ev.etapa_id || "",
    });
    setEditStep("form");
    if (ev.tratamiento_id) {
      fetchEtapas(ev.tratamiento_id);
    }
    setShowEditModal(true);
  };

  const handleEditFormNext = () => {
    if (!editForm.procedimiento_realizado.trim()) {
      toast.error("Ingresa el procedimiento realizado");
      return;
    }
    setEditStep("nip");
  };

  const handleEditNipVerify = async (nip: string) => {
    if (!editEvolucion) return;
    setEditNipLoading(true);
    try {
      const nipRes = await fetch("/api/users/nip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify", nip }),
      });

      const nipData = await nipRes.json();
      if (!nipData.success) {
        toast.error(
          nipData.error || "NIP incorrecto" +
          (nipData.remaining !== undefined ? ` (${nipData.remaining} intentos restantes)` : "")
        );
        setEditNipLoading(false);
        return;
      }

      setEditSubmitting(true);
      const res = await fetch(`/api/evoluciones/${editEvolucion.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          procedimiento_realizado: editForm.procedimiento_realizado.trim(),
          observaciones: editForm.observaciones.trim() || null,
          etapa_id: editForm.etapa_id || null,
          firma: nipData.firma || null,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Error al actualizar evolución");
      }

      toast.success("Evolución actualizada");
      setShowEditModal(false);
      fetchEvoluciones(selectedPatient!.id, pagination.page);
    } catch (e: unknown) {
      const msg =
        e instanceof Error ? e.message : "Error al actualizar evolución";
      toast.error(msg);
    } finally {
      setEditNipLoading(false);
      setEditSubmitting(false);
    }
  };

  // ------- Render -------

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Evoluciones
        </h1>
        {selectedPatient && (
          <button
            onClick={openAddModal}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium"
          >
            + Nueva Evolución
          </button>
        )}
      </div>

      {/* Patient search */}
      <div className="max-w-md">
        {selectedPatient ? (
          <div className="flex items-center gap-3 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
            <div>
              <p className="font-medium text-gray-900 dark:text-white">
                {selectedPatient.nombre} {selectedPatient.apellidos}
              </p>
              {selectedPatient.expediente && (
                <p className="text-xs text-gray-500">
                  Exp: {selectedPatient.expediente}
                </p>
              )}
            </div>
            <button
              onClick={() => {
                setSelectedPatient(null);
                setEvoluciones([]);
                setTreatments([]);
              }}
              className="ml-auto text-sm text-red-500 hover:text-red-700"
            >
              Cambiar
            </button>
          </div>
        ) : (
          <PatientSearchInput
            onSelect={handlePatientSelect}
            placeholder="Buscar paciente para ver evoluciones..."
          />
        )}
      </div>

      {/* Evoluciones table */}
      {selectedPatient && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 dark:bg-gray-700 text-gray-600 dark:text-gray-300 uppercase text-xs">
              <tr>
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Hora</th>
                <th className="px-4 py-3">Doctor</th>
                <th className="px-4 py-3">Procedimiento</th>
                <th className="px-4 py-3">Observaciones</th>
                <th className="px-4 py-3 text-center">Firma</th>
                <th className="px-4 py-3 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-gray-500"
                  >
                    Cargando...
                  </td>
                </tr>
              ) : evoluciones.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-gray-500"
                  >
                    Sin evoluciones registradas
                  </td>
                </tr>
              ) : (
                evoluciones.map((ev) => (
                  <tr
                    key={ev.id}
                    className="hover:bg-gray-50 dark:hover:bg-gray-750"
                  >
                    <td className="px-4 py-3 whitespace-nowrap">
                      {ev.fecha}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{ev.hora}</td>
                    <td className="px-4 py-3">
                      {ev.doctor
                        ? `${ev.doctor.nombre} ${ev.doctor.apellidos}`
                        : "-"}
                    </td>
                    <td className="px-4 py-3 max-w-xs truncate">
                      {ev.procedimiento_realizado}
                    </td>
                    <td className="px-4 py-3 max-w-xs truncate text-gray-500">
                      {ev.observaciones || "-"}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {ev.firma ? (
                        <span className="inline-flex w-6 h-6 rounded-full bg-green-100 dark:bg-green-900/30 items-center justify-center">
                          <svg
                            className="w-4 h-4 text-green-600"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M5 13l4 4L19 7"
                            />
                          </svg>
                        </span>
                      ) : (
                        <span className="text-gray-300">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex gap-1 justify-center">
                        <button
                          onClick={() => openViewModal(ev)}
                          className="px-2 py-1 text-xs text-blue-600 hover:text-blue-800 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded"
                        >
                          Ver
                        </button>
                        {(["owner", "admin"].includes(userRole) ||
                          ev.doctor_id === userId) && (
                          <button
                            onClick={() => openEditModal(ev)}
                            className="px-2 py-1 text-xs text-amber-600 hover:text-amber-800 hover:bg-amber-50 dark:hover:bg-amber-900/20 rounded"
                          >
                            Editar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {selectedPatient && pagination.totalPages > 1 && (
        <div className="flex justify-between items-center text-sm text-gray-600 dark:text-gray-400">
          <span>
            Mostrando {(pagination.page - 1) * pagination.limit + 1}-
            {Math.min(pagination.page * pagination.limit, pagination.total)} de{" "}
            {pagination.total}
          </span>
          <div className="flex gap-2">
            <button
              onClick={() =>
                fetchEvoluciones(selectedPatient.id, pagination.page - 1)
              }
              disabled={pagination.page <= 1}
              className="px-3 py-1 rounded border border-gray-300 dark:border-gray-600 disabled:opacity-50 hover:bg-gray-100 dark:hover:bg-gray-700"
            >
              Anterior
            </button>
            <button
              onClick={() =>
                fetchEvoluciones(selectedPatient.id, pagination.page + 1)
              }
              disabled={pagination.page >= pagination.totalPages}
              className="px-3 py-1 rounded border border-gray-300 dark:border-gray-600 disabled:opacity-50 hover:bg-gray-100 dark:hover:bg-gray-700"
            >
              Siguiente
            </button>
          </div>
        </div>
      )}

      {/* ======================= ADD EVOLUTION MODAL ======================= */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 m-4">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                {addStep === "form"
                  ? "Nueva Evolución"
                  : "Verificar NIP para Firmar"}
              </h2>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
              >
                &times;
              </button>
            </div>

            {addStep === "form" ? (
              <>
                {/* Treatment */}
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Tratamiento *
                  </label>
                  <select
                    value={addForm.tratamiento_id}
                    onChange={(e) =>
                      handleAddTreatmentChange(e.target.value)
                    }
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 dark:text-white"
                  >
                    <option value="">-- Seleccionar --</option>
                    {treatments.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Etapa */}
                {etapas.length > 0 && (
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Etapa (opcional)
                    </label>
                    <select
                      value={addForm.etapa_id}
                      onChange={(e) =>
                        setAddForm((f) => ({
                          ...f,
                          etapa_id: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 dark:text-white"
                    >
                      <option value="">-- Sin etapa --</option>
                      {etapas.map((et) => (
                        <option key={et.id} value={et.id}>
                          {et.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Doctor */}
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Doctor *
                  </label>
                  {userRole === "doctor" ? (
                    <input
                      type="text"
                      value="(Doctor actual)"
                      disabled
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-gray-100 dark:bg-gray-700 dark:text-gray-400"
                    />
                  ) : (
                    <select
                      value={addForm.doctor_id}
                      onChange={(e) =>
                        setAddForm((f) => ({
                          ...f,
                          doctor_id: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 dark:text-white"
                    >
                      <option value="">-- Seleccionar doctor --</option>
                      {doctors.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.nombre} {d.apellidos}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {/* Date + Time */}
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Fecha
                    </label>
                    <input
                      type="date"
                      value={addForm.fecha}
                      onChange={(e) =>
                        setAddForm((f) => ({ ...f, fecha: e.target.value }))
                      }
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Hora
                    </label>
                    <input
                      type="time"
                      value={addForm.hora}
                      onChange={(e) =>
                        setAddForm((f) => ({ ...f, hora: e.target.value }))
                      }
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                </div>

                {/* Procedimiento */}
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Procedimiento Realizado *
                  </label>
                  <textarea
                    value={addForm.procedimiento_realizado}
                    onChange={(e) =>
                      setAddForm((f) => ({
                        ...f,
                        procedimiento_realizado: e.target.value,
                      }))
                    }
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 dark:text-white resize-none"
                  />
                </div>

                {/* Observaciones */}
                <div className="mb-6">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Observaciones
                  </label>
                  <textarea
                    value={addForm.observaciones}
                    onChange={(e) =>
                      setAddForm((f) => ({
                        ...f,
                        observaciones: e.target.value,
                      }))
                    }
                    rows={2}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 dark:text-white resize-none"
                  />
                </div>

                {/* Actions */}
                <div className="flex justify-end gap-3">
                  <button
                    onClick={() => setShowAddModal(false)}
                    className="px-4 py-2 text-sm text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleAddFormNext}
                    className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
                  >
                    Continuar a Firma
                  </button>
                </div>
              </>
            ) : (
              <div className="py-4">
                <p className="text-sm text-gray-500 dark:text-gray-400 text-center mb-6">
                  Ingresa tu NIP de 4 dígitos para firmar la evolución
                </p>
                <NipPad
                  onVerify={handleAddNipVerify}
                  loading={nipLoading || submitting}
                />
                <div className="mt-6 flex justify-center">
                  <button
                    onClick={() => setAddStep("form")}
                    className="text-sm text-gray-500 hover:text-gray-700"
                  >
                    Volver al formulario
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================= VIEW EVOLUTION MODAL ======================= */}
      {showViewModal && viewEvolucion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 m-4">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                Detalle de Evolución
              </h2>
              <button
                onClick={() => setShowViewModal(false)}
                className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
              >
                &times;
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500 uppercase">Fecha</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    {viewEvolucion.fecha}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase">Hora</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    {viewEvolucion.hora}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs text-gray-500 uppercase">Doctor</p>
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  {viewEvolucion.doctor
                    ? `${viewEvolucion.doctor.nombre} ${viewEvolucion.doctor.apellidos}`
                    : "-"}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-500 uppercase">Tratamiento</p>
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  {viewEvolucion.tratamiento?.nombre || "-"}
                </p>
              </div>

              {viewEvolucion.etapa && (
                <div>
                  <p className="text-xs text-gray-500 uppercase">Etapa</p>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    {viewEvolucion.etapa.nombre}
                  </p>
                </div>
              )}

              <div>
                <p className="text-xs text-gray-500 uppercase">
                  Procedimiento Realizado
                </p>
                <p className="text-sm text-gray-900 dark:text-white whitespace-pre-wrap">
                  {viewEvolucion.procedimiento_realizado}
                </p>
              </div>

              {viewEvolucion.observaciones && (
                <div>
                  <p className="text-xs text-gray-500 uppercase">
                    Observaciones
                  </p>
                  <p className="text-sm text-gray-900 dark:text-white whitespace-pre-wrap">
                    {viewEvolucion.observaciones}
                  </p>
                </div>
              )}

              {viewEvolucion.firma && (
                <div>
                  <p className="text-xs text-gray-500 uppercase mb-2">
                    Firma
                  </p>
                  <div className="border border-gray-200 dark:border-gray-600 rounded-lg p-2 bg-white dark:bg-gray-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={viewEvolucion.firma}
                      alt="Firma del doctor"
                      className="max-h-24 mx-auto"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setShowViewModal(false)}
                className="px-4 py-2 bg-gray-100 dark:bg-gray-700 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 text-sm font-medium text-gray-700 dark:text-gray-200"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================= EDIT EVOLUTION MODAL ======================= */}
      {showEditModal && editEvolucion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 m-4">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                {editStep === "form"
                  ? "Editar Evolución"
                  : "Verificar NIP para Firmar Edición"}
              </h2>
              <button
                onClick={() => setShowEditModal(false)}
                className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
              >
                &times;
              </button>
            </div>

            {editStep === "form" ? (
              <>
                {/* Etapa */}
                {etapas.length > 0 && (
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Etapa (opcional)
                    </label>
                    <select
                      value={editForm.etapa_id}
                      onChange={(e) =>
                        setEditForm((f) => ({
                          ...f,
                          etapa_id: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 dark:text-white"
                    >
                      <option value="">-- Sin etapa --</option>
                      {etapas.map((et) => (
                        <option key={et.id} value={et.id}>
                          {et.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Procedimiento */}
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Procedimiento Realizado *
                  </label>
                  <textarea
                    value={editForm.procedimiento_realizado}
                    onChange={(e) =>
                      setEditForm((f) => ({
                        ...f,
                        procedimiento_realizado: e.target.value,
                      }))
                    }
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 dark:text-white resize-none"
                  />
                </div>

                {/* Observaciones */}
                <div className="mb-6">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Observaciones
                  </label>
                  <textarea
                    value={editForm.observaciones}
                    onChange={(e) =>
                      setEditForm((f) => ({
                        ...f,
                        observaciones: e.target.value,
                      }))
                    }
                    rows={2}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 dark:text-white resize-none"
                  />
                </div>

                {/* Actions */}
                <div className="flex justify-end gap-3">
                  <button
                    onClick={() => setShowEditModal(false)}
                    className="px-4 py-2 text-sm text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleEditFormNext}
                    className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
                  >
                    Continuar a Firma
                  </button>
                </div>
              </>
            ) : (
              <div className="py-4">
                <p className="text-sm text-gray-500 dark:text-gray-400 text-center mb-6">
                  Ingresa tu NIP de 4 dígitos para firmar la edición
                </p>
                <NipPad
                  onVerify={handleEditNipVerify}
                  loading={editNipLoading || editSubmitting}
                />
                <div className="mt-6 flex justify-center">
                  <button
                    onClick={() => setEditStep("form")}
                    className="text-sm text-gray-500 hover:text-gray-700"
                  >
                    Volver al formulario
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
