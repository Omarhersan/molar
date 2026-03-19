"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/lib/toast";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Presupuesto {
  id: string;
  titulo: string;
  monto_total: number;
  estado: string;
  created_at: string;
  paciente: { nombre: string; apellidos: string } | null;
  items: { count: number }[];
  pagos: { count: number }[];
}

interface ApiResponse {
  data: Presupuesto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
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
      return "bg-surface-inset text-txt";
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function PresupuestosClient() {
  const router = useRouter();
  const [presupuestos, setPresupuestos] = useState<Presupuesto[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 20;
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  // ── Fetch ───────────────────────────────────────────────────────
  const fetchPresupuestos = useCallback(
    async (p: number, q: string) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: p.toString(),
          limit: limit.toString(),
        });
        if (q) params.set("search", q);

        const res = await fetch(`/api/presupuestos?${params}`);
        if (!res.ok) throw new Error("Error al cargar presupuestos");

        const json: ApiResponse = await res.json();
        setPresupuestos(json.data);
        setPage(json.page);
        setTotalPages(json.totalPages);
        setTotal(json.total);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Error desconocido");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchPresupuestos(1, "");
  }, [fetchPresupuestos]);

  // ── Search debounce ─────────────────────────────────────────────
  function handleSearch(value: string) {
    setSearch(value);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      fetchPresupuestos(1, value);
    }, 400);
  }

  // ── Pagination ──────────────────────────────────────────────────
  const start = total === 0 ? 0 : (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);

  // ── Render ──────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-bold text-txt">
          Presupuestos
        </h1>
        <button
          onClick={() => router.push("/presupuestos/crear")}
          className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-txt-inv bg-brand hover:bg-brand-hover focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-focus"
        >
          <svg
            className="w-5 h-5 mr-2 -ml-1"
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
          Nuevo Presupuesto
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <svg
          className="w-5 h-5 text-txt-3 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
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
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
          placeholder="Buscar por paciente..."
          className="w-full pl-10 pr-4 py-2.5 text-sm border border-bdr-strong rounded-lg bg-surface-inset focus:ring-focus focus:border-brand"
        />
        {search && (
          <button
            onClick={() => {
              setSearch("");
              fetchPresupuestos(1, "");
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-txt-3 hover:text-txt-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Table (desktop) */}
      <div className="bg-surface shadow rounded-lg overflow-hidden">
        {/* Desktop table */}
        <div className="hidden md:block">
          <table className="min-w-full divide-y divide-bdr-subtle">
            <thead className="bg-surface-inset">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-txt-2 uppercase tracking-wider">
                  Fecha
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-txt-2 uppercase tracking-wider">
                  Paciente
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-txt-2 uppercase tracking-wider">
                  Titulo
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-txt-2 uppercase tracking-wider">
                  Monto Total
                </th>
                <th className="px-6 py-3 text-center text-xs font-medium text-txt-2 uppercase tracking-wider">
                  Estado
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-txt-2 uppercase tracking-wider">
                  Items
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-txt-2 uppercase tracking-wider">
                  Pagos
                </th>
                <th className="px-6 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-bdr-subtle">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-sm text-txt-2">
                    <div className="flex justify-center">
                      <div className="w-6 h-6 border-2 border-brand border-t-transparent rounded-full animate-spin" />
                    </div>
                  </td>
                </tr>
              ) : presupuestos.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-sm text-txt-2">
                    No se encontraron presupuestos
                  </td>
                </tr>
              ) : (
                presupuestos.map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => router.push(`/presupuestos/${p.id}`)}
                    className="hover:bg-hover transition-colors cursor-pointer"
                  >
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-txt-2">
                      {new Date(p.created_at).toLocaleDateString("es-MX")}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-medium text-txt">
                        {p.paciente
                          ? `${p.paciente.nombre} ${p.paciente.apellidos}`
                          : "Sin paciente"}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-txt-2">
                      {p.titulo}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-txt font-medium text-right">
                      {formatCurrency(p.monto_total)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <span
                        className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusBadge(p.estado)}`}
                      >
                        {p.estado.charAt(0).toUpperCase() + p.estado.slice(1)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-txt-2 text-right">
                      {p.items?.[0]?.count ?? 0}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-txt-2 text-right">
                      {p.pagos?.[0]?.count ?? 0}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <span className="text-brand hover:text-blue-900">
                        Ver
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile cards */}
        <div className="md:hidden divide-y divide-bdr-subtle">
          {loading ? (
            <div className="flex justify-center py-12">
              <div className="w-6 h-6 border-2 border-brand border-t-transparent rounded-full animate-spin" />
            </div>
          ) : presupuestos.length === 0 ? (
            <div className="px-4 py-12 text-center text-sm text-txt-2">
              No se encontraron presupuestos
            </div>
          ) : (
            presupuestos.map((p) => (
              <button
                key={p.id}
                onClick={() => router.push(`/presupuestos/${p.id}`)}
                className="block w-full text-left px-4 py-3 hover:bg-hover transition-colors"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-sm font-medium text-txt truncate">
                    {p.paciente
                      ? `${p.paciente.nombre} ${p.paciente.apellidos}`
                      : "Sin paciente"}
                  </span>
                  <span
                    className={`px-2 py-0.5 text-xs font-semibold rounded-full flex-shrink-0 ${getStatusBadge(p.estado)}`}
                  >
                    {p.estado.charAt(0).toUpperCase() + p.estado.slice(1)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-txt-2 truncate">
                    {p.titulo}
                  </span>
                  <span className="text-sm font-medium text-txt flex-shrink-0">
                    {formatCurrency(p.monto_total)}
                  </span>
                </div>
                <div className="text-xs text-txt-3 mt-0.5">
                  {new Date(p.created_at).toLocaleDateString("es-MX")}
                </div>
              </button>
            ))
          )}
        </div>

        {/* Pagination */}
        {total > limit && (
          <div className="bg-surface border-t border-bdr px-4 py-3 flex items-center justify-between sm:px-6">
            <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
              <p className="text-sm text-txt">
                Mostrando <span className="font-medium">{start}</span> a{" "}
                <span className="font-medium">{end}</span> de{" "}
                <span className="font-medium">{total}</span> resultados
              </p>
              <nav className="inline-flex -space-x-px rounded-md shadow-sm">
                <button
                  onClick={() => fetchPresupuestos(page - 1, search)}
                  disabled={page <= 1}
                  className="relative inline-flex items-center rounded-l-md px-2 py-2 text-txt-3 ring-1 ring-inset ring-bdr-strong hover:bg-hover disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path
                      fillRule="evenodd"
                      d="M12.79 5.23a.75.75 0 01-.02 1.06L8.832 10l3.938 3.71a.75.75 0 11-1.04 1.08l-4.5-4.25a.75.75 0 010-1.08l4.5-4.25a.75.75 0 011.06.02z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
                <span className="relative inline-flex items-center px-4 py-2 text-sm font-semibold text-txt ring-1 ring-inset ring-bdr-strong">
                  {page} / {totalPages}
                </span>
                <button
                  onClick={() => fetchPresupuestos(page + 1, search)}
                  disabled={page >= totalPages}
                  className="relative inline-flex items-center rounded-r-md px-2 py-2 text-txt-3 ring-1 ring-inset ring-bdr-strong hover:bg-hover disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path
                      fillRule="evenodd"
                      d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
              </nav>
            </div>
            {/* Mobile pagination */}
            <div className="flex flex-1 justify-between sm:hidden">
              <button
                onClick={() => fetchPresupuestos(page - 1, search)}
                disabled={page <= 1}
                className="relative inline-flex items-center rounded-md border border-bdr-strong bg-surface px-4 py-2 text-sm font-medium text-txt hover:bg-hover disabled:opacity-50"
              >
                Anterior
              </button>
              <button
                onClick={() => fetchPresupuestos(page + 1, search)}
                disabled={page >= totalPages}
                className="relative ml-3 inline-flex items-center rounded-md border border-bdr-strong bg-surface px-4 py-2 text-sm font-medium text-txt hover:bg-hover disabled:opacity-50"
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
