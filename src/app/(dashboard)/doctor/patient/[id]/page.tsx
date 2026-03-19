import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PatientClinicalClient } from "./PatientClinicalClient";

export default async function PatientClinicalPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { id } = await params;
  const supabase = await createClient();

  const [patientResult, treatmentsResult] = await Promise.all([
    supabase
      .from("pacientes")
      .select("*")
      .eq("id", id)
      .eq("organization_id", session.organizationId)
      .single(),
    supabase
      .from("tratamientos")
      .select(
        "*, doctor:usuarios!tratamientos_doctor_id_fkey(nombre, apellidos)"
      )
      .eq("paciente_id", id)
      .eq("organization_id", session.organizationId)
      .order("created_at", { ascending: false }),
  ]);

  if (!patientResult.data) redirect("/doctor/patient");

  return (
    <PatientClinicalClient
      patient={patientResult.data}
      treatments={treatmentsResult.data || []}
      doctorId={session.user.id}
    />
  );
}
