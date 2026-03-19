import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TratamientosClient } from "./TratamientosClient";

export default async function TratamientosPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const supabase = await createClient();
  const orgId = session.organizationId;

  const [treatmentsResult, doctorsResult] = await Promise.all([
    supabase
      .from("tratamientos")
      .select(
        `*, paciente:pacientes(nombre, apellidos), doctor:usuarios!tratamientos_doctor_id_fkey(nombre, apellidos)`
      )
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false }),
    supabase
      .from("usuarios")
      .select("id, nombre, apellidos")
      .eq("organization_id", orgId)
      .eq("estado", "activo")
      .eq("rol", "doctor")
      .order("nombre"),
  ]);

  return (
    <TratamientosClient
      initialTreatments={treatmentsResult.data || []}
      doctors={doctorsResult.data || []}
      userRole={session.role}
    />
  );
}
