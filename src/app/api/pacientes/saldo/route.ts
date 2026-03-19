import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { jsonResponse, errorResponse } from "@/lib/api-response";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const pacienteId = request.nextUrl.searchParams.get("paciente_id");
  if (!pacienteId) return errorResponse("paciente_id requerido", 400);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("v_saldo_paciente")
    .select("*")
    .eq("paciente_id", pacienteId)
    .single();

  if (error) {
    // No rows found — return zeroed balance
    if (error.code === "PGRST116") {
      return jsonResponse({
        paciente_id: pacienteId,
        total_cargos: 0,
        total_pagos: 0,
        saldo_pendiente: 0,
      });
    }
    return errorResponse(error.message, 500);
  }

  return jsonResponse(data);
}
