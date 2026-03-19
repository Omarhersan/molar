import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { jsonResponse, errorResponse } from "@/lib/api-response";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const { id } = await params;
  const supabase = await createClient();
  const orgId = session.organizationId;

  const { data, error } = await supabase
    .from("presupuestos")
    .select(
      "*, paciente:pacientes(id, nombre, apellidos), items:presupuesto_items(*), pagos:presupuesto_pagos(*)"
    )
    .eq("id", id)
    .eq("organization_id", orgId)
    .single();

  if (error) return errorResponse(error.message, 500);
  if (!data) return errorResponse("Presupuesto no encontrado", 404);

  return jsonResponse(data);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const { id } = await params;
  const supabase = await createClient();
  const orgId = session.organizationId;

  try {
    const body = await request.json();
    const { action, ...data } = body;

    // ── Approve flow ──────────────────────────────────────────────
    if (action === "approve") {
      const { tratamiento_id, create_treatment, new_treatment_title } = data;
      let finalTratamientoId = tratamiento_id;

      // 1. Get presupuesto info
      const { data: pres } = await supabase
        .from("presupuestos")
        .select("paciente_id, monto_total")
        .eq("id", id)
        .eq("organization_id", orgId)
        .single();

      if (!pres) return errorResponse("Presupuesto no encontrado", 404);

      // 2. Optionally create a new treatment
      if (create_treatment) {
        const { data: newTrat, error: tError } = await supabase
          .from("tratamientos")
          .insert({
            paciente_id: pres.paciente_id,
            nombre: new_treatment_title || "Plan del Presupuesto",
            estado: "pendiente",
            fecha_inicio: new Date().toISOString(),
            costo_total: 0,
            organization_id: orgId,
          })
          .select()
          .single();

        if (tError) return errorResponse(tError.message, 500);
        finalTratamientoId = newTrat.id;
      }

      // 3. Fall back to existing linked treatment
      if (!finalTratamientoId) {
        const { data: currentPres } = await supabase
          .from("presupuestos")
          .select("tratamiento_id")
          .eq("id", id)
          .eq("organization_id", orgId)
          .single();

        if (currentPres?.tratamiento_id) {
          finalTratamientoId = currentPres.tratamiento_id;
        }
      }

      // 4. Update presupuesto status
      const { error: updateError } = await supabase
        .from("presupuestos")
        .update({
          estado: "aprobado",
          tratamiento_id: finalTratamientoId,
        })
        .eq("id", id)
        .eq("organization_id", orgId);

      if (updateError) return errorResponse(updateError.message, 500);

      // 5. Generate cargos from presupuesto_items
      const { data: items, error: itemsError } = await supabase
        .from("presupuesto_items")
        .select("*")
        .eq("presupuesto_id", id)
        .eq("organization_id", orgId);

      if (!itemsError && items && items.length > 0) {
        const cargos = items.map(
          (item: {
            id: string;
            descripcion: string;
            cantidad: number;
            costo_unitario: number;
          }) => ({
            paciente_id: pres.paciente_id,
            tratamiento_id: finalTratamientoId || null,
            presupuesto_item_id: item.id,
            concepto: item.descripcion,
            cantidad: item.cantidad || 1,
            monto_unitario: item.costo_unitario || 0,
            fecha_cargo: new Date().toISOString().split("T")[0],
            organization_id: orgId,
          })
        );

        await supabase.from("cargos").insert(cargos);
      }

      // 6. Update treatment cost if linked
      if (finalTratamientoId) {
        const { data: allBudgets, error: bError } = await supabase
          .from("presupuestos")
          .select("monto_total")
          .eq("tratamiento_id", finalTratamientoId)
          .eq("organization_id", orgId)
          .eq("estado", "aprobado");

        if (!bError && allBudgets) {
          const totalBudgeted = allBudgets.reduce(
            (sum: number, b: { monto_total: number }) =>
              sum + (Number(b.monto_total) || 0),
            0
          );

          await supabase
            .from("tratamientos")
            .update({
              costo_total: totalBudgeted,
              updated_at: new Date().toISOString(),
            })
            .eq("id", finalTratamientoId)
            .eq("organization_id", orgId);
        }
      }

      return jsonResponse({ success: true });
    }

    // ── Default update (e.g. reject) ─────────────────────────────
    const { error: updateError } = await supabase
      .from("presupuestos")
      .update(data)
      .eq("id", id)
      .eq("organization_id", orgId);

    if (updateError) return errorResponse(updateError.message, 500);
    return jsonResponse({ success: true });
  } catch {
    return errorResponse("Error al procesar presupuesto", 500);
  }
}
