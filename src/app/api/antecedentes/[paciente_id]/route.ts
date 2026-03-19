import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { jsonResponse, errorResponse } from "@/lib/api-response";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ paciente_id: string }> }
) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const { paciente_id } = await params;
  const supabase = await createClient();

  // Verify patient belongs to this organization
  const { data: patient } = await supabase
    .from("pacientes")
    .select("id")
    .eq("id", paciente_id)
    .eq("organization_id", session.organizationId)
    .single();

  if (!patient) return errorResponse("Paciente no encontrado", 404);

  const { data, error } = await supabase
    .from("antecedentes_medicos")
    .select("*")
    .eq("paciente_id", paciente_id)
    .maybeSingle();

  if (error) return errorResponse(error.message, 500);
  return jsonResponse({ data });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ paciente_id: string }> }
) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const { paciente_id } = await params;
  const supabase = await createClient();

  // Verify patient belongs to this organization
  const { data: patient } = await supabase
    .from("pacientes")
    .select("id")
    .eq("id", paciente_id)
    .eq("organization_id", session.organizationId)
    .single();

  if (!patient) return errorResponse("Paciente no encontrado", 404);

  const body = await request.json();

  const { data, error } = await supabase
    .from("antecedentes_medicos")
    .upsert({ ...body, paciente_id }, { onConflict: "paciente_id" })
    .select()
    .single();

  if (error) return errorResponse(error.message, 500);
  return jsonResponse({ success: true, data });
}
