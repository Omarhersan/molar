"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/lib/toast";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface PresupuestoItem {
  id: string;
  descripcion: string;
  cantidad: number;
  costo_unitario: number;
}

interface PresupuestoPago {
  id: string;
  descripcion: string;
  fecha_vencimiento: string;
  fecha_pago?: string | null;
  monto: number;
  estado: string;
}

interface Presupuesto {
  id: string;
  titulo: string;
  estado: string;
  created_at: string;
  monto_total: number;
  paciente_id: string;
  tratamiento_id?: string | null;
  paciente: { id: string; nombre: string; apellidos: string } | null;
  items: PresupuestoItem[];
  pagos: PresupuestoPago[];
}

interface Tratamiento {
  id: string;
  nombre: string | null;
  created_at: string;
  estado: string;
}

interface Props {
  presupuesto: Presupuesto;
  tratamientos: Tratamiento[];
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

function getStatusBadge(estado: string) {
  switch (estado) {
    case "aprobado":
      return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400";
    case "rechazado":
      return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400";
    default:
      return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400";
  }
}

function getPagoStatusBadge(estado: string) {
  return estado === "pagado"
    ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
    : "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300";
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function PresupuestoDetailClient({ presupuesto, tratamientos }: Props) {
  const router = useRouter();
  const [selectedTreatmentOption, setSelectedTreatmentOption] = useState<string>(
    presupuesto.tratamiento_id || "new"
  );
  const [processing, setProcessing] = useState(false);

  const pacienteName = presupuesto.paciente
    ? `${presupuesto.paciente.nombre} ${presupuesto.paciente.apellidos}`
    : "Sin paciente";

  // ── Approve ─────────────────────────────────────────────────────
  async function handleApprove() {
    setProcessing(true);
    try {
      const createNew = selectedTreatmentOption === "new";
      const payload = {
        action: "approve",
        create_treatment: createNew,
        new_treatment_title: "Plan del Presupuesto",
        tratamiento_id: createNew ? null : selectedTreatmentOption,
      };

      const res = await fetch(`/api/presupuestos/${presupuesto.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (res.ok) {
        toast.success("Presupuesto aprobado");
        router.refresh();
      } else {
        toast.error(data.error || "Error al aprobar presupuesto");
      }
    } catch {
      toast.error("Error de conexion");
    } finally {
      setProcessing(false);
    }
  }

  // ── Reject ──────────────────────────────────────────────────────
  async function handleReject() {
    if (!confirm("Estas seguro de rechazar este presupuesto?")) return;

    setProcessing(true);
    try {
      const res = await fetch(`/api/presupuestos/${presupuesto.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: "rechazado" }),
      });

      if (res.ok) {
        toast.success("Presupuesto rechazado");
        router.refresh();
      } else {
        toast.error("Error al rechazar");
      }
    } catch {
      toast.error("Error de conexion");
    } finally {
      setProcessing(false);
    }
  }

