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
      return "bg-ok-soft text-ok-text";
    case "rechazado":
      return "bg-err-soft text-err";
    default:
      return "bg-warn-soft text-warn-text";
  }
}

function getPagoStatusBadge(estado: string) {
  return estado === "pagado"
    ? "bg-ok-soft text-ok-text"
    : "bg-surface-inset text-txt";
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
        className="inline-flex items-center text-sm text-txt-2 hover:text-txt"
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
      <div className="bg-surface shadow rounded-lg p-6 flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
        <div>
          <h1 className="text-2xl font-bold text-txt">
            {presupuesto.titulo}
          </h1>
          <p className="text-sm text-txt-2 mt-1">
            Paciente:{" "}
            <span className="font-medium text-txt">
              {pacienteName}
            </span>
          </p>
          <p className="text-sm text-txt-2">
            Fecha:{" "}
            {new Date(presupuesto.created_at).toLocaleDateString("es-MX")}
          </p>
          <p className="text-lg font-bold text-txt mt-2">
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
            <span className="text-xs text-brand">
              Vinculado a tratamiento
            </span>
          )}
        </div>
      </div>

      {/* Items table */}
      <div className="bg-surface shadow rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-bdr">
          <h3 className="text-lg font-medium text-txt">
            Detalles del Presupuesto
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-bdr-subtle">
            <thead className="bg-surface-inset">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-txt-2 uppercase">
                  Descripcion
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-txt-2 uppercase">
                  Cant.
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-txt-2 uppercase">
                  Costo Unit.
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-txt-2 uppercase">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-bdr-subtle">
              {presupuesto.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-6 py-4 text-sm text-txt">
                    {item.descripcion}
                  </td>
                  <td className="px-6 py-4 text-sm text-txt text-right">
                    {item.cantidad}
                  </td>
                  <td className="px-6 py-4 text-sm text-txt text-right">
                    {formatCurrency(item.costo_unitario)}
                  </td>
                  <td className="px-6 py-4 text-sm text-txt text-right font-medium">
                    {formatCurrency(item.costo_unitario * item.cantidad)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-surface-inset">
              <tr>
                <td
                  colSpan={3}
                  className="px-6 py-4 text-right font-bold text-txt"
                >
                  Total Global
                </td>
                <td className="px-6 py-4 text-right font-bold text-txt text-lg">
                  {formatCurrency(presupuesto.monto_total)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Payment plan */}
      <div className="bg-surface shadow rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-bdr">
          <h3 className="text-lg font-medium text-txt">
            Plan de Pagos
          </h3>
        </div>
        <div className="p-6">
          {presupuesto.pagos.length === 0 ? (
            <p className="text-sm text-txt-2">
              No hay plan de pagos definido.
            </p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {presupuesto.pagos.map((pago) => (
                <div
                  key={pago.id}
                  className="border border-bdr rounded-lg p-4 flex flex-col justify-between"
                >
                  <div>
                    <p className="font-medium text-txt">
                      {pago.descripcion}
                    </p>
                    <p className="text-sm text-txt-2">
                      {pago.estado === "pagado" ? "Pagado:" : "Vence:"}{" "}
                      {new Date(
                        pago.estado === "pagado" && pago.fecha_pago
                          ? pago.fecha_pago
                          : pago.fecha_vencimiento
                      ).toLocaleDateString("es-MX")}
                    </p>
                  </div>
                  <div className="mt-4 flex justify-between items-end">
                    <span className="text-lg font-bold text-txt">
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
        <div className="bg-surface shadow rounded-lg p-6">
          <h3 className="text-lg font-medium text-txt mb-4">
            Aprobar Presupuesto
          </h3>
          <p className="mb-4 text-sm text-txt-2">
            Al aprobar se generaran cargos por el total del presupuesto en la
            cuenta del paciente, y se vinculara a un tratamiento para
            seguimiento clinico.
          </p>

          <div className="border border-bdr rounded-md max-h-60 overflow-y-auto">
            {/* Option: Create New Treatment */}
            <label className="flex items-center p-3 border-b border-bdr-subtle hover:bg-hover cursor-pointer transition-colors bg-brand-soft">
              <input
                name="treatment_option"
                type="radio"
                value="new"
                checked={selectedTreatmentOption === "new"}
                onChange={() => setSelectedTreatmentOption("new")}
                className="focus:ring-focus h-4 w-4 text-brand border-bdr-strong"
              />
              <div className="ml-3">
                <span className="block text-sm font-medium text-brand">
                  Crear Nuevo Tratamiento
                </span>
                <span className="block text-xs text-brand">
                  Se creara un tratamiento automatico para este presupuesto.
                </span>
              </div>
            </label>

            {/* Existing Treatments */}
            {tratamientos.map((t) => (
              <label
                key={t.id}
                className="flex items-center p-3 border-b border-bdr-subtle hover:bg-hover cursor-pointer last:border-0 transition-colors"
              >
                <input
                  name="treatment_option"
                  type="radio"
                  value={t.id}
                  checked={selectedTreatmentOption === t.id}
                  onChange={() => setSelectedTreatmentOption(t.id)}
                  className="focus:ring-focus h-4 w-4 text-brand border-bdr-strong"
                />
                <div className="ml-3">
                  <span className="block text-sm font-medium text-txt">
                    {t.nombre || "Tratamiento sin titulo"}
                  </span>
                  <span className="block text-xs text-txt-2">
                    Creado el{" "}
                    {new Date(t.created_at).toLocaleDateString("es-MX")}
                    {t.estado === "terminado" && (
                      <span className="bg-surface-inset text-txt px-1.5 py-0.5 rounded ml-2">
                        Terminado
                      </span>
                    )}
                  </span>
                </div>
              </label>
            ))}
          </div>

          <div className="flex gap-3 pt-4 mt-4 border-t border-bdr">
            <button
              type="button"
              onClick={handleReject}
              disabled={processing}
              className="px-4 py-2 border border-red-300 text-err rounded-md hover:bg-err-soft focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50"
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
