import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { DoctorAgendaClient } from "./DoctorAgendaClient";

export default async function DoctorAgendaPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const supabase = await createClient();
  const orgId = session.organizationId;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });

  // For doctor role, filter to their own appointments.
  // For recepcion/admin/owner viewing doctor agenda, show all doctors.
  const isDoctorRole = session.role === "doctor";

  const citasQuery = supabase
    .from("consultas")
    .select(
      `id, fecha, hora_inicio, hora_fin, estado, notas, doctor_id, paciente_id,
       tratamiento_id, catalogo_tratamiento_id, deleted_at, motivo_cancelacion, created_at,
       doctor:usuarios!doctor_id(id, nombre, apellidos),
       paciente:pacientes!paciente_id(id, nombre, apellidos),
       tratamiento:tratamientos(id, nombre),
       catalogo_tratamiento:catalogo_tratamientos(id, nombre, duracion, codigo, color)`
    )
    .eq("organization_id", orgId)
    .eq("fecha", today)
    .is("deleted_at", null)
    .order("hora_inicio", { ascending: true });

  // If doctor, only their own
  if (isDoctorRole) {
    citasQuery.eq("doctor_id", session.user.id);
  }

  const [citasResult, doctorsResult, catalogResult] = await Promise.all([
    citasQuery,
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

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (
    <DoctorAgendaClient
      initialCitas={(citasResult.data || []) as any[]}
      doctors={(doctorsResult.data || []) as any[]}
      catalog={(catalogResult.data || []) as any[]}
      userRole={session.role}
      currentUserId={session.user.id}
      initialDate={today}
      isDoctorRole={isDoctorRole}
    />
  );
}
