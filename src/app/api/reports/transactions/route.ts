import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { jsonResponse, errorResponse } from "@/lib/api-response";

interface TransactionRow {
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

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const url = request.nextUrl;
  const orgId = session.organizationId;
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const doctorId = url.searchParams.get("doctor_id");
  const page = parseInt(url.searchParams.get("page") || "1");
  const limit = parseInt(url.searchParams.get("limit") || "25");
  const exportAll = url.searchParams.get("export") === "true";

  if (!from || !to) return errorResponse("Rango de fechas requerido", 400);

  const supabase = await createClient();
  const toEnd = to + "T23:59:59.999Z";

  // ---------- Fetch charges (cargos) ----------
  let cargosQuery = supabase
    .from("cargos")
    .select("id, paciente_id, concepto, monto, created_at")
    .eq("organization_id", orgId)
    .gte("created_at", from)
    .lte("created_at", toEnd)
    .order("created_at", { ascending: true });

  if (doctorId) cargosQuery = cargosQuery.eq("doctor_id", doctorId);

  const { data: cargos } = await cargosQuery;

  // ---------- Fetch payments (pagos) ----------
  let pagosQuery = supabase
    .from("pagos")
    .select("id, paciente_id, monto, metodo_pago, concepto, created_at")
    .eq("organization_id", orgId)
    .gte("created_at", from)
    .lte("created_at", toEnd)
    .order("created_at", { ascending: true });

  if (doctorId) pagosQuery = pagosQuery.eq("doctor_id", doctorId);

  const { data: pagos } = await pagosQuery;

  // ---------- Collect unique patient IDs ----------
  const patientIds = new Set<string>();
  (cargos || []).forEach((c) => patientIds.add(c.paciente_id));
  (pagos || []).forEach((p) => patientIds.add(p.paciente_id));

  // ---------- Fetch patient names ----------
  const patientNames: Record<string, string> = {};
  if (patientIds.size > 0) {
    const { data: patients } = await supabase
      .from("pacientes")
      .select("id, nombre, apellidos")
      .eq("organization_id", orgId)
      .in("id", Array.from(patientIds));

    (patients || []).forEach((p) => {
      patientNames[p.id] = `${p.nombre} ${p.apellidos}`;
    });
  }

  // ---------- Fetch previous balances (saldo anterior) ----------
  // Get all cargos and pagos before date range for running balance per patient
  const priorBalances: Record<string, number> = {};
  if (patientIds.size > 0) {
    const { data: priorCargos } = await supabase
      .from("cargos")
      .select("paciente_id, monto")
      .eq("organization_id", orgId)
      .lt("created_at", from)
      .in("paciente_id", Array.from(patientIds));

    const { data: priorPagos } = await supabase
      .from("pagos")
      .select("paciente_id, monto")
      .eq("organization_id", orgId)
      .lt("created_at", from)
      .in("paciente_id", Array.from(patientIds));

    (priorCargos || []).forEach((c) => {
      priorBalances[c.paciente_id] = (priorBalances[c.paciente_id] || 0) + (Number(c.monto) || 0);
    });
    (priorPagos || []).forEach((p) => {
      priorBalances[p.paciente_id] = (priorBalances[p.paciente_id] || 0) - (Number(p.monto) || 0);
    });
  }

  // ---------- Build consolidated transaction rows ----------
  const rows: TransactionRow[] = [];

  // Merge cargos and pagos into a single timeline sorted by date
  interface RawEntry {
    type: "cargo" | "pago";
    paciente_id: string;
    concepto: string;
    monto: number;
    metodo_pago: string;
    created_at: string;
  }

  const entries: RawEntry[] = [];

  (cargos || []).forEach((c) => {
    entries.push({
      type: "cargo",
      paciente_id: c.paciente_id,
      concepto: c.concepto || "Cargo",
      monto: Number(c.monto) || 0,
      metodo_pago: "",
      created_at: c.created_at,
    });
  });

  (pagos || []).forEach((p) => {
    entries.push({
      type: "pago",
      paciente_id: p.paciente_id,
      concepto: p.concepto || "Pago",
      monto: Number(p.monto) || 0,
      metodo_pago: p.metodo_pago || "",
      created_at: p.created_at,
    });
  });

  // Sort chronologically
  entries.sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  // Build rows with running balance per patient
  const runningBalance: Record<string, number> = {};
  for (const pid of patientIds) {
    runningBalance[pid] = priorBalances[pid] || 0;
  }

  for (const entry of entries) {
    const saldoAnterior = runningBalance[entry.paciente_id] || 0;
    const cargo = entry.type === "cargo" ? entry.monto : 0;
    const abono = entry.type === "pago" ? entry.monto : 0;
    const debe = saldoAnterior + cargo - abono;

    rows.push({
      paciente_id: entry.paciente_id,
      paciente_nombre: patientNames[entry.paciente_id] || "Desconocido",
      concepto: entry.concepto,
      saldo_anterior: saldoAnterior,
      cargo,
      abono,
      debe,
      metodo_pago: entry.metodo_pago,
      fecha: entry.created_at,
    });

    runningBalance[entry.paciente_id] = debe;
  }

  // ---------- Paginate ----------
  const total = rows.length;

  if (exportAll) {
    return jsonResponse({ data: rows, total });
  }

  const offset = (page - 1) * limit;
  const paginatedRows = rows.slice(offset, offset + limit);

  return jsonResponse({
    data: paginatedRows,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  });
}
