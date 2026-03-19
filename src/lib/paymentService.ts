import { createClient } from "@/lib/supabase/server";

export async function updatePresupuestoPagosStatus(pacienteId: string) {
  const supabase = await createClient();

  // Fetch approved presupuestos for this patient
  const { data: presupuestos } = await supabase
    .from("presupuestos")
    .select("id, monto_total")
    .eq("paciente_id", pacienteId)
    .eq("estado", "aprobado");

  if (!presupuestos || presupuestos.length === 0) return;

  // For each presupuesto, check total paid vs cuotas
  for (const pres of presupuestos) {
    const { data: cuotas } = await supabase
      .from("presupuesto_pagos")
      .select("*")
      .eq("presupuesto_id", pres.id)
      .order("fecha_vencimiento", { ascending: true });

    if (!cuotas) continue;

    // Get total payments for this patient's treatments
    const { data: pagos } = await supabase
      .from("pagos")
      .select("monto")
      .eq("paciente_id", pacienteId);

    const totalPaid = (pagos || []).reduce((sum, p) => sum + Number(p.monto), 0);

    // Update cuota statuses based on waterfall
    let remaining = totalPaid;
    for (const cuota of cuotas) {
      if (remaining >= Number(cuota.monto)) {
        remaining -= Number(cuota.monto);
        if (cuota.estado !== "pagado") {
          await supabase
            .from("presupuesto_pagos")
            .update({
              estado: "pagado",
              fecha_pago: new Date().toISOString(),
            })
            .eq("id", cuota.id);
        }
      } else {
        if (cuota.estado === "pagado") {
          await supabase
            .from("presupuesto_pagos")
            .update({
              estado: "pendiente",
              fecha_pago: null,
            })
            .eq("id", cuota.id);
        }
      }
    }
  }
}
