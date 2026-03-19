import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ReportesClient } from "./ReportesClient";

export default async function ReportesPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const supabase = await createClient();
  const { data: doctors } = await supabase
    .from("usuarios")
    .select("id, nombre, apellidos")
    .eq("organization_id", session.organizationId)
    .eq("estado", "activo")
    .eq("rol", "doctor")
    .order("nombre");

  return <ReportesClient doctors={doctors || []} userRole={session.role} />;
}
