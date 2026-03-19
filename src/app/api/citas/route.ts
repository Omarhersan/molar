import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { jsonResponse, errorResponse } from "@/lib/api-response";
import { canTransition } from "@/lib/status-transitions";

const CITA_SELECT = `
  id, fecha, hora_inicio, hora_fin, estado, notas, doctor_id, paciente_id,
  tratamiento_id, catalogo_tratamiento_id, deleted_at, motivo_cancelacion, created_at,
  doctor:usuarios!doctor_id(id, nombre, apellidos),
  paciente:pacientes!paciente_id(id, nombre, apellidos),
  tratamiento:tratamientos(id, nombre),
  catalogo_tratamiento:catalogo_tratamientos(id, nombre, duracion, codigo, color)
`;

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const url = request.nextUrl;
  const supabase = await createClient();
  const orgId = session.organizationId;

  const id = url.searchParams.get("id");
  const pacienteId = url.searchParams.get("paciente_id");
  const doctorId = url.searchParams.get("doctor_id");
  const fecha = url.searchParams.get("fecha");
  const startDate = url.searchParams.get("startDate");
  const endDate = url.searchParams.get("endDate");
  const includeDeleted = url.searchParams.get("include_deleted") === "true";
  const onlyDeleted = url.searchParams.get("only_deleted") === "true";
  const page = parseInt(url.searchParams.get("page") || "1");
  const hasExplicitLimit = url.searchParams.has("limit");
  const defaultLimit = pacienteId && !hasExplicitLimit ? 200 : 100;
  const limit = parseInt(url.searchParams.get("limit") || String(defaultLimit));
  const offset = (page - 1) * limit;

  let query = supabase
    .from("consultas")
    .select(CITA_SELECT, { count: "exact" })
    .eq("organization_id", orgId);

  // Soft-delete filtering
  if (onlyDeleted) {
    query = query.not("deleted_at", "is", null);
  } else if (!includeDeleted) {
    query = query.is("deleted_at", null);
  }

  // Filters
  if (id) query = query.eq("id", id);
  if (pacienteId) query = query.eq("paciente_id", pacienteId);
  if (doctorId) query = query.eq("doctor_id", doctorId);
  if (fecha) query = query.eq("fecha", fecha);
  if (startDate) query = query.gte("fecha", startDate);
  if (endDate) query = query.lte("fecha", endDate);

  // Sort and paginate
  query = query
    .order("fecha", { ascending: false })
    .order("hora_inicio", { ascending: true })
    .range(offset, offset + limit - 1);

  const { data, count, error } = await query;
  if (error) return errorResponse(error.message, 500);

  return jsonResponse({
    data,
    total: count,
    page,
    limit,
    totalPages: Math.ceil((count || 0) / limit),
  });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const body = await request.json();
  const supabase = await createClient();
  const orgId = session.organizationId;

  const { data, error } = await supabase
    .from("consultas")
    .insert([{ ...body, organization_id: orgId }])
    .select(`*, catalogo_tratamiento:catalogo_tratamientos(id, nombre, duracion, codigo, color)`);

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
  const orgId = session.organizationId;

  // Validate status transition if estado is being changed
  if (updateData.estado) {
    const { data: current } = await supabase
      .from("consultas")
      .select("estado, motivo_cancelacion")
      .eq("id", id)
      .eq("organization_id", orgId)
      .single();

    if (!current) return errorResponse("Cita no encontrada", 404);

    if (!canTransition(current.estado, updateData.estado, current.motivo_cancelacion)) {
      return errorResponse(
        `Transicion de estado no permitida: ${current.estado} -> ${updateData.estado}`,
        400
      );
    }
  }

  const { data, error } = await supabase
    .from("consultas")
    .update(updateData)
    .eq("id", id)
    .eq("organization_id", orgId)
    .select();

  if (error) return errorResponse(error.message, 500);
  return jsonResponse(data);
}

export async function DELETE(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const { id, motivo_cancelacion } = await request.json();
  if (!id) return errorResponse("ID requerido", 400);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("consultas")
    .update({
      deleted_at: new Date().toISOString(),
      motivo_cancelacion: motivo_cancelacion || "cancelada",
    })
    .eq("id", id)
    .eq("organization_id", session.organizationId)
    .select();

  if (error) return errorResponse(error.message, 500);
  return jsonResponse({ success: true, data });
}

export async function PATCH(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const body = await request.json();
  const { id, action, newAppointmentData } = body;
  if (!id) return errorResponse("ID requerido para reagendar", 400);

  if (!action || !["reschedule", "cannot_reschedule"].includes(action)) {
    return errorResponse("Accion invalida (reschedule o cannot_reschedule)", 400);
  }

  const supabase = await createClient();
  const orgId = session.organizationId;

  try {
    // Step 0: Verify appointment exists and belongs to org
    const { data: preCheck } = await supabase
      .from("consultas")
      .select("*")
      .eq("id", id)
      .eq("organization_id", orgId)
      .single();

    if (!preCheck) {
      return errorResponse("La cita no existe", 404);
    }

    // Fail fast if already rescheduled
    if (preCheck.motivo_cancelacion === "reagendado") {
      return errorResponse("La cita ya fue reagendada previamente", 400);
    }

    // Step 1: Soft-delete original with optimistic locking
    let updateQuery = supabase
      .from("consultas")
      .update({
        deleted_at: new Date().toISOString(),
        motivo_cancelacion: action === "reschedule" ? "reagendado" : "no_se_puede_reagendar",
      })
      .eq("id", id)
      .eq("organization_id", orgId);

    if (preCheck.motivo_cancelacion === null) {
      updateQuery = updateQuery.is("motivo_cancelacion", null);
    } else {
      updateQuery = updateQuery.eq("motivo_cancelacion", preCheck.motivo_cancelacion);
    }

    const { data: deletedData, error: deleteError } = await updateQuery.select();

    if (deleteError) return errorResponse(deleteError.message, 500);

    if (!deletedData || deletedData.length === 0) {
      return errorResponse("La cita ya fue procesada o no existe", 400);
    }

    // Step 2: If rescheduling, create new appointment
    let newData = null;
    if (action === "reschedule" && newAppointmentData) {
      const { data: createdData, error: createError } = await supabase
        .from("consultas")
        .insert([{ ...newAppointmentData, organization_id: orgId }])
        .select();

      if (createError) {
        // ROLLBACK: revert original appointment
        await supabase
          .from("consultas")
          .update({
            deleted_at: null,
            motivo_cancelacion: preCheck.motivo_cancelacion,
          })
          .eq("id", id)
          .eq("organization_id", orgId);

        return errorResponse("Error al crear nueva cita: " + createError.message, 500);
      }

      newData = createdData;
    }

    return jsonResponse({
      success: true,
      deletedAppointment: deletedData,
      newAppointment: newData,
    });
  } catch {
    return errorResponse("Error interno del servidor", 500);
  }
}
