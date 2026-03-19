import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { jsonResponse, errorResponse } from "@/lib/api-response";

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const body = await request.json();
  const supabase = await createClient();
  const orgId = session.organizationId;

  const { tratamiento_id, nombre, numero_etapa, descripcion, fecha_programada } = body;

  if (!tratamiento_id) return errorResponse("tratamiento_id requerido", 400);
  if (!nombre?.trim()) return errorResponse("Nombre de etapa requerido", 400);
  if (!numero_etapa) return errorResponse("Numero de etapa requerido", 400);

  // Verify treatment belongs to the organization
  const { data: treatment, error: tError } = await supabase
    .from("tratamientos")
    .select("id")
    .eq("id", tratamiento_id)
    .eq("organization_id", orgId)
    .single();

  if (tError || !treatment) {
    return errorResponse("Tratamiento no encontrado o no pertenece a la organizacion", 404);
  }

  const { data, error } = await supabase
    .from("etapas")
    .insert([
      {
        tratamiento_id,
        nombre: nombre.trim(),
        numero_etapa,
        descripcion: descripcion || "",
        fecha_programada: fecha_programada || null,
        estado: "pendiente",
        organization_id: orgId,
      },
    ])
    .select();

  if (error) return errorResponse(error.message, 500);
  return jsonResponse(data, { status: 201 });
}
