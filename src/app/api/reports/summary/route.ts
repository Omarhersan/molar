import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { jsonResponse, errorResponse } from "@/lib/api-response";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const url = request.nextUrl;
  const orgId = session.organizationId;
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const doctorId = url.searchParams.get("doctor_id");

  if (!from || !to) return errorResponse("Rango de fechas requerido", 400);

  const supabase = await createClient();

  // ---------- Appointments ----------
  let citasQuery = supabase
    .from("consultas")
    .select("id, estado", { count: "exact" })
    .eq("organization_id", orgId)
    .gte("fecha", from)
    .lte("fecha", to);

  if (doctorId) citasQuery = citasQuery.eq("doctor_id", doctorId);

  const { data: citas, count: totalCitas } = await citasQuery;

  const cancelaciones = (citas || []).filter((c) => c.estado === "cancelada").length;
  const completadas = (citas || []).filter(
    (c) => c.estado === "completada" || c.estado === "en_consulta"
  ).length;

  // ---------- New patients in range ----------
  let pacientesQuery = supabase
    .from("pacientes")
    .select("id", { count: "exact" })
    .eq("organization_id", orgId)
    .is("deleted_at", null)
    .gte("created_at", from)
    .lte("created_at", to + "T23:59:59.999Z");

  const { count: nuevosPacientes } = await pacientesQuery;

  // ---------- Revenue ----------
  let pagosQuery = supabase
    .from("pagos")
    .select("monto, metodo_pago")
    .eq("organization_id", orgId)
    .gte("created_at", from)
    .lte("created_at", to + "T23:59:59.999Z");

  if (doctorId) pagosQuery = pagosQuery.eq("doctor_id", doctorId);

  const { data: pagos } = await pagosQuery;

  const ingresos = (pagos || []).reduce((sum, p) => sum + (Number(p.monto) || 0), 0);
  const ingresoPorCita = completadas > 0 ? ingresos / completadas : 0;

  return jsonResponse({
    totalCitas: totalCitas || 0,
    completadas,
    cancelaciones,
    nuevosPacientes: nuevosPacientes || 0,
    ingresos,
    ingresoPorCita,
  });
}
