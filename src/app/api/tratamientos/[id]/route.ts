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

  // Parallel queries: treatment with joins, stages, evolutions, payments
  const [treatmentRes, stagesRes, evolutionsRes, paymentsRes] = await Promise.all([
    supabase
      .from("tratamientos")
      .select(
        `*, paciente:pacientes(nombre, apellidos), doctor:usuarios!tratamientos_doctor_id_fkey(nombre, apellidos)`
      )
      .eq("id", id)
      .eq("organization_id", orgId)
      .single(),
    supabase
      .from("etapas")
      .select("*")
      .eq("tratamiento_id", id)
      .eq("organization_id", orgId)
      .order("numero_etapa", { ascending: true }),
    supabase
      .from("evoluciones")
      .select("*, doctor:usuarios!evoluciones_doctor_id_fkey(nombre, apellidos)")
      .eq("tratamiento_id", id)
      .eq("organization_id", orgId)
      .order("fecha", { ascending: false }),
    supabase
      .from("pagos")
      .select("monto")
      .eq("tratamiento_id", id)
      .eq("organization_id", orgId),
  ]);

  if (treatmentRes.error) {
    return errorResponse(treatmentRes.error.message, 500);
  }
  if (!treatmentRes.data) {
    return errorResponse("Tratamiento no encontrado", 404);
  }

  // Calculate balance
  const pagado = (paymentsRes.data || []).reduce(
    (sum: number, p: { monto: number }) => sum + (Number(p.monto) || 0),
    0
  );
  const costoTotal = Number(treatmentRes.data.costo_total) || 0;

  const detail = {
    ...treatmentRes.data,
    etapas: stagesRes.data || [],
    evoluciones: evolutionsRes.data || [],
    pagado,
    saldo_pendiente: costoTotal - pagado,
  };

  return jsonResponse(detail);
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const { id } = await params;
  const body = await request.json();
  const supabase = await createClient();
  const orgId = session.organizationId;

  // Guard against "Cuenta General"
  if (body.nombre && body.nombre.trim().toLowerCase() === "cuenta general") {
    return errorResponse('No se puede usar el nombre "Cuenta General"', 400);
  }

  // Only allow specific fields
  const allowedFields = [
    "estado",
    "nombre",
    "costo_total",
    "doctor_id",
    "diagnostico",
    "plan_tratamiento",
    "familiar_responsable",
    "institucion",
  ];
  const updateData: Record<string, unknown> = {};
  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      updateData[field] = body[field];
    }
  }

  if (Object.keys(updateData).length === 0) {
    return errorResponse("No hay campos para actualizar", 400);
  }

  const { data, error } = await supabase
    .from("tratamientos")
    .update(updateData)
    .eq("id", id)
    .eq("organization_id", orgId)
    .select();

  if (error) return errorResponse(error.message, 500);
  return jsonResponse(data);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const { id } = await params;
  const supabase = await createClient();
  const orgId = session.organizationId;

  // Delete linked presupuestos first
  await supabase
    .from("presupuestos")
    .delete()
    .eq("tratamiento_id", id)
    .eq("organization_id", orgId);

  const { error } = await supabase
    .from("tratamientos")
    .delete()
    .eq("id", id)
    .eq("organization_id", orgId);

  if (error) return errorResponse(error.message, 500);
  return jsonResponse({ success: true });
}
