"use client";

import { useState, useRef, useCallback } from "react";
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
  email?: string;
  fecha_nacimiento?: string;
  sexo?: string;
}

interface Treatment {
  id: string;
  nombre?: string;
  tipo?: string;
  estado: string;
  created_at: string;
  doctor?: { nombre: string; apellidos: string };
}

interface Evolution {
  id: string;
  descripcion: string;
  created_at: string;
  tratamiento_id?: string;
}

interface Antecedentes {
  alergias?: string;
  enfermedades_cronicas?: string;
  medicamentos_actuales?: string;
  [key: string]: unknown;
}

interface Props {
  doctorId: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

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

function formatDate(dateStr?: string): string {
  if (!dateStr) return "-";
  try {
    return new Date(dateStr).toLocaleDateString("es-MX", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

const STATUS_STYLES: Record<string, string> = {
  pendiente: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  en_proceso: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  completado: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  cancelado: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  suspendido: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
};

const STATUS_LABELS: Record<string, string> = {
  pendiente: "Pendiente",
  en_proceso: "En proceso",
  completado: "Completado",
  cancelado: "Cancelado",
  suspendido: "Suspendido",
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function DoctorPatientClient({ doctorId }: Props) {
  // Search
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<Patient[]>([]);
  const [searching, setSearching] = useState(false);
  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Selected patient data
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [evolutions, setEvolutions] = useState<Evolution[]>([]);
  const [antecedentes, setAntecedentes] = useState<Antecedentes | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Search patients
  const searchPatients = useCallback(async (term: string) => {
    if (!term.trim()) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const res = await fetch(`/api/pacientes?search=${encodeURIComponent(term)}&limit=10`);
      if (!res.ok) throw new Error("Error al buscar");
      const json = await res.json();
      setSearchResults(json.data || []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error de red");
    } finally {
      setSearching(false);
    }
  }, []);

  function handleSearchChange(value: string) {
    setSearchTerm(value);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      searchPatients(value);
    }, 400);
  }

  // Select a patient and load clinical data
  async function selectPatient(patient: Patient) {
    setSelectedPatient(patient);
    setSearchResults([]);
    setSearchTerm(`${patient.nombre} ${patient.apellidos}`);
    setLoadingDetail(true);

    try {
      const [txRes, evoRes, antRes] = await Promise.all([
        fetch(`/api/tratamientos?paciente_id=${patient.id}`),
        fetch(`/api/evoluciones?paciente_id=${patient.id}&limit=10`),
        fetch(`/api/antecedentes/${patient.id}`),
      ]);

      if (txRes.ok) {
        const txJson = await txRes.json();
        setTreatments(txJson.data || txJson || []);
      }
      if (evoRes.ok) {
        const evoJson = await evoRes.json();
        setEvolutions(evoJson.data || evoJson || []);
      }
      if (antRes.ok) {
        const antJson = await antRes.json();
        setAntecedentes(antJson.data || null);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al cargar datos clinicos");
    } finally {
      setLoadingDetail(false);
    }
  }

  function clearSelection() {
    setSelectedPatient(null);
    setTreatments([]);
    setEvolutions([]);
    setAntecedentes(null);
    setSearchTerm("");
    setSearchResults([]);
  }

  // =========================================================================
  // JSX
  // =========================================================================

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Vista clinica</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Busca un paciente para ver su informacion clinica
        </p>
      </div>

      {/* Patient Search */}
      <div className="relative max-w-lg">
        <div className="relative">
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
            placeholder="Buscar paciente por nombre o expediente..."
            className="w-full pl-10 pr-10 py-2.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 dark:text-white focus:ring-blue-500 focus:border-blue-500"
          />
          {searchTerm && (
            <button
              onClick={clearSelection}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Search results dropdown */}
        {searchResults.length > 0 && !selectedPatient && (
          <div className="absolute z-10 mt-1 w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg max-h-60 overflow-y-auto">
            {searchResults.map((p) => (
              <button
                key={p.id}
                onClick={() => selectPatient(p)}
                className="w-full text-left px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700 last:border-0 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center text-xs font-semibold text-blue-700 dark:text-blue-300 flex-shrink-0">
                    {p.nombre?.charAt(0) || ""}
                    {p.apellidos?.charAt(0) || ""}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-white">
                      {p.nombre} {p.apellidos}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {p.expediente ? `Exp: ${p.expediente}` : "Sin expediente"}
                      {p.telefono_principal ? ` | ${p.telefono_principal}` : ""}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {searching && (
          <div className="absolute z-10 mt-1 w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg p-4 flex items-center justify-center">
            <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        )}
      </div>

      {/* Patient Clinical Overview */}
      {selectedPatient && (
        <>
          {loadingDetail ? (
            <div className="flex items-center justify-center h-40">
              <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Patient info card */}
              <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5">
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center text-lg font-bold text-blue-700 dark:text-blue-300">
                    {selectedPatient.nombre?.charAt(0) || ""}
                    {selectedPatient.apellidos?.charAt(0) || ""}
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

                <div className="space-y-2 text-sm">
                  {selectedPatient.fecha_nacimiento && (
                    <div className="flex justify-between">
                      <span className="text-gray-500 dark:text-gray-400">Edad</span>
                      <span className="text-gray-900 dark:text-white font-medium">
                        {calculateAge(selectedPatient.fecha_nacimiento)} anios
                      </span>
                    </div>
                  )}
                  {selectedPatient.sexo && (
                    <div className="flex justify-between">
                      <span className="text-gray-500 dark:text-gray-400">Sexo</span>
                      <span className="text-gray-900 dark:text-white font-medium capitalize">
                        {selectedPatient.sexo}
                      </span>
                    </div>
                  )}
                  {selectedPatient.telefono_principal && (
                    <div className="flex justify-between">
                      <span className="text-gray-500 dark:text-gray-400">Telefono</span>
                      <span className="text-gray-900 dark:text-white font-medium">
                        {selectedPatient.telefono_principal}
                      </span>
                    </div>
                  )}
                  {selectedPatient.email && (
                    <div className="flex justify-between">
                      <span className="text-gray-500 dark:text-gray-400">Email</span>
                      <span className="text-gray-900 dark:text-white font-medium truncate max-w-[60%]">
                        {selectedPatient.email}
                      </span>
                    </div>
                  )}
                </div>

                {/* Quick actions */}
                <div className="mt-4 flex flex-col gap-2">
                  <a
                    href={`/doctor/patient/${selectedPatient.id}`}
                    className="w-full px-4 py-2 text-sm font-medium text-center text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
                  >
                    Ver detalle clinico
                  </a>
                </div>
              </div>

              {/* Active Treatments */}
              <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">
                  Tratamientos ({treatments.length})
                </h3>
                {treatments.length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Sin tratamientos registrados
                  </p>
                ) : (
                  <div className="space-y-3 max-h-64 overflow-y-auto">
                    {treatments.map((tx) => (
                      <div
                        key={tx.id}
                        className="p-3 rounded-lg border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/30"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium text-gray-900 dark:text-white">
                            {tx.nombre || tx.tipo || "Tratamiento"}
                          </span>
                          <span
                            className={`inline-block px-2 py-0.5 text-[10px] font-medium rounded ${
                              STATUS_STYLES[tx.estado] || STATUS_STYLES.pendiente
                            }`}
                          >
                            {STATUS_LABELS[tx.estado] || tx.estado}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {formatDate(tx.created_at)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Evolutions + Antecedentes */}
              <div className="space-y-6">
                {/* Evolutions */}
                <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5">
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">
                    Evoluciones recientes
                  </h3>
                  {evolutions.length === 0 ? (
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      Sin evoluciones registradas
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {evolutions.slice(0, 5).map((evo) => (
                        <div
                          key={evo.id}
                          className="p-2 rounded border border-gray-100 dark:border-gray-700"
                        >
                          <p className="text-sm text-gray-900 dark:text-white line-clamp-2">
                            {evo.descripcion}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                            {formatDate(evo.created_at)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Antecedentes (medical history) */}
                <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5">
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">
                    Antecedentes medicos
                  </h3>
                  {!antecedentes ? (
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      Sin antecedentes registrados
                    </p>
                  ) : (
                    <div className="space-y-2 text-sm">
                      {antecedentes.alergias && (
                        <div>
                          <span className="text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wide">
                            Alergias
                          </span>
                          <p className="text-gray-900 dark:text-white">
                            {antecedentes.alergias}
                          </p>
                        </div>
                      )}
                      {antecedentes.enfermedades_cronicas && (
                        <div>
                          <span className="text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wide">
                            Enfermedades cronicas
                          </span>
                          <p className="text-gray-900 dark:text-white">
                            {antecedentes.enfermedades_cronicas}
                          </p>
                        </div>
                      )}
                      {antecedentes.medicamentos_actuales && (
                        <div>
                          <span className="text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wide">
                            Medicamentos actuales
                          </span>
                          <p className="text-gray-900 dark:text-white">
                            {antecedentes.medicamentos_actuales}
                          </p>
                        </div>
                      )}
                      {!antecedentes.alergias &&
                        !antecedentes.enfermedades_cronicas &&
                        !antecedentes.medicamentos_actuales && (
                          <p className="text-gray-500 dark:text-gray-400">
                            Sin datos relevantes registrados
                          </p>
                        )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Empty state when no patient selected */}
      {!selectedPatient && (
        <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-12 flex flex-col items-center justify-center text-gray-400 dark:text-gray-500">
          <svg className="w-16 h-16 mb-4 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
            />
          </svg>
          <p className="text-sm">Busca un paciente para ver su informacion clinica</p>
        </div>
      )}
    </div>
  );
}
