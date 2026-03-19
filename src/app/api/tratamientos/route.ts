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

  let query = supabase
    .from("tratamientos")
    .select(
      `*, paciente:pacientes(nombre, apellidos), doctor:usuarios!tratamientos_doctor_id_fkey(nombre, apellidos)`
    )
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false });

  if (pacienteId) {
    query = query.eq("paciente_id", pacienteId);
  }

  const { data, error } = await query;
  if (error) return errorResponse(error.message, 500);
  return jsonResponse(data);
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const body = await request.json();
  const supabase = await createClient();
  const orgId = session.organizationId;

  const nombre = (body.nombre || "").trim();
  if (nombre.toLowerCase() === "cuenta general") {
    return errorResponse('No se puede crear un tratamiento con el nombre "Cuenta General"', 400);
  }

  const insertData = {
    nombre: body.nombre,
    paciente_id: body.paciente_id,
    doctor_id: body.doctor_id,
    fecha_inicio: body.fecha_inicio || new Date().toISOString().split("T")[0],
    estado: body.estado || "en_progreso",
    costo_total: body.costo_total || 0,
    diagnostico: body.diagnostico || null,
    plan_tratamiento: body.plan_tratamiento || null,
    familiar_responsable: body.familiar_responsable || null,
    institucion: body.institucion || null,
    organization_id: orgId,
  };

  const { data, error } = await supabase
    .from("tratamientos")
    .insert([insertData])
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

  if (updateData.nombre && updateData.nombre.trim().toLowerCase() === "cuenta general") {
    return errorResponse('No se puede usar el nombre "Cuenta General"', 400);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tratamientos")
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
