import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { jsonResponse, errorResponse } from "@/lib/api-response";

export async function GET() {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const supabase = await createClient();
  const orgId = session.organizationId;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });

  // Find future appointments whose doctor is inactive
  const { data, error } = await supabase
    .from("consultas")
    .select(
      `id, fecha, hora_inicio, hora_fin, estado,
       paciente:pacientes!paciente_id(id, nombre, apellidos),
       doctor:usuarios!doctor_id(id, nombre, apellidos, estado)`
    )
    .eq("organization_id", orgId)
    .gte("fecha", today)
    .is("deleted_at", null)
    .in("estado", ["programada", "confirmada"]);

  if (error) return errorResponse(error.message, 500);

  // Filter client-side: only appointments where doctor.estado != 'activo'
  const orphans = (data || []).filter((cita) => {
    const doctor = Array.isArray(cita.doctor) ? cita.doctor[0] : cita.doctor;
    return doctor && (doctor as { estado?: string }).estado !== "activo";
  });

  return jsonResponse({ count: orphans.length, citas: orphans });
}
