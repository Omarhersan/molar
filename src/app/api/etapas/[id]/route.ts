import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { jsonResponse, errorResponse } from "@/lib/api-response";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const { id } = await params;
  const body = await request.json();
  const supabase = await createClient();
  const orgId = session.organizationId;

  // Verify the stage belongs to a treatment in this organization
  const { data: stage, error: sError } = await supabase
    .from("etapas")
    .select("id, tratamiento_id")
    .eq("id", id)
    .eq("organization_id", orgId)
    .single();

  if (sError || !stage) {
    return errorResponse("Etapa no encontrada o no pertenece a la organizacion", 404);
  }

  // Only allow specific fields
  const allowedFields = [
    "estado",
    "nombre",
    "descripcion",
    "numero_etapa",
    "fecha_programada",
    "fecha_real",
    "notas",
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

  // If completing, set fecha_real automatically
  if (updateData.estado === "completada" && !updateData.fecha_real) {
    updateData.fecha_real = new Date().toISOString().split("T")[0];
  }

  const { data, error } = await supabase
    .from("etapas")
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

  const { error } = await supabase
    .from("etapas")
    .delete()
    .eq("id", id)
    .eq("organization_id", orgId);

  if (error) return errorResponse(error.message, 500);
  return jsonResponse({ success: true });
}
