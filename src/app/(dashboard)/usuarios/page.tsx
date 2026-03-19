import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { UsersClient } from "./UsersClient";

export default async function UsuariosPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const supabase = await createClient();
  const { data: users, count } = await supabase
    .from("usuarios")
    .select(
      "id, nombre, apellidos, email, telefono, rol, estado, last_sign_in_at, created_at",
      { count: "exact" }
    )
    .eq("organization_id", session.organizationId)
    .order("created_at", { ascending: false })
    .range(0, 19);

  return (
    <UsersClient
      initialUsers={users || []}
      initialCount={count || 0}
      currentUserRole={session.role}
      organizationId={session.organizationId}
    />
  );
}
