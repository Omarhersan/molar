"use client";

import { useState, useEffect, useCallback } from "react";
import { toast } from "@/lib/toast";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface FinancialSummary {
  totalIngresos: number;
  porMetodo: { method: string; total: number }[];
  facturasPendientes: number;
}

interface Transaction {
  paciente_id: string;
  paciente_nombre: string;
  concepto: string;
  saldo_anterior: number;
  cargo: number;
  abono: number;
  debe: number;
  metodo_pago: string;
  fecha: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type DatePreset = "hoy" | "semana" | "mes" | "personalizado";

function getPresetRange(preset: DatePreset): { from: string; to: string } {
  const today = new Date();
  const fmt = (d: Date) => d.toISOString().split("T")[0];

  switch (preset) {
    case "hoy":
      return { from: fmt(today), to: fmt(today) };
    case "semana": {
      const start = new Date(today);
      start.setDate(today.getDate() - today.getDay());
      return { from: fmt(start), to: fmt(today) };
    }
    case "mes": {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      return { from: fmt(start), to: fmt(today) };
    }
    default:
      return { from: fmt(today), to: fmt(today) };
  }
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: 2,
  }).format(amount);
}

function formatDateTime(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleDateString("es-MX", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateStr;
  }
}

const METHOD_LABELS: Record<string, string> = {
  efectivo: "Efectivo",
  tarjeta: "Tarjeta",
  transferencia: "Transferencia",
  cheque: "Cheque",
};

