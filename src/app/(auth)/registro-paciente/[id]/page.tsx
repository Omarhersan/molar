import { createAdminClient } from "@/lib/supabase/admin";
import { RegistroClient } from "./RegistroClient";

export default async function RegistroPacientePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const admin = createAdminClient();

  const { data: patient } = await admin
    .from("pacientes")
    .select("id, nombre, apellidos, organization_id")
    .eq("id", id)
    .single();

  if (!patient) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-lg font-semibold text-gray-900">Paciente no encontrado</h2>
        <p className="text-sm text-gray-500 mt-2">
          El enlace de registro no es valido o ha expirado.
        </p>
      </div>
    );
  }

  return (
    <RegistroClient
      patientId={patient.id}
      patientName={`${patient.nombre} ${patient.apellidos}`}
      orgId={patient.organization_id}
    />
  );
}
