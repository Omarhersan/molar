"use client";

import { useState, useEffect, useCallback } from "react";
import { toast } from "@/lib/toast";
import { PatientSearchInput } from "@/components/ui/PatientSearchInput";
import type { PatientResult } from "@/lib/patient-search";
import type { Role } from "@/config/permissions";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface PagoItem {
  concepto: string;
  cantidad: number;
  monto_unitario: number;
}

interface Transaction {
  id: string;
  paciente_id: string;
  paciente: { id: string; nombre: string; apellidos: string; expediente?: string } | null;
  tratamiento: { id: string; nombre: string } | null;
  usuario: { id: string; nombre: string; apellidos: string } | null;
  pago_items: PagoItem[];
  monto: number;
  metodo_pago: string;
  fecha: string;
  notas: string | null;
  requiere_factura: boolean;
  created_at: string;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface Treatment {
  id: string;
  nombre: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const MXN = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});

const METODO_LABELS: Record<string, string> = {
  efectivo: "Efectivo",
  tarjeta_credito: "Tarjeta de Crédito",
  tarjeta_debito: "Tarjeta de Débito",
  transferencia: "Transferencia",
};

function todayStr() {
  return new Date().toISOString().split("T")[0];
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface Props {
  userRole: Role;
  userId: string;
}

export function CajaClient({ userRole, userId }: Props) {
  // Filters
  const [fechaDesde, setFechaDesde] = useState(todayStr());
  const [fechaHasta, setFechaHasta] = useState(todayStr());

  // Data
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 50,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(false);

  // Payment modal
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentPatient, setPaymentPatient] = useState<PatientResult | null>(null);
  const [paymentTreatments, setPaymentTreatments] = useState<Treatment[]>([]);
  const [paymentForm, setPaymentForm] = useState({
    tratamiento_id: "",
    monto: "",
    metodo_pago: "efectivo",
    fecha: todayStr(),
    notas: "",
    requiere_factura: false,
  });
  const [paymentItems, setPaymentItems] = useState<PagoItem[]>([
    { concepto: "", cantidad: 1, monto_unitario: 0 },
  ]);
  const [submitting, setSubmitting] = useState(false);

  // Success modal
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [lastPayment, setLastPayment] = useState<{
    monto: number;
    metodo: string;
    paciente: string;
  } | null>(null);

  // Closure modal
  const [showClosureModal, setShowClosureModal] = useState(false);

  // ------- Data fetching -------

  const fetchTransactions = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          fecha_desde: fechaDesde,
          fecha_hasta: fechaHasta,
          page: String(page),
          limit: "50",
        });

        const res = await fetch(`/api/pagos?${params}`);
        if (!res.ok) throw new Error("Error al cargar pagos");

        const json = await res.json();
        setTransactions(json.data || []);
        setPagination(json.pagination || { page: 1, limit: 50, total: 0, totalPages: 0 });
      } catch {
        toast.error("Error al cargar transacciones");
      } finally {
        setLoading(false);
      }
    },
    [fechaDesde, fechaHasta]
  );

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  // ------- Payment patient treatments -------

  const fetchPatientTreatments = async (patientId: string) => {
    try {
      const res = await fetch(`/api/tratamientos?paciente_id=${patientId}`);
      if (res.ok) {
        const data = await res.json();
        setPaymentTreatments(data || []);
      }
    } catch {
      setPaymentTreatments([]);
    }
  };

  // ------- Payment modal handlers -------

  const openPaymentModal = () => {
    setPaymentPatient(null);
    setPaymentTreatments([]);
    setPaymentForm({
      tratamiento_id: "",
      monto: "",
      metodo_pago: "efectivo",
      fecha: todayStr(),
      notas: "",
      requiere_factura: false,
    });
    setPaymentItems([{ concepto: "", cantidad: 1, monto_unitario: 0 }]);
    setShowPaymentModal(true);
  };

  const handlePaymentPatientSelect = (patient: PatientResult) => {
    setPaymentPatient(patient);
    fetchPatientTreatments(patient.id);
  };

  const addPaymentItem = () => {
    setPaymentItems((prev) => [
      ...prev,
      { concepto: "", cantidad: 1, monto_unitario: 0 },
    ]);
  };

  const removePaymentItem = (index: number) => {
    setPaymentItems((prev) => prev.filter((_, i) => i !== index));
  };

  const updatePaymentItem = (
    index: number,
    field: keyof PagoItem,
    value: string | number
  ) => {
    setPaymentItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  };

  const computedTotal = paymentItems.reduce(
    (sum, item) => sum + Number(item.cantidad) * Number(item.monto_unitario),
    0
  );

  const handleSubmitPayment = async () => {
    if (!paymentPatient) {
      toast.error("Selecciona un paciente");
      return;
    }

    const monto = Number(paymentForm.monto) || computedTotal;
    if (monto <= 0) {
      toast.error("El monto debe ser mayor a 0");
      return;
    }

    setSubmitting(true);
    try {
      const validItems = paymentItems.filter(
        (item) => item.concepto.trim() && Number(item.monto_unitario) > 0
      );

      const res = await fetch("/api/pagos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paciente_id: paymentPatient.id,
          tratamiento_id: paymentForm.tratamiento_id || null,
          monto,
          metodo_pago: paymentForm.metodo_pago,
          fecha: paymentForm.fecha,
          notas: paymentForm.notas || null,
          requiere_factura: paymentForm.requiere_factura,
          items: validItems.length > 0 ? validItems : undefined,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Error al registrar pago");
      }

      setShowPaymentModal(false);
      setLastPayment({
        monto,
        metodo: METODO_LABELS[paymentForm.metodo_pago] || paymentForm.metodo_pago,
        paciente: `${paymentPatient.nombre} ${paymentPatient.apellidos}`,
      });
      setShowSuccessModal(true);
      fetchTransactions(pagination.page);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Error al registrar pago";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // ------- Closure summary -------

  const closureSummary = () => {
    const byMethod: Record<string, number> = {};
    for (const tx of transactions) {
      const key = tx.metodo_pago || "otro";
      byMethod[key] = (byMethod[key] || 0) + Number(tx.monto);
    }
    const grandTotal = Object.values(byMethod).reduce((s, v) => s + v, 0);
    return { byMethod, grandTotal };
  };

  // ------- Render -------

  // Suppress unused-var lint for userId — reserved for future per-user filtering
  void userId;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Caja
        </h1>
        <div className="flex gap-2">
          <button
            onClick={openPaymentModal}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium"
          >
            + Registrar Pago
          </button>
          <button
            onClick={() => setShowClosureModal(true)}
            className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 text-sm font-medium"
          >
            Cierre del Día
          </button>
        </div>
      </div>

      {/* Date Filters */}
      <div className="flex flex-col sm:flex-row gap-4 items-end">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Desde
          </label>
          <input
            type="date"
            value={fechaDesde}
            onChange={(e) => setFechaDesde(e.target.value)}
            className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Hasta
          </label>
          <input
            type="date"
            value={fechaHasta}
            onChange={(e) => setFechaHasta(e.target.value)}
            className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 dark:text-white"
          />
        </div>
        <button
          onClick={() => fetchTransactions(1)}
          className="px-4 py-2 bg-gray-100 dark:bg-gray-700 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 text-sm font-medium text-gray-700 dark:text-gray-200"
        >
          Filtrar
        </button>
      </div>

      {/* Transactions Table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-50 dark:bg-gray-700 text-gray-600 dark:text-gray-300 uppercase text-xs">
            <tr>
              <th className="px-4 py-3">Fecha</th>
              <th className="px-4 py-3">Paciente</th>
              <th className="px-4 py-3">Concepto</th>
              <th className="px-4 py-3 text-right">Abono</th>
              <th className="px-4 py-3">Método</th>
              <th className="px-4 py-3">Factura</th>
              <th className="px-4 py-3">Registró</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                  Cargando...
                </td>
              </tr>
            ) : transactions.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                  Sin transacciones para este rango
                </td>
              </tr>
            ) : (
              transactions.map((tx) => (
                <tr
                  key={tx.id}
                  className="hover:bg-gray-50 dark:hover:bg-gray-750"
                >
                  <td className="px-4 py-3 whitespace-nowrap">
                    {tx.fecha}
                  </td>
                  <td className="px-4 py-3">
                    {tx.paciente
                      ? `${tx.paciente.nombre} ${tx.paciente.apellidos}`
                      : "-"}
                    {tx.paciente?.expediente && (
                      <span className="ml-1 text-xs text-gray-400">
                        ({tx.paciente.expediente})
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {tx.pago_items && tx.pago_items.length > 0
                      ? tx.pago_items.map((i) => i.concepto).join(", ")
                      : tx.tratamiento?.nombre || tx.notas || "Pago"}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-green-600 dark:text-green-400">
                    {MXN.format(tx.monto)}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
                      {METODO_LABELS[tx.metodo_pago] || tx.metodo_pago}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    {tx.requiere_factura ? (
                      <span className="text-amber-500 font-bold text-xs">
                        FACT
                      </span>
                    ) : (
                      <span className="text-gray-300">-</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-500 text-xs">
                    {tx.usuario
                      ? `${tx.usuario.nombre} ${tx.usuario.apellidos}`
                      : "-"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex justify-between items-center text-sm text-gray-600 dark:text-gray-400">
          <span>
            Mostrando {(pagination.page - 1) * pagination.limit + 1}-
            {Math.min(pagination.page * pagination.limit, pagination.total)} de{" "}
            {pagination.total}
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => fetchTransactions(pagination.page - 1)}
              disabled={pagination.page <= 1}
              className="px-3 py-1 rounded border border-gray-300 dark:border-gray-600 disabled:opacity-50 hover:bg-gray-100 dark:hover:bg-gray-700"
            >
              Anterior
            </button>
            <button
              onClick={() => fetchTransactions(pagination.page + 1)}
              disabled={pagination.page >= pagination.totalPages}
              className="px-3 py-1 rounded border border-gray-300 dark:border-gray-600 disabled:opacity-50 hover:bg-gray-100 dark:hover:bg-gray-700"
            >
              Siguiente
            </button>
          </div>
        </div>
      )}

      {/* ======================= PAYMENT MODAL ======================= */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 m-4">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                Registrar Pago
              </h2>
              <button
                onClick={() => setShowPaymentModal(false)}
                className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
              >
                &times;
              </button>
            </div>

            {/* Patient search */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Paciente *
              </label>
              {paymentPatient ? (
                <div className="flex items-center gap-2 p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <span className="font-medium text-sm text-gray-900 dark:text-white">
                    {paymentPatient.nombre} {paymentPatient.apellidos}
                  </span>
                  {paymentPatient.expediente && (
                    <span className="text-xs text-gray-500">
                      Exp: {paymentPatient.expediente}
                    </span>
                  )}
                  <button
                    onClick={() => {
                      setPaymentPatient(null);
                      setPaymentTreatments([]);
                    }}
                    className="ml-auto text-xs text-red-500 hover:text-red-700"
                  >
                    Cambiar
                  </button>
                </div>
              ) : (
                <PatientSearchInput onSelect={handlePaymentPatientSelect} />
              )}
            </div>

            {/* Treatment select */}
            {paymentTreatments.length > 0 && (
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Tratamiento (opcional)
                </label>
                <select
                  value={paymentForm.tratamiento_id}
                  onChange={(e) =>
                    setPaymentForm((f) => ({
                      ...f,
                      tratamiento_id: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 dark:text-white"
                >
                  <option value="">-- Sin tratamiento --</option>
                  {paymentTreatments.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nombre}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Items */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Conceptos
              </label>
              <div className="space-y-2">
                {paymentItems.map((item, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <input
                      type="text"
                      placeholder="Concepto"
                      value={item.concepto}
                      onChange={(e) =>
                        updatePaymentItem(idx, "concepto", e.target.value)
                      }
                      className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 dark:text-white"
                    />
                    <input
                      type="number"
                      placeholder="Cant."
                      value={item.cantidad}
                      min={1}
                      onChange={(e) =>
                        updatePaymentItem(
                          idx,
                          "cantidad",
                          parseInt(e.target.value) || 1
                        )
                      }
                      className="w-20 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 dark:text-white text-center"
                    />
                    <input
                      type="number"
                      placeholder="$ Unitario"
                      value={item.monto_unitario || ""}
                      min={0}
                      step="0.01"
                      onChange={(e) =>
                        updatePaymentItem(
                          idx,
                          "monto_unitario",
                          parseFloat(e.target.value) || 0
                        )
                      }
                      className="w-28 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 dark:text-white text-right"
                    />
                    {paymentItems.length > 1 && (
                      <button
                        onClick={() => removePaymentItem(idx)}
                        className="text-red-500 hover:text-red-700 text-lg leading-none px-1"
                      >
                        &times;
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <button
                onClick={addPaymentItem}
                className="mt-2 text-sm text-blue-600 hover:text-blue-800"
              >
                + Agregar concepto
              </button>
              {computedTotal > 0 && (
                <p className="mt-1 text-sm text-gray-500">
                  Subtotal: {MXN.format(computedTotal)}
                </p>
              )}
            </div>

            {/* Amount */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Monto total *
              </label>
              <input
                type="number"
                value={paymentForm.monto}
                min={0}
                step="0.01"
                placeholder={
                  computedTotal > 0
                    ? `Auto: ${MXN.format(computedTotal)}`
                    : "0.00"
                }
                onChange={(e) =>
                  setPaymentForm((f) => ({ ...f, monto: e.target.value }))
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 dark:text-white"
              />
              {!paymentForm.monto && computedTotal > 0 && (
                <p className="text-xs text-gray-400 mt-1">
                  Se usará el subtotal de conceptos: {MXN.format(computedTotal)}
                </p>
              )}
            </div>

            {/* Payment method */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Método de pago *
              </label>
              <select
                value={paymentForm.metodo_pago}
                onChange={(e) =>
                  setPaymentForm((f) => ({
                    ...f,
                    metodo_pago: e.target.value,
                  }))
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 dark:text-white"
              >
                <option value="efectivo">Efectivo</option>
                <option value="tarjeta_credito">Tarjeta de Crédito</option>
                <option value="tarjeta_debito">Tarjeta de Débito</option>
                <option value="transferencia">Transferencia</option>
              </select>
            </div>

            {/* Date */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Fecha
              </label>
              <input
                type="date"
                value={paymentForm.fecha}
                onChange={(e) =>
                  setPaymentForm((f) => ({ ...f, fecha: e.target.value }))
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 dark:text-white"
              />
            </div>

            {/* Notes */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Notas
              </label>
              <textarea
                value={paymentForm.notas}
                onChange={(e) =>
                  setPaymentForm((f) => ({ ...f, notas: e.target.value }))
                }
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 dark:text-white resize-none"
              />
            </div>

            {/* Invoice checkbox */}
            <div className="mb-6">
              <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                <input
                  type="checkbox"
                  checked={paymentForm.requiere_factura}
                  onChange={(e) =>
                    setPaymentForm((f) => ({
                      ...f,
                      requiere_factura: e.target.checked,
                    }))
                  }
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                Requiere factura
              </label>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowPaymentModal(false)}
                className="px-4 py-2 text-sm text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                Cancelar
              </button>
              <button
                onClick={handleSubmitPayment}
                disabled={submitting || !paymentPatient}
                className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 font-medium"
              >
                {submitting ? "Registrando..." : "Registrar Pago"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================= SUCCESS MODAL ======================= */}
      {showSuccessModal && lastPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl w-full max-w-md p-6 m-4 text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <svg
                className="w-8 h-8 text-green-600"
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
            </div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
              Pago Registrado
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
              Paciente: <strong>{lastPayment.paciente}</strong>
            </p>
            <p className="text-2xl font-bold text-green-600 mb-1">
              {MXN.format(lastPayment.monto)}
            </p>
            <p className="text-sm text-gray-500 mb-6">{lastPayment.metodo}</p>
            <button
              onClick={() => setShowSuccessModal(false)}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium"
            >
              Aceptar
            </button>
          </div>
        </div>
      )}

      {/* ======================= CLOSURE MODAL ======================= */}
      {showClosureModal && (() => {
        const { byMethod, grandTotal } = closureSummary();
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl w-full max-w-md p-6 m-4">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                  Cierre del Día
                </h2>
                <button
                  onClick={() => setShowClosureModal(false)}
                  className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
                >
                  &times;
                </button>
              </div>

              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                {fechaDesde === fechaHasta
                  ? `Resumen del ${fechaDesde}`
                  : `Resumen del ${fechaDesde} al ${fechaHasta}`}
              </p>

              <div className="space-y-3 mb-6">
                {Object.entries(byMethod).map(([method, total]) => (
                  <div
                    key={method}
                    className="flex justify-between items-center py-2 border-b border-gray-200 dark:border-gray-700"
                  >
                    <span className="text-sm text-gray-700 dark:text-gray-300">
                      {METODO_LABELS[method] || method}
                    </span>
                    <span className="font-medium text-sm text-gray-900 dark:text-white">
                      {MXN.format(total)}
                    </span>
                  </div>
                ))}
                {Object.keys(byMethod).length === 0 && (
                  <p className="text-sm text-gray-400 text-center py-4">
                    Sin transacciones
                  </p>
                )}
              </div>

              <div className="flex justify-between items-center pt-4 border-t-2 border-gray-300 dark:border-gray-600">
                <span className="text-lg font-bold text-gray-900 dark:text-white">
                  Total
                </span>
                <span className="text-lg font-bold text-green-600">
                  {MXN.format(grandTotal)}
                </span>
              </div>

              <p className="text-xs text-gray-400 mt-2 text-center">
                {transactions.length} transacciones
              </p>

              <div className="mt-6 flex justify-end">
                <button
                  onClick={() => setShowClosureModal(false)}
                  className="px-4 py-2 bg-gray-100 dark:bg-gray-700 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 text-sm font-medium text-gray-700 dark:text-gray-200"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
