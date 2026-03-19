import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PresupuestoDetailClient } from "./PresupuestoDetailClient";

export default async function PresupuestoDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const { id } = await params;
  const supabase = await createClient();

  const { data } = await supabase
    .from("presupuestos")
    .select(
      "*, paciente:pacientes(id, nombre, apellidos), items:presupuesto_items(*), pagos:presupuesto_pagos(*)"
    )
    .eq("id", id)
    .eq("organization_id", session.organizationId)
    .single();

  if (!data) redirect("/presupuestos");

  // Fetch patient treatments for approve flow
  const { data: tratamientos } = await supabase
    .from("tratamientos")
    .select("id, nombre, created_at, estado")
    .eq("paciente_id", data.paciente_id)
    .eq("organization_id", session.organizationId)
    .order("created_at", { ascending: false });

  return (
    <PresupuestoDetailClient
      presupuesto={data}
      tratamientos={tratamientos || []}
    />
  );
}
