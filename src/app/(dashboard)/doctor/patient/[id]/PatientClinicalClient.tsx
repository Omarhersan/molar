"use client";

import { useState, useEffect } from "react";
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
  [key: string]: unknown;
}

interface Treatment {
  id: string;
  nombre?: string;
  tipo?: string;
  estado: string;
  precio_total?: number;
  monto_pagado?: number;
  created_at: string;
  doctor?: { nombre: string; apellidos: string } | null;
  etapas_total?: number;
  etapas_completadas?: number;
}

interface Evolution {
  id: string;
  descripcion: string;
  created_at: string;
  tratamiento_id?: string;
  doctor_id?: string;
}

interface Antecedentes {
  alergias?: string;
  enfermedades_cronicas?: string;
  medicamentos_actuales?: string;
  diabetes?: boolean;
  hipertension?: boolean;
  cardiopatia?: boolean;
  hepatitis?: boolean;
  vih?: boolean;
  embarazo?: boolean;
  tabaquismo?: boolean;
  alcoholismo?: boolean;
  notas?: string;
  [key: string]: unknown;
}

interface Props {
  patient: Patient;
  treatments: Treatment[];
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

const ALERT_CONDITIONS: { key: string; label: string }[] = [
  { key: "diabetes", label: "Diabetes" },
  { key: "hipertension", label: "Hipertension" },
  { key: "cardiopatia", label: "Cardiopatia" },
  { key: "hepatitis", label: "Hepatitis" },
  { key: "vih", label: "VIH" },
  { key: "embarazo", label: "Embarazo" },
  { key: "tabaquismo", label: "Tabaquismo" },
  { key: "alcoholismo", label: "Alcoholismo" },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function PatientClinicalClient({ patient, treatments, doctorId }: Props) {
  const [evolutions, setEvolutions] = useState<Evolution[]>([]);
  const [antecedentes, setAntecedentes] = useState<Antecedentes | null>(null);
  const [loadingEvos, setLoadingEvos] = useState(true);
  const [loadingAnt, setLoadingAnt] = useState(true);

  // Fetch evolutions and antecedentes on mount
  useEffect(() => {
    async function loadEvolutions() {
      try {
        const res = await fetch(`/api/evoluciones?paciente_id=${patient.id}&limit=20`);
        if (res.ok) {
          const json = await res.json();
          setEvolutions(json.data || json || []);
        }
      } catch {
        // silent
      } finally {
        setLoadingEvos(false);
      }
    }

    async function loadAntecedentes() {
      try {
        const res = await fetch(`/api/antecedentes/${patient.id}`);
        if (res.ok) {
          const json = await res.json();
          setAntecedentes(json.data || null);
        }
      } catch {
        // silent
      } finally {
        setLoadingAnt(false);
      }
    }

    loadEvolutions();
    loadAntecedentes();
  }, [patient.id]);

  const activeTreatments = treatments.filter(
    (t) => t.estado === "en_proceso" || t.estado === "pendiente"
  );
  const completedTreatments = treatments.filter(
    (t) => t.estado === "completado"
  );

  const age = calculateAge(patient.fecha_nacimiento);

  // Active medical alerts
  const activeAlerts = antecedentes
    ? ALERT_CONDITIONS.filter((c) => antecedentes[c.key] === true)
    : [];

  // =========================================================================
  // JSX
  // =========================================================================

  return (
    <div className="space-y-6">
      {/* Back link + Patient header */}
      <div>
        <a
          href="/doctor/patient"
          className="inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 mb-3"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Volver a busqueda
        </a>

        <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center text-lg font-bold text-blue-700 dark:text-blue-300">
              {patient.nombre?.charAt(0) || ""}
              {patient.apellidos?.charAt(0) || ""}
            </div>
            <div className="flex-1">
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">
                {patient.nombre} {patient.apellidos}
              </h1>
              <div className="flex flex-wrap gap-4 mt-1 text-sm text-gray-500 dark:text-gray-400">
                {patient.expediente && (
                  <span className="font-mono">Exp: {patient.expediente}</span>
                )}
                {age !== null && <span>{age} anios</span>}
                {patient.sexo && (
                  <span className="capitalize">{patient.sexo}</span>
                )}
                {patient.telefono_principal && (
                  <span>{patient.telefono_principal}</span>
                )}
                {patient.email && <span>{patient.email}</span>}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Medical Alerts */}
      {(activeAlerts.length > 0 ||
        (antecedentes?.alergias && antecedentes.alergias.trim())) && (
        <div className="rounded-lg border-l-4 border-red-500 bg-red-50 dark:bg-red-900/20 p-4">
          <h3 className="text-sm font-semibold text-red-700 dark:text-red-400 mb-2 flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z"
              />
            </svg>
            Alertas medicas
          </h3>
          <div className="flex flex-wrap gap-2">
            {activeAlerts.map((alert) => (
              <span
                key={alert.key}
                className="inline-block px-2.5 py-1 text-xs font-medium bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300 rounded-full"
              >
                {alert.label}
              </span>
            ))}
            {antecedentes?.alergias && antecedentes.alergias.trim() && (
              <span className="inline-block px-2.5 py-1 text-xs font-medium bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300 rounded-full">
                Alergias: {antecedentes.alergias}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active Treatments */}
        <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">
            Tratamientos activos ({activeTreatments.length})
          </h2>
          {activeTreatments.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Sin tratamientos activos
            </p>
          ) : (
            <div className="space-y-3">
              {activeTreatments.map((tx) => {
                const progress =
                  tx.etapas_total && tx.etapas_total > 0
                    ? ((tx.etapas_completadas || 0) / tx.etapas_total) * 100
                    : 0;

                return (
                  <div
                    key={tx.id}
                    className="p-3 rounded-lg border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/30"
                  >
                    <div className="flex items-center justify-between mb-2">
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
                    {tx.doctor && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                        Dr. {tx.doctor.nombre} {tx.doctor.apellidos?.split(" ")[0] || ""}
                      </p>
                    )}
                    {tx.etapas_total && tx.etapas_total > 0 && (
                      <div>
                        <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mb-1">
                          <span>Progreso</span>
                          <span>
                            {tx.etapas_completadas || 0}/{tx.etapas_total}
                          </span>
                        </div>
                        <div className="w-full h-2 bg-gray-200 dark:bg-gray-600 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-500 rounded-full transition-all duration-300"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>
                    )}
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                      Inicio: {formatDate(tx.created_at)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Completed treatments summary */}
          {completedTreatments.length > 0 && (
            <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">
                Completados ({completedTreatments.length})
              </p>
              <div className="space-y-1">
                {completedTreatments.slice(0, 5).map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="text-gray-600 dark:text-gray-300">
                      {tx.nombre || tx.tipo || "Tratamiento"}
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {formatDate(tx.created_at)}
                    </span>
                  </div>
                ))}
                {completedTreatments.length > 5 && (
                  <p className="text-xs text-gray-400 dark:text-gray-500">
                    +{completedTreatments.length - 5} mas
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Evolutions */}
        <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
              Evoluciones recientes
            </h2>
            <a
              href={`/evolucion?paciente_id=${patient.id}`}
              className="text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400 font-medium"
            >
              + Agregar evolucion
            </a>
          </div>

          {loadingEvos ? (
            <div className="flex items-center justify-center h-20">
              <div className="w-6 h-6 border-3 border-blue-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : evolutions.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Sin evoluciones registradas
            </p>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {evolutions.map((evo) => (
                <div
                  key={evo.id}
                  className="p-3 rounded-lg border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/30"
                >
                  <p className="text-sm text-gray-900 dark:text-white whitespace-pre-wrap">
                    {evo.descripcion}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                    {formatDate(evo.created_at)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Full Medical History (Antecedentes) */}
      <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5">
        <h2 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">
          Antecedentes medicos completos
        </h2>
        {loadingAnt ? (
          <div className="flex items-center justify-center h-20">
            <div className="w-6 h-6 border-3 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : !antecedentes ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Sin antecedentes registrados
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Conditions checklist */}
            <div>
              <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">
                Condiciones
              </h3>
              <div className="space-y-2">
                {ALERT_CONDITIONS.map((cond) => (
                  <div key={cond.key} className="flex items-center gap-2 text-sm">
                    <div
                      className={`w-4 h-4 rounded border flex items-center justify-center ${
                        antecedentes[cond.key]
                          ? "bg-red-100 border-red-400 dark:bg-red-900/40 dark:border-red-600"
                          : "border-gray-300 dark:border-gray-600"
                      }`}
                    >
                      {Boolean(antecedentes[cond.key]) && (
                        <svg
                          className="w-3 h-3 text-red-600 dark:text-red-400"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={3}
                            d="M5 13l4 4L19 7"
                          />
                        </svg>
                      )}
                    </div>
                    <span
                      className={
                        antecedentes[cond.key]
                          ? "text-red-700 dark:text-red-400 font-medium"
                          : "text-gray-600 dark:text-gray-300"
                      }
                    >
                      {cond.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Text fields */}
            <div>
              <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">
                Detalles
              </h3>
              <div className="space-y-3 text-sm">
                <div>
                  <span className="text-gray-500 dark:text-gray-400 text-xs">Alergias</span>
                  <p className="text-gray-900 dark:text-white">
                    {antecedentes.alergias || "Ninguna reportada"}
                  </p>
                </div>
                <div>
                  <span className="text-gray-500 dark:text-gray-400 text-xs">
                    Enfermedades cronicas
                  </span>
                  <p className="text-gray-900 dark:text-white">
                    {antecedentes.enfermedades_cronicas || "Ninguna reportada"}
                  </p>
                </div>
                <div>
                  <span className="text-gray-500 dark:text-gray-400 text-xs">
                    Medicamentos actuales
                  </span>
                  <p className="text-gray-900 dark:text-white">
                    {antecedentes.medicamentos_actuales || "Ninguno reportado"}
                  </p>
                </div>
              </div>
            </div>

            {/* Notes */}
            <div>
              <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">
                Notas
              </h3>
              <p className="text-sm text-gray-900 dark:text-white whitespace-pre-wrap">
                {antecedentes.notas || "Sin notas adicionales"}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
