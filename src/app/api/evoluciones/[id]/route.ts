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

  // Fetch evolution and verify org ownership via treatment
  const { data, error } = await supabase
    .from("evoluciones")
    .select(
      `*,
       tratamiento:tratamientos(id, nombre, organization_id),
       doctor:usuarios!evoluciones_doctor_id_fkey(id, nombre, apellidos),
       etapa:etapas(id, nombre),
       paciente:pacientes(id, nombre, apellidos)`
    )
    .eq("id", id)
    .single();

  if (error || !data) return errorResponse("Evolución no encontrada", 404);

  // Verify org ownership through the treatment
  if (data.tratamiento?.organization_id !== session.organizationId) {
    return errorResponse("No autorizado", 403);
  }

  return jsonResponse(data);
}

export async function PUT(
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

    // Fetch existing evolution
    const { data: existing } = await supabase
      .from("evoluciones")
      .select(
        `*, tratamiento:tratamientos(id, organization_id)`
      )
      .eq("id", id)
      .single();

    if (!existing) return errorResponse("Evolución no encontrada", 404);

    // Verify org ownership through treatment
    if (existing.tratamiento?.organization_id !== orgId) {
      return errorResponse("No autorizado", 403);
    }

    // Only the creating doctor can edit (or owner/admin)
    if (
      !["owner", "admin"].includes(session.role) &&
      existing.doctor_id !== session.user.id
    ) {
      return errorResponse(
        "Solo el doctor que creó la evolución puede editarla",
        403
      );
    }

    // Require firma for the update (NIP re-verification)
    if (!body.firma) {
      return errorResponse("Firma requerida para editar evolución", 400);
    }

    const updateData: Record<string, unknown> = {};
    if (body.procedimiento_realizado !== undefined)
      updateData.procedimiento_realizado = body.procedimiento_realizado.trim();
    if (body.observaciones !== undefined)
      updateData.observaciones = body.observaciones?.trim() || null;
    if (body.etapa_id !== undefined)
      updateData.etapa_id = body.etapa_id || null;
    if (body.firma !== undefined) updateData.firma = body.firma;

    if (Object.keys(updateData).length === 0) {
      return errorResponse("No hay campos para actualizar", 400);
    }

    const { data, error } = await supabase
      .from("evoluciones")
      .update(updateData)
      .eq("id", id)
      .select(
        `*,
         tratamiento:tratamientos(id, nombre),
         doctor:usuarios!evoluciones_doctor_id_fkey(id, nombre, apellidos),
         etapa:etapas(id, nombre)`
      );

    if (error) return errorResponse(error.message, 500);
    return jsonResponse(data);
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Error interno";
    return errorResponse(message, 500);
  }
}
