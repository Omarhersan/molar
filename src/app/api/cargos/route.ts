import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { jsonResponse, errorResponse } from "@/lib/api-response";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const supabase = await createClient();
  const orgId = session.organizationId;
  const url = request.nextUrl;

  const pacienteId = url.searchParams.get("paciente_id");
  const tratamientoId = url.searchParams.get("tratamiento_id");
  const fechaDesde = url.searchParams.get("fecha_desde");
  const fechaHasta = url.searchParams.get("fecha_hasta");
  const page = parseInt(url.searchParams.get("page") || "1", 10);
  const limit = parseInt(url.searchParams.get("limit") || "50", 10);
  const offset = (page - 1) * limit;

  let query = supabase
    .from("cargos")
    .select(
      `*,
       paciente:pacientes(id, nombre, apellidos, expediente),
       tratamiento:tratamientos(id, nombre)`,
      { count: "exact" }
    )
    .eq("organization_id", orgId)
    .order("fecha", { ascending: false })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (pacienteId) {
    query = query.eq("paciente_id", pacienteId);
  }
  if (tratamientoId) {
    query = query.eq("tratamiento_id", tratamientoId);
  }
  if (fechaDesde) {
    query = query.gte("fecha", fechaDesde);
  }
  if (fechaHasta) {
    query = query.lte("fecha", fechaHasta);
  }

  const { data, error, count } = await query;
  if (error) return errorResponse(error.message, 500);

  return jsonResponse({
    data,
    pagination: {
      page,
      limit,
      total: count || 0,
      totalPages: Math.ceil((count || 0) / limit),
    },
  });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const supabase = await createClient();
  const orgId = session.organizationId;

  try {
    const body = await request.json();

    const { paciente_id, tratamiento_id, concepto, monto, fecha } = body;

    if (!paciente_id) return errorResponse("Paciente requerido", 400);
    if (!concepto || !concepto.trim())
      return errorResponse("Concepto requerido", 400);
    if (!monto || Number(monto) <= 0)
      return errorResponse("Monto debe ser mayor a 0", 400);

    // Verify patient belongs to org
    const { data: paciente } = await supabase
      .from("pacientes")
      .select("id")
      .eq("id", paciente_id)
      .eq("organization_id", orgId)
      .single();

    if (!paciente) return errorResponse("Paciente no encontrado", 404);

    // If tratamiento_id provided, verify it belongs to org
    if (tratamiento_id) {
      const { data: tratamiento } = await supabase
        .from("tratamientos")
        .select("id")
        .eq("id", tratamiento_id)
        .eq("organization_id", orgId)
        .single();

      if (!tratamiento)
        return errorResponse("Tratamiento no encontrado", 404);
    }

    const { data, error } = await supabase
      .from("cargos")
      .insert([
        {
          paciente_id,
          tratamiento_id: tratamiento_id || null,
          concepto: concepto.trim(),
          monto: Number(monto),
          fecha: fecha || new Date().toISOString().split("T")[0],
          usuario_id: session.user.id,
          organization_id: orgId,
        },
      ])
      .select();

    if (error) return errorResponse(error.message, 500);
    return jsonResponse(data, { status: 201 });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Error interno";
    return errorResponse(message, 500);
  }
}

export async function DELETE(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const supabase = await createClient();
  const orgId = session.organizationId;

  try {
    const { id } = await request.json();
    if (!id) return errorResponse("ID requerido", 400);

    const { error } = await supabase
      .from("cargos")
      .delete()
      .eq("id", id)
      .eq("organization_id", orgId);

    if (error) return errorResponse(error.message, 500);
    return jsonResponse({ success: true });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Error interno";
    return errorResponse(message, 500);
  }
}
