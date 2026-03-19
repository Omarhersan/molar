"use client";

import { useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/lib/toast";
import { PatientSearchInput } from "@/components/ui/PatientSearchInput";
import type { PatientResult } from "@/lib/patient-search";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ItemRow {
  id: string;
  descripcion: string;
  cantidad: number;
  costo_unitario: number;
}

interface PagoRow {
  descripcion: string;
  fecha_vencimiento: string;
  monto: number;
}

interface Treatment {
  id: string;
  nombre: string;
  created_at: string;
  estado: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(amount);
}

function newItemRow(): ItemRow {
  return {
    id: crypto.randomUUID(),
    descripcion: "",
    cantidad: 1,
    costo_unitario: 0,
  };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function CrearPresupuestoClient() {
  const router = useRouter();

  // Form state
  const [selectedPatient, setSelectedPatient] = useState<PatientResult | null>(null);
  const [titulo, setTitulo] = useState("");
  const [items, setItems] = useState<ItemRow[]>([newItemRow()]);
  const [pagos, setPagos] = useState<PagoRow[]>([]);
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [selectedTreatmentId, setSelectedTreatmentId] = useState("");
  const [loadingTreatments, setLoadingTreatments] = useState(false);
  const [saving, setSaving] = useState(false);
  const [months, setMonths] = useState(1);

  // ── Computed total ──────────────────────────────────────────────
  const total = useMemo(
    () => items.reduce((sum, i) => sum + i.costo_unitario * i.cantidad, 0),
    [items]
  );

  // ── Patient selection ───────────────────────────────────────────
  const handleSelectPatient = useCallback(async (patient: PatientResult) => {
    setSelectedPatient(patient);
    setLoadingTreatments(true);
    try {
      const res = await fetch(`/api/tratamientos?paciente_id=${patient.id}`);
      if (res.ok) {
        const data = await res.json();
        const active = (data || []).filter(
          (t: Treatment) => t.estado !== "terminado"
        );
        setTreatments(active);
      }
    } catch {
      // ignore
    } finally {
      setLoadingTreatments(false);
    }
  }, []);

  // ── Items management ────────────────────────────────────────────
  function updateItem(index: number, field: keyof ItemRow, value: string | number) {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  }

  function addItem() {
    setItems((prev) => [...prev, newItemRow()]);
  }

  function removeItem(index: number) {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  // ── Payment plan generation ─────────────────────────────────────
  function generatePayments() {
    const m = Math.max(1, months);
    const amountPerMonth = total / m;
    const now = new Date();
    const newPagos: PagoRow[] = [];

    for (let i = 0; i < m; i++) {
      const date = new Date(now);
      date.setMonth(now.getMonth() + i + 1);
      newPagos.push({
        descripcion: `Pago ${i + 1} de ${m}`,
        fecha_vencimiento: date.toISOString().split("T")[0],
        monto: parseFloat(amountPerMonth.toFixed(2)),
      });
    }

    // Fix rounding on last payment
    const currentSum = newPagos.reduce((s, p) => s + p.monto, 0);
    const diff = total - currentSum;
    if (Math.abs(diff) > 0.001 && newPagos.length > 0) {
      newPagos[newPagos.length - 1].monto += diff;
    }

    setPagos(newPagos);
  }

  function updatePago(index: number, field: keyof PagoRow, value: string | number) {
    setPagos((prev) =>
      prev.map((p, i) => (i === index ? { ...p, [field]: value } : p))
    );
  }

  function removePago(index: number) {
    setPagos((prev) => prev.filter((_, i) => i !== index));
  }

  // ── Submit ──────────────────────────────────────────────────────
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!selectedPatient) {
      toast.warning("Selecciona un paciente");
      return;
    }
    if (!titulo.trim()) {
      toast.warning("Ingresa un titulo");
      return;
    }
    if (items.some((i) => !i.descripcion.trim())) {
      toast.warning("Completa la descripcion de todos los conceptos");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        paciente_id: selectedPatient.id,
        titulo: titulo.trim(),
        tratamiento_id: selectedTreatmentId || null,
        monto_total: total,
        items: items.map((i) => ({
          descripcion: i.descripcion,
          costo: i.costo_unitario,
          cantidad: i.cantidad,
        })),
        pagos: pagos.map((p) => ({
          descripcion: p.descripcion,
          fecha_vencimiento: p.fecha_vencimiento,
          monto: p.monto,
        })),
      };

      const res = await fetch("/api/presupuestos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (res.ok) {
        toast.success("Presupuesto creado");
        router.push("/presupuestos");
      } else {
        toast.error(data.error || "Error al crear presupuesto");
      }
    } catch {
      toast.error("Error de conexion");
    } finally {
      setSaving(false);
    }
  }

  // ── Render ──────────────────────────────────────────────────────
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Nuevo Presupuesto
        </h1>
        <button
          onClick={() => router.push("/presupuestos")}
          className="text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
        >
          Cancelar
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Patient + Title */}
        <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Paciente
            </label>
            {selectedPatient ? (
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  {selectedPatient.nombre} {selectedPatient.apellidos}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPatient(null);
                    setTreatments([]);
                    setSelectedTreatmentId("");
                  }}
                  className="text-xs text-red-500 hover:text-red-700"
                >
                  Cambiar
                </button>
              </div>
            ) : (
              <PatientSearchInput onSelect={handleSelectPatient} />
            )}
          </div>

          <div>
            <label
              htmlFor="titulo"
              className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
            >
              Titulo del presupuesto
            </label>
            <input
              id="titulo"
              type="text"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ej: Ortodoncia completa"
              className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-50 dark:bg-gray-700 dark:text-white focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Treatment link */}
          {selectedPatient && (
            <div>
              <label
                htmlFor="tratamiento"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
              >
                Vincular a tratamiento (opcional)
              </label>
              <select
                id="tratamiento"
                value={selectedTreatmentId}
                onChange={(e) => setSelectedTreatmentId(e.target.value)}
                disabled={loadingTreatments}
                className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-50 dark:bg-gray-700 dark:text-white focus:ring-blue-500 focus:border-blue-500 disabled:opacity-50"
              >
                <option value="">
                  {loadingTreatments
                    ? "Cargando tratamientos..."
                    : "Ninguno (Crear nuevo si aplica)"}
                </option>
                {treatments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombre || "Sin nombre"} (
                    {new Date(t.created_at).toLocaleDateString("es-MX")})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Items table */}
        <div className="bg-white dark:bg-gray-800 shadow rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white">
              Conceptos
            </h3>
            <button
              type="button"
              onClick={addItem}
              className="inline-flex items-center px-3 py-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-md"
            >
              <svg
                className="w-4 h-4 mr-1"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 4v16m8-8H4"
                />
              </svg>
              Agregar
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-700/50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                    Descripcion
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase w-24">
                    Cant.
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase w-36">
                    Costo Unit.
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase w-36">
                    Subtotal
                  </th>
                  <th className="px-2 py-3 w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {items.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        value={item.descripcion}
                        onChange={(e) =>
                          updateItem(idx, "descripcion", e.target.value)
                        }
                        placeholder="Descripcion del concepto"
                        className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 dark:text-white focus:ring-blue-500 focus:border-blue-500"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        min={1}
                        value={item.cantidad}
                        onChange={(e) =>
                          updateItem(
                            idx,
                            "cantidad",
                            Math.max(1, parseInt(e.target.value) || 1)
                          )
                        }
                        className="w-full px-2 py-1.5 text-sm text-right border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 dark:text-white focus:ring-blue-500 focus:border-blue-500"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="relative">
                        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-500 text-sm">
                          $
                        </span>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={item.costo_unitario || ""}
                          onChange={(e) =>
                            updateItem(
                              idx,
                              "costo_unitario",
                              Math.max(0, parseFloat(e.target.value) || 0)
                            )
                          }
                          className="w-full pl-6 pr-2 py-1.5 text-sm text-right border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 dark:text-white focus:ring-blue-500 focus:border-blue-500"
                        />
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-medium text-gray-900 dark:text-white">
                      {formatCurrency(item.costo_unitario * item.cantidad)}
                    </td>
                    <td className="px-2 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => removeItem(idx)}
                        disabled={items.length <= 1}
                        className="text-red-500 hover:text-red-700 disabled:opacity-30 disabled:cursor-not-allowed p-1"
                      >
                        <svg
                          className="w-5 h-5"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                          />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-gray-50 dark:bg-gray-700/50">
                <tr>
                  <td
                    colSpan={3}
                    className="px-4 py-4 text-right font-bold text-gray-900 dark:text-white"
                  >
                    Total
                  </td>
                  <td className="px-4 py-4 text-right font-bold text-lg text-gray-900 dark:text-white">
                    {formatCurrency(total)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Payment plan */}
        <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6 space-y-4">
          <h3 className="text-lg font-medium text-gray-900 dark:text-white">
            Plan de Pagos
          </h3>

          <div className="flex items-end gap-3">
            <div>
              <label
                htmlFor="months"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
              >
                Meses
              </label>
              <input
                id="months"
                type="number"
                min={1}
                value={months}
                onChange={(e) => setMonths(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-24 px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-50 dark:bg-gray-700 dark:text-white focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <button
              type="button"
              onClick={generatePayments}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Generar Plan
            </button>
          </div>

          {pagos.length > 0 && (
            <div className="space-y-2 mt-4">
              {pagos.map((pago, idx) => (
                <div
                  key={idx}
                  className="flex flex-wrap items-center gap-2 bg-gray-50 dark:bg-gray-700/50 p-3 rounded-lg"
                >
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300 w-28 flex-shrink-0">
                    {pago.descripcion}
                  </span>
                  <input
                    type="date"
                    value={pago.fecha_vencimiento}
                    onChange={(e) =>
                      updatePago(idx, "fecha_vencimiento", e.target.value)
                    }
                    className="text-sm border border-gray-300 dark:border-gray-600 rounded px-2 py-1.5 bg-white dark:bg-gray-600 dark:text-white"
                  />
                  <div className="relative">
                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-500 text-sm">
                      $
                    </span>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={pago.monto}
                      onChange={(e) =>
                        updatePago(
                          idx,
                          "monto",
                          Math.max(0, parseFloat(e.target.value) || 0)
                        )
                      }
                      className="w-32 pl-6 pr-2 py-1.5 text-sm text-right border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-600 dark:text-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removePago(idx)}
                    className="text-red-500 hover:text-red-700 p-1 ml-auto"
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
              ))}
              <div className="text-right text-sm text-gray-500 dark:text-gray-400 pt-1">
                Suma de pagos:{" "}
                <span className="font-medium text-gray-900 dark:text-white">
                  {formatCurrency(pagos.reduce((s, p) => s + p.monto, 0))}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Submit */}
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => router.push("/presupuestos")}
            className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? "Guardando..." : "Guardar Presupuesto"}
          </button>
        </div>
      </form>
    </div>
  );
}
