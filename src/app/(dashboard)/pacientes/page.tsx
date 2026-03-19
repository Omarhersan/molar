import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PacientesClient } from "./PacientesClient";

export default async function PacientesPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const supabase = await createClient();
  const { data: pacientes, count } = await supabase
    .from("pacientes")
    .select(
      "id, nombre, apellidos, expediente, telefono_principal, telefono_secundario, email, fecha_nacimiento, sexo, genero, edo_civil, calle, numero_ext, numero_int, colonia, ciudad, codigo_postal, created_at",
      { count: "exact" }
    )
    .eq("organization_id", session.organizationId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .range(0, 19);

  return (
    <PacientesClient
      initialPatients={pacientes || []}
      initialCount={count || 0}
    />
  );
}