const METHOD_COLORS: Record<string, string> = {
  efectivo: "bg-green-500",
  tarjeta: "bg-blue-500",
  transferencia: "bg-purple-500",
  cheque: "bg-amber-500",
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ContadorClient() {
  // Filters
  const [preset, setPreset] = useState<DatePreset>("mes");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // Data
  const [summary, setSummary] = useState<FinancialSummary | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [txPage, setTxPage] = useState(1);
  const [txTotal, setTxTotal] = useState(0);
  const [txTotalPages, setTxTotalPages] = useState(1);

  // Loading
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [loadingTx, setLoadingTx] = useState(false);

  // Initialize date range
  useEffect(() => {
    const range = getPresetRange("mes");
    setDateFrom(range.from);
    setDateTo(range.to);
  }, []);

  function handlePresetChange(p: DatePreset) {
    setPreset(p);
    if (p !== "personalizado") {
      const range = getPresetRange(p);
      setDateFrom(range.from);
      setDateTo(range.to);
    }
  }

  const buildParams = useCallback(
    (extra?: Record<string, string>) => {
      const params = new URLSearchParams({ from: dateFrom, to: dateTo });
      if (extra) {
        Object.entries(extra).forEach(([k, v]) => params.set(k, v));
      }
      return params.toString();
    },
    [dateFrom, dateTo]
  );

  // Fetch financial summary from reports + charts endpoints
  const fetchSummary = useCallback(async () => {
    if (!dateFrom || !dateTo) return;
    setLoadingSummary(true);
    try {
      const [summaryRes, chartsRes] = await Promise.all([
        fetch(`/api/reports/summary?${buildParams()}`),
        fetch(`/api/reports/charts?${buildParams()}`),
      ]);

      if (!summaryRes.ok || !chartsRes.ok) throw new Error("Error al cargar datos");

      const summaryData = await summaryRes.json();
      const chartsData = await chartsRes.json();

      setSummary({
        totalIngresos: summaryData.ingresos || 0,
        porMetodo: (chartsData.revenueByMethod || []) as { method: string; total: number }[],
        facturasPendientes: 0, // Would come from a facturacion table if exists
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error de red");
    } finally {
      setLoadingSummary(false);
    }
  }, [buildParams, dateFrom, dateTo]);

  // Fetch transactions
  const fetchTransactions = useCallback(
    async (page: number) => {
      if (!dateFrom || !dateTo) return;
      setLoadingTx(true);
      try {
        const res = await fetch(
          `/api/reports/transactions?${buildParams({ page: String(page), limit: "25" })}`
        );
        if (!res.ok) throw new Error("Error al cargar transacciones");
        const json = await res.json();
        setTransactions(json.data || []);
        setTxPage(json.page || 1);
        setTxTotal(json.total || 0);
        setTxTotalPages(json.totalPages || 1);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Error de red");
      } finally {
        setLoadingTx(false);
      }
    },
    [buildParams, dateFrom, dateTo]
  );

  // Load data on filter change
  useEffect(() => {
    if (!dateFrom || !dateTo) return;
    fetchSummary();
    fetchTransactions(1);
  }, [dateFrom, dateTo, fetchSummary, fetchTransactions]);

  // =========================================================================
  // JSX
  // =========================================================================

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Contabilidad</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Resumen financiero
        </p>
      </div>

      {/* Date Filters */}
      <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4">
        <div className="flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">
              Periodo
            </label>
            <div className="flex gap-1">
              {(
                [
                  ["hoy", "Hoy"],
                  ["semana", "Esta semana"],
                  ["mes", "Este mes"],
                  ["personalizado", "Personalizado"],
                ] as [DatePreset, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => handlePresetChange(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                    preset === key
                      ? "bg-blue-600 text-white"
                      : "bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">
              Desde
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setPreset("personalizado");
                setDateFrom(e.target.value);
              }}
              className="px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">
              Hasta
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setPreset("personalizado");
                setDateTo(e.target.value);
              }}
              className="px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 dark:text-white"
            />
          </div>
        </div>
      </div>

      {/* Financial Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Total Revenue */}
        <div className="rounded-lg border-l-4 border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20 p-4">
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
            Total ingresos
          </p>
          {loadingSummary ? (
            <div className="mt-2 h-7 w-24 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
          ) : (
            <p className="mt-1 text-2xl font-bold text-gray-900 dark:text-white">
              {formatCurrency(summary?.totalIngresos ?? 0)}
            </p>
          )}
        </div>

        {/* Revenue by Method breakdown */}
        <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4">
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">
            Desglose por metodo
          </p>
          {loadingSummary ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-4 w-full bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
              ))}
            </div>
          ) : summary?.porMetodo.length ? (
            <div className="space-y-2">
              {summary.porMetodo.map((m) => (
                <div key={m.method} className="flex justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-3 h-3 rounded-full ${
                        METHOD_COLORS[m.method] || "bg-gray-500"
                      }`}
                    />
                    <span className="text-gray-700 dark:text-gray-300">
                      {METHOD_LABELS[m.method] || m.method}
                    </span>
                  </div>
                  <span className="font-medium text-gray-900 dark:text-white">
                    {formatCurrency(m.total)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-400 dark:text-gray-500">Sin datos</p>
          )}
        </div>

        {/* Pending invoices */}
        <div className="rounded-lg border-l-4 border-amber-500 bg-amber-50 dark:bg-amber-900/20 p-4">
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
            Facturas pendientes
          </p>
          {loadingSummary ? (
            <div className="mt-2 h-7 w-12 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
          ) : (
            <p className="mt-1 text-2xl font-bold text-gray-900 dark:text-white">
              {summary?.facturasPendientes ?? 0}
            </p>
          )}
        </div>
      </div>

      {/* Transactions Table */}
      <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
        <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
            Movimientos financieros
          </h2>
        </div>
        <div className="overflow-x-auto">
          {loadingTx ? (
            <div className="flex items-center justify-center h-32">
              <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : transactions.length === 0 ? (
            <div className="flex items-center justify-center h-32 text-sm text-gray-500 dark:text-gray-400">
              Sin movimientos en este periodo
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700/50">
                <tr>
                  <th className="px-4 py-2.5 text-left font-medium text-gray-500 dark:text-gray-400">
                    Fecha
                  </th>
                  <th className="px-4 py-2.5 text-left font-medium text-gray-500 dark:text-gray-400">
                    Paciente
                  </th>
                  <th className="px-4 py-2.5 text-left font-medium text-gray-500 dark:text-gray-400">
                    Concepto
                  </th>
                  <th className="px-4 py-2.5 text-right font-medium text-gray-500 dark:text-gray-400">
                    Cargo
                  </th>
                  <th className="px-4 py-2.5 text-right font-medium text-gray-500 dark:text-gray-400">
                    Abono
                  </th>
                  <th className="px-4 py-2.5 text-right font-medium text-gray-500 dark:text-gray-400">
                    Saldo
                  </th>
                  <th className="px-4 py-2.5 text-left font-medium text-gray-500 dark:text-gray-400">
                    Metodo
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {transactions.map((tx, i) => (
                  <tr
                    key={`${tx.paciente_id}-${tx.fecha}-${i}`}
                    className="hover:bg-gray-50 dark:hover:bg-gray-700/50"
                  >
                    <td className="px-4 py-2 text-gray-600 dark:text-gray-300 whitespace-nowrap">
                      {formatDateTime(tx.fecha)}
                    </td>
                    <td className="px-4 py-2 font-medium text-gray-900 dark:text-white">
                      {tx.paciente_nombre}
                    </td>
                    <td className="px-4 py-2 text-gray-600 dark:text-gray-300">
                      {tx.concepto}
                    </td>
                    <td className="px-4 py-2 text-right text-red-600 dark:text-red-400 tabular-nums">
                      {tx.cargo > 0 ? formatCurrency(tx.cargo) : "-"}
                    </td>
                    <td className="px-4 py-2 text-right text-green-600 dark:text-green-400 tabular-nums">
                      {tx.abono > 0 ? formatCurrency(tx.abono) : "-"}
                    </td>
                    <td className="px-4 py-2 text-right font-medium text-gray-900 dark:text-white tabular-nums">
                      {formatCurrency(tx.debe)}
                    </td>
                    <td className="px-4 py-2 text-gray-600 dark:text-gray-300">
                      {METHOD_LABELS[tx.metodo_pago] || tx.metodo_pago || "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        {txTotal > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 dark:border-gray-700 text-sm">
            <span className="text-gray-500 dark:text-gray-400">
              {txTotal} movimientos total
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => fetchTransactions(txPage - 1)}
                disabled={txPage <= 1}
                className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Anterior
              </button>
              <span className="flex items-center px-3 text-gray-600 dark:text-gray-400">
                {txPage} / {txTotalPages}
              </span>
              <button
                onClick={() => fetchTransactions(txPage + 1)}
                disabled={txPage >= txTotalPages}
                className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
