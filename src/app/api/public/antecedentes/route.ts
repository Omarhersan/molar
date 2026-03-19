import { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { jsonResponse, errorResponse } from "@/lib/api-response";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { paciente_id, ...antecedentesData } = body;

  if (!paciente_id) return errorResponse("paciente_id requerido", 400);

  const admin = createAdminClient();

  // Verify patient exists
  const { data: patient, error: patientError } = await admin
    .from("pacientes")
    .select("id")
    .eq("id", paciente_id)
    .single();

  if (patientError || !patient) return errorResponse("Paciente no encontrado", 404);

  const { data, error } = await admin
    .from("antecedentes_medicos")
    .upsert(
      { ...antecedentesData, paciente_id },
      { onConflict: "paciente_id" }
    )
    .select()
    .single();

  if (error) return errorResponse(error.message, 500);
  return jsonResponse({ success: true, data });
}
