import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { jsonResponse, errorResponse } from "@/lib/api-response";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const { id } = await params;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("pacientes")
    .select(
      `*, tratamientos (id, nombre, estado, costo_total, saldo_pendiente)`
    )
    .eq("id", id)
    .eq("organization_id", session.organizationId)
    .single();

  if (error) {
    return errorResponse(
      error.message,
      error.code === "PGRST116" ? 404 : 500
    );
  }

  return jsonResponse({ data });
}
