"use client";

import { useState, useEffect, useCallback } from "react";
import { toast } from "@/lib/toast";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Doctor {
  id: string;
  nombre: string;
  apellidos: string;
}

interface Summary {
  totalCitas: number;
  completadas: number;
  cancelaciones: number;
  nuevosPacientes: number;
  ingresos: number;
  ingresoPorCita: number;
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

interface ChartData {
  appointmentsByDoctor: { doctor: string; count: number }[];
  revenueByMethod: { method: string; total: number }[];
  appointmentsByDay: { date: string; count: number }[];
}

interface Props {
  doctors: Doctor[];
  userRole: string;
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

function formatDate(dateStr: string): string {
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

export function ReportesClient({ doctors, userRole }: Props) {
  // Filters
  const [preset, setPreset] = useState<DatePreset>("mes");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [doctorId, setDoctorId] = useState("");

  // Data
  const [summary, setSummary] = useState<Summary | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [txPage, setTxPage] = useState(1);
  const [txTotal, setTxTotal] = useState(0);
  const [txTotalPages, setTxTotalPages] = useState(1);
  const [charts, setCharts] = useState<ChartData | null>(null);

  // Loading
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [loadingTx, setLoadingTx] = useState(false);
  const [loadingCharts, setLoadingCharts] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Initialize date range
  useEffect(() => {
    const range = getPresetRange("mes");
    setDateFrom(range.from);
    setDateTo(range.to);
  }, []);

  // Handle preset change
  function handlePresetChange(p: DatePreset) {
    setPreset(p);
    if (p !== "personalizado") {
      const range = getPresetRange(p);
      setDateFrom(range.from);
      setDateTo(range.to);
    }
  }

  // Build query params
  const buildParams = useCallback(
    (extra?: Record<string, string>) => {
      const params = new URLSearchParams({ from: dateFrom, to: dateTo });
      if (doctorId) params.set("doctor_id", doctorId);
      if (extra) {
        Object.entries(extra).forEach(([k, v]) => params.set(k, v));
      }
      return params.toString();
    },
    [dateFrom, dateTo, doctorId]
  );

  // Fetch summary
  const fetchSummary = useCallback(async () => {
    if (!dateFrom || !dateTo) return;
    setLoadingSummary(true);
    try {
      const res = await fetch(`/api/reports/summary?${buildParams()}`);
      if (!res.ok) throw new Error("Error al cargar resumen");
      const data = await res.json();
      setSummary(data);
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

  // Fetch charts
  const fetchCharts = useCallback(async () => {
    if (!dateFrom || !dateTo) return;
    setLoadingCharts(true);
    try {
      const res = await fetch(`/api/reports/charts?${buildParams()}`);
      if (!res.ok) throw new Error("Error al cargar graficos");
      const data = await res.json();
      setCharts(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error de red");
    } finally {
      setLoadingCharts(false);
    }
  }, [buildParams, dateFrom, dateTo]);

  // Load all data when filters change
  useEffect(() => {
    if (!dateFrom || !dateTo) return;
    fetchSummary();
    fetchTransactions(1);
    fetchCharts();
  }, [dateFrom, dateTo, doctorId, fetchSummary, fetchTransactions, fetchCharts]);

  // Export all transactions
  async function handleExport() {
    if (!dateFrom || !dateTo) return;
    setExporting(true);
    try {
      const res = await fetch(
        `/api/reports/transactions?${buildParams({ export: "true" })}`
      );
      if (!res.ok) throw new Error("Error al exportar");
      const json = await res.json();
      const rows = json.data as Transaction[];

      // Build CSV
      const headers = [
        "Fecha",
        "Paciente",
        "Concepto",
        "Saldo Anterior",
        "Cargo",
        "Abono",
        "Debe",
        "Metodo de Pago",
      ];
      const csvRows = [headers.join(",")];
      rows.forEach((r) => {
        csvRows.push(
          [
            formatDate(r.fecha),
            `"${r.paciente_nombre}"`,
            `"${r.concepto}"`,
            r.saldo_anterior.toFixed(2),
            r.cargo.toFixed(2),
            r.abono.toFixed(2),
            r.debe.toFixed(2),
            r.metodo_pago || "",
          ].join(",")
        );
      });

      const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `reporte_${dateFrom}_${dateTo}.csv`;
      link.click();
      URL.revokeObjectURL(url);

      toast.success("Exportado correctamente");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al exportar");
    } finally {
      setExporting(false);
    }
  }

  // =========================================================================
  // JSX
  // =========================================================================

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Reportes</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Resumen financiero y operativo
          </p>
        </div>
        <button
          onClick={handleExport}
          disabled={exporting || !transactions.length}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-green-600 hover:bg-green-700 rounded-lg transition-colors disabled:opacity-50"
        >
          {exporting ? (
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
          )}
          Exportar CSV
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4">
        <div className="flex flex-wrap gap-4 items-end">
          {/* Preset buttons */}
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

          {/* Date inputs (always visible for custom, display-only otherwise) */}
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

          {/* Doctor filter */}
          {doctors.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">
                Doctor
              </label>
              <select
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                className="px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 dark:text-white"
              >
                <option value="">Todos</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    Dr. {d.nombre} {d.apellidos?.split(" ")[0] || ""}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <SummaryCard
          label="Total citas"
          value={summary?.totalCitas ?? 0}
          format="number"
          loading={loadingSummary}
          color="blue"
        />
        <SummaryCard
          label="Nuevos pacientes"
          value={summary?.nuevosPacientes ?? 0}
          format="number"
          loading={loadingSummary}
          color="green"
        />
        <SummaryCard
          label="Cancelaciones"
          value={summary?.cancelaciones ?? 0}
          format="number"
          loading={loadingSummary}
          color="red"
        />
        <SummaryCard
          label="Ingresos"
          value={summary?.ingresos ?? 0}
          format="currency"
          loading={loadingSummary}
          color="emerald"
        />
        <SummaryCard
          label="Ingreso por cita"
          value={summary?.ingresoPorCita ?? 0}
          format="currency"
          loading={loadingSummary}
          color="indigo"
        />
      </div>

      {/* Transactions Table */}
      <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
        <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
            Transacciones
          </h2>
        </div>
        <div className="overflow-x-auto">
          {loadingTx ? (
            <div className="flex items-center justify-center h-32">
              <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : transactions.length === 0 ? (
            <div className="flex items-center justify-center h-32 text-sm text-gray-500 dark:text-gray-400">
              Sin transacciones en este periodo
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
                    Saldo ant.
                  </th>
                  <th className="px-4 py-2.5 text-right font-medium text-gray-500 dark:text-gray-400">
                    Cargo
                  </th>
                  <th className="px-4 py-2.5 text-right font-medium text-gray-500 dark:text-gray-400">
                    Abono
                  </th>
                  <th className="px-4 py-2.5 text-right font-medium text-gray-500 dark:text-gray-400">
                    Debe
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
                    <td className="px-4 py-2 text-right text-gray-600 dark:text-gray-300 tabular-nums">
                      {formatCurrency(tx.saldo_anterior)}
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
              {txTotal} transacciones total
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

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Appointments by Doctor */}
        <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">
            Citas por doctor
          </h3>
          {loadingCharts ? (
            <div className="flex items-center justify-center h-32">
              <div className="w-6 h-6 border-3 border-blue-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : charts?.appointmentsByDoctor.length ? (
            <HorizontalBarChart
              data={charts.appointmentsByDoctor.map((d) => ({
                label: d.doctor,
                value: d.count,
              }))}
              color="bg-blue-500"
            />
          ) : (
            <EmptyChart />
          )}
        </div>

        {/* Revenue by Payment Method */}
        <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">
            Ingresos por metodo de pago
          </h3>
          {loadingCharts ? (
            <div className="flex items-center justify-center h-32">
              <div className="w-6 h-6 border-3 border-blue-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : charts?.revenueByMethod.length ? (
            <div className="space-y-3">
              {(() => {
                const totalRevenue = charts.revenueByMethod.reduce(
                  (s, m) => s + m.total,
                  0
                );
                return charts.revenueByMethod.map((m) => {
                  const pct = totalRevenue > 0 ? (m.total / totalRevenue) * 100 : 0;
                  const color =
                    METHOD_COLORS[m.method] || "bg-gray-500";
                  return (
                    <div key={m.method}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-gray-700 dark:text-gray-300">
                          {METHOD_LABELS[m.method] || m.method}
                        </span>
                        <span className="font-medium text-gray-900 dark:text-white">
                          {formatCurrency(m.total)} ({pct.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="w-full h-4 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${color} transition-all duration-500`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          ) : (
            <EmptyChart />
          )}
        </div>

        {/* Appointments by Day (timeline) */}
        <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 lg:col-span-2">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">
            Citas por dia
          </h3>
          {loadingCharts ? (
            <div className="flex items-center justify-center h-32">
              <div className="w-6 h-6 border-3 border-blue-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : charts?.appointmentsByDay.length ? (
            <div className="flex items-end gap-1 h-40 overflow-x-auto pb-6 relative">
              {(() => {
                const maxCount = Math.max(
                  ...charts.appointmentsByDay.map((d) => d.count),
                  1
                );
                return charts.appointmentsByDay.map((d) => {
                  const height = (d.count / maxCount) * 100;
                  return (
                    <div
                      key={d.date}
                      className="flex flex-col items-center flex-shrink-0 group"
                      style={{ minWidth: "2rem" }}
                    >
                      <span className="text-[10px] text-gray-500 dark:text-gray-400 mb-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {d.count}
                      </span>
                      <div
                        className="w-5 bg-blue-500 rounded-t transition-all duration-300 hover:bg-blue-600"
                        style={{ height: `${Math.max(height, 4)}%` }}
                      />
                      <span className="text-[9px] text-gray-400 dark:text-gray-500 mt-1 transform -rotate-45 origin-top-left whitespace-nowrap">
                        {new Date(d.date + "T12:00:00").toLocaleDateString("es-MX", {
                          day: "2-digit",
                          month: "short",
                        })}
                      </span>
                    </div>
                  );
                });
              })()}
            </div>
          ) : (
            <EmptyChart />
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function SummaryCard({
  label,
  value,
  format,
  loading,
  color,
}: {
  label: string;
  value: number;
  format: "number" | "currency";
  loading: boolean;
  color: string;
}) {
  const colorMap: Record<string, string> = {
    blue: "border-blue-500 bg-blue-50 dark:bg-blue-900/20",
    green: "border-green-500 bg-green-50 dark:bg-green-900/20",
    red: "border-red-500 bg-red-50 dark:bg-red-900/20",
    emerald: "border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20",
    indigo: "border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20",
  };

  return (
    <div
      className={`rounded-lg border-l-4 p-4 ${colorMap[color] || colorMap.blue}`}
    >
      <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
        {label}
      </p>
      {loading ? (
        <div className="mt-2 h-7 w-20 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
      ) : (
        <p className="mt-1 text-xl font-bold text-gray-900 dark:text-white">
          {format === "currency" ? formatCurrency(value) : value.toLocaleString("es-MX")}
        </p>
      )}
    </div>
  );
}

function HorizontalBarChart({
  data,
  color,
}: {
  data: { label: string; value: number }[];
  color: string;
}) {
  const maxVal = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="space-y-3">
      {data.map((d) => {
        const pct = (d.value / maxVal) * 100;
        return (
          <div key={d.label}>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-gray-700 dark:text-gray-300 truncate mr-2">
                {d.label}
              </span>
              <span className="font-medium text-gray-900 dark:text-white flex-shrink-0">
                {d.value}
              </span>
            </div>
            <div className="w-full h-4 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${color} transition-all duration-500`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function EmptyChart() {
  return (
    <div className="flex items-center justify-center h-32 text-sm text-gray-400 dark:text-gray-500">
      Sin datos para este periodo
    </div>
  );
}
