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

  const {
    paciente_id,
    doctor_id,
    nombres,
    fecha_inicio,
    diagnostico,
    etapas,
  } = body;

  if (!paciente_id) return errorResponse("Paciente requerido", 400);
  if (!doctor_id) return errorResponse("Doctor requerido", 400);
  if (!nombres || !Array.isArray(nombres) || nombres.length === 0) {
    return errorResponse("Selecciona al menos un tipo de tratamiento", 400);
  }

  // Guard against "Cuenta General"
  const hasBlocked = nombres.some(
    (n: string) => n.trim().toLowerCase() === "cuenta general"
  );
  if (hasBlocked) {
    return errorResponse('No se puede crear un tratamiento con el nombre "Cuenta General"', 400);
  }

  const createdTreatments = [];
  const errors: string[] = [];

  for (const nombre of nombres) {
    const trimmedName = (nombre as string).trim();
    if (!trimmedName) continue;

    // Create treatment
    const { data: treatment, error: tError } = await supabase
      .from("tratamientos")
      .insert([
        {
          nombre: trimmedName,
          paciente_id,
          doctor_id,
          fecha_inicio: fecha_inicio || new Date().toISOString().split("T")[0],
          estado: "en_progreso",
          costo_total: 0,
          diagnostico: diagnostico || null,
          organization_id: orgId,
        },
      ])
      .select()
      .single();

    if (tError) {
      errors.push(`Error creando "${trimmedName}": ${tError.message}`);
      continue;
    }

    // Create stages if provided
    if (etapas && Array.isArray(etapas) && etapas.length > 0) {
      const stagesToInsert = etapas.map(
        (e: { numero_etapa: number; nombre: string; descripcion?: string }, idx: number) => ({
          tratamiento_id: treatment.id,
          numero_etapa: e.numero_etapa || idx + 1,
          nombre: e.nombre || `Etapa ${idx + 1}`,
          descripcion: e.descripcion || "",
          estado: "pendiente",
          organization_id: orgId,
        })
      );

      const { error: sError } = await supabase
        .from("etapas")
        .insert(stagesToInsert);

      if (sError) {
        errors.push(`Tratamiento "${trimmedName}" creado, pero error en etapas: ${sError.message}`);
      }
    }

    createdTreatments.push(treatment);
  }

  if (createdTreatments.length === 0 && errors.length > 0) {
    return errorResponse(errors.join("; "), 500);
  }

  return jsonResponse(
    {
      data: createdTreatments,
      errors: errors.length > 0 ? errors : undefined,
    },
    { status: 201 }
  );
}
