import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AgendaClient } from "./AgendaClient";

export default async function AgendaPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const allowedRoles = ["owner", "admin", "recepcion"];
  if (!allowedRoles.includes(session.role)) redirect("/login");

  const supabase = await createClient();
  const orgId = session.organizationId;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });

  const [citasResult, doctorsResult, catalogResult] = await Promise.all([
    supabase
      .from("consultas")
      .select(
        `id, fecha, hora_inicio, hora_fin, estado, notas, doctor_id, paciente_id,
         tratamiento_id, catalogo_tratamiento_id, deleted_at, motivo_cancelacion, created_at,
         doctor:usuarios!doctor_id(id, nombre, apellidos),
         paciente:pacientes!paciente_id(id, nombre, apellidos, expediente),
         tratamiento:tratamientos(id, nombre),
         catalogo_tratamiento:catalogo_tratamientos(id, nombre, duracion, codigo, color)`
      )
      .eq("organization_id", orgId)
      .eq("fecha", today)
      .is("deleted_at", null)
      .order("hora_inicio", { ascending: true }),

    supabase
      .from("usuarios")
      .select("id, nombre, apellidos")
      .eq("organization_id", orgId)
      .eq("estado", "activo")
      .eq("rol", "doctor")
      .order("nombre"),

    supabase
      .from("catalogo_tratamientos")
      .select("id, nombre, duracion, codigo, color")
      .eq("organization_id", orgId)
      .eq("active", true)
      .order("nombre"),
  ]);

  // Build saldo map from v_saldo_paciente view
  const pacienteIds = (citasResult.data || [])
    .map((c: Record<string, unknown>) => {
      const p = c.paciente as { id?: string } | { id?: string }[] | null;
      return Array.isArray(p) ? p[0]?.id : p?.id;
    })
    .filter(Boolean) as string[];

  const saldoMap: Record<string, number> = {};
  if (pacienteIds.length > 0) {
    const uniqueIds = [...new Set(pacienteIds)];
    const { data: saldos } = await supabase
      .from("v_saldo_paciente")
      .select("paciente_id, saldo_pendiente")
      .eq("organization_id", orgId)
      .in("paciente_id", uniqueIds);

    if (saldos) {
      for (const s of saldos as { paciente_id: string; saldo_pendiente: number }[]) {
        saldoMap[s.paciente_id] = s.saldo_pendiente;
      }
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (
    <AgendaClient
      initialCitas={(citasResult.data || []) as any[]}
      doctors={(doctorsResult.data || []) as any[]}
      catalog={(catalogResult.data || []) as any[]}
      saldoMap={saldoMap}
      userRole={session.role}
      currentUserId={session.user.id}
      initialDate={today}
    />
  );
}
