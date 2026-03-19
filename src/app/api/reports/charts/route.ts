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
  const toEnd = to + "T23:59:59.999Z";

  // ---------- Appointments by doctor ----------
  let citasQuery = supabase
    .from("consultas")
    .select("id, doctor_id, fecha, estado")
    .eq("organization_id", orgId)
    .gte("fecha", from)
    .lte("fecha", to);

  if (doctorId) citasQuery = citasQuery.eq("doctor_id", doctorId);

  const { data: citas } = await citasQuery;

  // Get doctor names
  const doctorIds = [...new Set((citas || []).map((c) => c.doctor_id).filter(Boolean))];
  const doctorNames: Record<string, string> = {};

  if (doctorIds.length > 0) {
    const { data: doctors } = await supabase
      .from("usuarios")
      .select("id, nombre, apellidos")
      .eq("organization_id", orgId)
      .in("id", doctorIds);

    (doctors || []).forEach((d) => {
      doctorNames[d.id] = `Dr. ${d.nombre} ${d.apellidos?.split(" ")[0] || ""}`.trim();
    });
  }

  // Group citas by doctor
  const citasPorDoctor: Record<string, number> = {};
  (citas || []).forEach((c) => {
    if (!c.doctor_id) return;
    const name = doctorNames[c.doctor_id] || "Sin asignar";
    citasPorDoctor[name] = (citasPorDoctor[name] || 0) + 1;
  });

  const appointmentsByDoctor = Object.entries(citasPorDoctor)
    .map(([doctor, count]) => ({ doctor, count }))
    .sort((a, b) => b.count - a.count);

  // ---------- Revenue by payment method ----------
  let pagosQuery = supabase
    .from("pagos")
    .select("monto, metodo_pago")
    .eq("organization_id", orgId)
    .gte("created_at", from)
    .lte("created_at", toEnd);

  if (doctorId) pagosQuery = pagosQuery.eq("doctor_id", doctorId);

  const { data: pagos } = await pagosQuery;

  const revenuePorMetodo: Record<string, number> = {};
  (pagos || []).forEach((p) => {
    const metodo = p.metodo_pago || "Otro";
    revenuePorMetodo[metodo] = (revenuePorMetodo[metodo] || 0) + (Number(p.monto) || 0);
  });

  const revenueByMethod = Object.entries(revenuePorMetodo)
    .map(([method, total]) => ({ method, total }))
    .sort((a, b) => b.total - a.total);

  // ---------- Appointments by day ----------
  const citasPorDia: Record<string, number> = {};
  (citas || []).forEach((c) => {
    const day = c.fecha?.split("T")[0] || c.fecha;
    if (!day) return;
    citasPorDia[day] = (citasPorDia[day] || 0) + 1;
  });

  const appointmentsByDay = Object.entries(citasPorDia)
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return jsonResponse({
    appointmentsByDoctor,
    revenueByMethod,
    appointmentsByDay,
  });
}
