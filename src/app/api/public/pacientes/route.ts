import { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { jsonResponse, errorResponse } from "@/lib/api-response";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { paciente_id, antecedentes, ...patientData } = body;

  if (!paciente_id) return errorResponse("paciente_id requerido", 400);

  const admin = createAdminClient();

  // Verify patient exists and get their organization_id
  const { data: patient, error: patientError } = await admin
    .from("pacientes")
    .select("id, organization_id")
    .eq("id", paciente_id)
    .single();

  if (patientError || !patient) return errorResponse("Paciente no encontrado", 404);

  const orgId = patient.organization_id;

  // Update patient data
  const allowedFields = [
    "telefono_principal",
    "telefono_secundario",
    "email",
    "fecha_nacimiento",
    "sexo",
    "genero",
    "edo_civil",
    "calle",
    "numero_ext",
    "numero_int",
    "colonia",
    "ciudad",
    "codigo_postal",
  ];

  const updateData: Record<string, unknown> = { datos_confirmados: true };
  for (const field of allowedFields) {
    if (patientData[field] !== undefined) {
      updateData[field] = patientData[field];
    }
  }

  const { error: updateError } = await admin
    .from("pacientes")
    .update(updateData)
    .eq("id", paciente_id)
    .eq("organization_id", orgId);

  if (updateError) return errorResponse(updateError.message, 500);

  // Upsert antecedentes if provided
  if (antecedentes && typeof antecedentes === "object") {
    const { error: antError } = await admin
      .from("antecedentes_medicos")
      .upsert(
        { ...antecedentes, paciente_id },
        { onConflict: "paciente_id" }
      );

    if (antError) return errorResponse(antError.message, 500);
  }

  return jsonResponse({ success: true });
}
