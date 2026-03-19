import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { jsonResponse, errorResponse } from "@/lib/api-response";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const supabase = await createClient();
  const orgId = session.organizationId;
  const url = request.nextUrl;

  const pacienteId = url.searchParams.get("paciente_id");
  const tratamientoId = url.searchParams.get("tratamiento_id");
  const page = parseInt(url.searchParams.get("page") || "1", 10);
  const limit = parseInt(url.searchParams.get("limit") || "50", 10);
  const offset = (page - 1) * limit;

  if (!pacienteId) return errorResponse("paciente_id requerido", 400);

  // Verify patient belongs to org
  const { data: paciente } = await supabase
    .from("pacientes")
    .select("id")
    .eq("id", pacienteId)
    .eq("organization_id", orgId)
    .single();

  if (!paciente) return errorResponse("Paciente no encontrado", 404);

  let query = supabase
    .from("evoluciones")
    .select(
      `*,
       tratamiento:tratamientos(id, nombre),
       doctor:usuarios!evoluciones_doctor_id_fkey(id, nombre, apellidos),
       etapa:etapas(id, nombre)`,
      { count: "exact" }
    )
    .eq("paciente_id", pacienteId)
    .order("fecha", { ascending: false })
    .order("hora", { ascending: false })
    .range(offset, offset + limit - 1);

  if (tratamientoId) {
    query = query.eq("tratamiento_id", tratamientoId);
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

    const {
      paciente_id,
      tratamiento_id,
      etapa_id,
      doctor_id,
      fecha,
      hora,
      procedimiento_realizado,
      observaciones,
      firma,
    } = body;

    // Validate required fields
    if (!paciente_id) return errorResponse("Paciente requerido", 400);
    if (!tratamiento_id)
      return errorResponse("Tratamiento requerido", 400);
    if (!doctor_id) return errorResponse("Doctor requerido", 400);
    if (!procedimiento_realizado || !procedimiento_realizado.trim())
      return errorResponse("Procedimiento realizado requerido", 400);

    // UUID validation
    if (!UUID_REGEX.test(tratamiento_id))
      return errorResponse("tratamiento_id inválido", 400);
    if (!UUID_REGEX.test(doctor_id))
      return errorResponse("doctor_id inválido", 400);
    if (etapa_id && !UUID_REGEX.test(etapa_id))
      return errorResponse("etapa_id inválido", 400);

    // Verify patient belongs to org
    const { data: paciente } = await supabase
      .from("pacientes")
      .select("id")
      .eq("id", paciente_id)
      .eq("organization_id", orgId)
      .single();

    if (!paciente) return errorResponse("Paciente no encontrado", 404);

    // Verify treatment belongs to org
    const { data: tratamiento } = await supabase
      .from("tratamientos")
      .select("id")
      .eq("id", tratamiento_id)
      .eq("organization_id", orgId)
      .single();

    if (!tratamiento)
      return errorResponse("Tratamiento no encontrado", 404);

    // Verify doctor belongs to org
    const { data: doctor } = await supabase
      .from("usuarios")
      .select("id")
      .eq("id", doctor_id)
      .eq("organization_id", orgId)
      .single();

    if (!doctor) return errorResponse("Doctor no encontrado", 404);

    const insertData: Record<string, unknown> = {
      paciente_id,
      tratamiento_id,
      etapa_id: etapa_id || null,
      doctor_id,
      fecha: fecha || new Date().toISOString().split("T")[0],
      hora: hora || new Date().toTimeString().slice(0, 5),
      procedimiento_realizado: procedimiento_realizado.trim(),
      observaciones: observaciones?.trim() || null,
      firma: firma || null,
    };

    const { data, error } = await supabase
      .from("evoluciones")
      .insert([insertData])
      .select(
        `*,
         tratamiento:tratamientos(id, nombre),
         doctor:usuarios!evoluciones_doctor_id_fkey(id, nombre, apellidos)`
      );

    if (error) return errorResponse(error.message, 500);
    return jsonResponse(data, { status: 201 });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Error interno";
    return errorResponse(message, 500);
  }
}
