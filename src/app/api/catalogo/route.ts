import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { jsonResponse, errorResponse } from "@/lib/api-response";

export async function GET() {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("catalogo_tratamientos")
    .select("id, codigo, nombre, duracion, precio, active, color")
    .eq("organization_id", session.organizationId)
    .eq("active", true)
    .order("codigo", { ascending: true });

  if (error) return errorResponse(error.message, 500);
  return jsonResponse(data, { cacheSeconds: 300 });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const body = await request.json();
  if (!body.nombre) return errorResponse("Nombre requerido", 400);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("catalogo_tratamientos")
    .insert([{
      codigo: body.codigo || "",
      nombre: body.nombre,
      duracion: body.duracion || 30,
      precio: body.precio || 0,
      color: body.color || null,
      active: true,
      organization_id: session.organizationId,
    }])
    .select();

  if (error) return errorResponse(error.message, 500);
  return jsonResponse(data, { status: 201 });
}

export async function PUT(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const body = await request.json();
  const { id, ...updateData } = body;
  if (!id) return errorResponse("ID requerido", 400);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("catalogo_tratamientos")
    .update(updateData)
    .eq("id", id)
    .eq("organization_id", session.organizationId)
    .select();

  if (error) return errorResponse(error.message, 500);
  return jsonResponse(data);
}

export async function DELETE(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const { id } = await request.json();
  if (!id) return errorResponse("ID requerido", 400);

  const supabase = await createClient();
  const { error } = await supabase
    .from("catalogo_tratamientos")
    .update({ active: false })
    .eq("id", id)
    .eq("organization_id", session.organizationId);

  if (error) return errorResponse(error.message, 500);
  return jsonResponse({ success: true });
}