  // ── Render ──────────────────────────────────────────────────────
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Back button */}
      <button
        onClick={() => router.push("/presupuestos")}
        className="inline-flex items-center text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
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
            d="M15 19l-7-7 7-7"
          />
        </svg>
        Volver a presupuestos
      </button>

      {/* Header / Status */}
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6 flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            {presupuesto.titulo}
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Paciente:{" "}
            <span className="font-medium text-gray-900 dark:text-white">
              {pacienteName}
            </span>
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Fecha:{" "}
            {new Date(presupuesto.created_at).toLocaleDateString("es-MX")}
          </p>
          <p className="text-lg font-bold text-gray-900 dark:text-white mt-2">
            {formatCurrency(presupuesto.monto_total)}
          </p>
        </div>
        <div className="flex flex-col items-start sm:items-end gap-2">
          <span
            className={`px-3 py-1 rounded-full text-sm font-semibold ${getStatusBadge(presupuesto.estado)}`}
          >
            {presupuesto.estado.charAt(0).toUpperCase() +
              presupuesto.estado.slice(1)}
          </span>
          {presupuesto.tratamiento_id && (
            <span className="text-xs text-blue-600 dark:text-blue-400">
              Vinculado a tratamiento
            </span>
          )}
        </div>
      </div>

      {/* Items table */}
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-medium text-gray-900 dark:text-white">
            Detalles del Presupuesto
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-700/50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                  Descripcion
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                  Cant.
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                  Costo Unit.
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {presupuesto.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-6 py-4 text-sm text-gray-900 dark:text-white">
                    {item.descripcion}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-900 dark:text-white text-right">
                    {item.cantidad}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-900 dark:text-white text-right">
                    {formatCurrency(item.costo_unitario)}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-900 dark:text-white text-right font-medium">
                    {formatCurrency(item.costo_unitario * item.cantidad)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-gray-50 dark:bg-gray-700/50">
              <tr>
                <td
                  colSpan={3}
                  className="px-6 py-4 text-right font-bold text-gray-900 dark:text-white"
                >
                  Total Global
                </td>
                <td className="px-6 py-4 text-right font-bold text-gray-900 dark:text-white text-lg">
                  {formatCurrency(presupuesto.monto_total)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Payment plan */}
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-medium text-gray-900 dark:text-white">
            Plan de Pagos
          </h3>
        </div>
        <div className="p-6">
          {presupuesto.pagos.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              No hay plan de pagos definido.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {presupuesto.pagos.map((pago) => (
                <div
                  key={pago.id}
                  className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 flex flex-col justify-between"
                >
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">
                      {pago.descripcion}
                    </p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {pago.estado === "pagado" ? "Pagado:" : "Vence:"}{" "}
                      {new Date(
                        pago.estado === "pagado" && pago.fecha_pago
                          ? pago.fecha_pago
                          : pago.fecha_vencimiento
                      ).toLocaleDateString("es-MX")}
                    </p>
                  </div>
                  <div className="mt-4 flex justify-between items-end">
                    <span className="text-lg font-bold text-gray-900 dark:text-white">
                      {formatCurrency(pago.monto)}
                    </span>
                    <span
                      className={`text-xs px-2 py-1 rounded-full ${getPagoStatusBadge(pago.estado)}`}
                    >
                      {pago.estado.charAt(0).toUpperCase() +
                        pago.estado.slice(1)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Approval actions (only if borrador) */}
      {presupuesto.estado === "borrador" && (
        <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
            Aprobar Presupuesto
          </h3>
          <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">
            Al aprobar se generaran cargos por el total del presupuesto en la
            cuenta del paciente, y se vinculara a un tratamiento para
            seguimiento clinico.
          </p>

          <div className="border border-gray-200 dark:border-gray-700 rounded-md max-h-60 overflow-y-auto">
            {/* Option: Create New Treatment */}
            <label className="flex items-center p-3 border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer transition-colors bg-blue-50/50 dark:bg-blue-900/10">
              <input
                name="treatment_option"
                type="radio"
                value="new"
                checked={selectedTreatmentOption === "new"}
                onChange={() => setSelectedTreatmentOption("new")}
                className="focus:ring-blue-500 h-4 w-4 text-blue-600 border-gray-300"
              />
              <div className="ml-3">
                <span className="block text-sm font-medium text-blue-700 dark:text-blue-300">
                  Crear Nuevo Tratamiento
                </span>
                <span className="block text-xs text-blue-500 dark:text-blue-400">
                  Se creara un tratamiento automatico para este presupuesto.
                </span>
              </div>
            </label>

            {/* Existing Treatments */}
            {tratamientos.map((t) => (
              <label
                key={t.id}
                className="flex items-center p-3 border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer last:border-0 transition-colors"
              >
                <input
                  name="treatment_option"
                  type="radio"
                  value={t.id}
                  checked={selectedTreatmentOption === t.id}
                  onChange={() => setSelectedTreatmentOption(t.id)}
                  className="focus:ring-blue-500 h-4 w-4 text-blue-600 border-gray-300"
                />
                <div className="ml-3">
                  <span className="block text-sm font-medium text-gray-900 dark:text-white">
                    {t.nombre || "Tratamiento sin titulo"}
                  </span>
                  <span className="block text-xs text-gray-500 dark:text-gray-400">
                    Creado el{" "}
                    {new Date(t.created_at).toLocaleDateString("es-MX")}
                    {t.estado === "terminado" && (
                      <span className="bg-gray-100 text-gray-700 px-1.5 py-0.5 rounded ml-2">
                        Terminado
                      </span>
                    )}
                  </span>
                </div>
              </label>
            ))}
          </div>

          <div className="flex gap-3 pt-4 mt-4 border-t border-gray-200 dark:border-gray-700">
            <button
              type="button"
              onClick={handleReject}
              disabled={processing}
              className="px-4 py-2 border border-red-300 text-red-700 rounded-md hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50"
            >
              Rechazar
            </button>
            <button
              type="button"
              onClick={handleApprove}
              disabled={processing}
              className="px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50"
            >
              {processing ? "Procesando..." : "Aprobar y Vincular"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
