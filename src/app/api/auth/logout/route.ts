import { createClient } from "@/lib/supabase/server";
import { jsonResponse, errorResponse } from "@/lib/api-response";

export async function POST() {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
    return jsonResponse({
      success: true,
      message: "Sesión cerrada",
      redirectTo: "/login",
    });
  } catch {
    return errorResponse("Error al cerrar sesión", 500);
  }
}
