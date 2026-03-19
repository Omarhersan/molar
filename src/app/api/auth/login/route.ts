import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { jsonResponse, errorResponse } from "@/lib/api-response";
import { getAuthErrorMessage } from "@/lib/auth";
import { DEFAULT_REDIRECT, type Role } from "@/config/permissions";

export async function POST(request: NextRequest) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return errorResponse("Email y contraseña son requeridos", 400);
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      return jsonResponse(
        { success: false, error: getAuthErrorMessage(error.message) },
        { status: 401 },
      );
    }

    if (!data.session) {
      return jsonResponse(
        { success: false, error: "No se pudo crear la sesión" },
        { status: 401 },
      );
    }

    // Get user role for redirect
    const admin = createAdminClient();
    const { data: userData } = await admin
      .from("usuarios")
      .select("rol")
      .eq("id", data.user.id)
      .single();

    // Update last_activity (fire and forget)
    admin
      .from("usuarios")
      .update({ last_activity: new Date().toISOString() })
      .eq("id", data.user.id)
      .then(() => {});

    const role = (userData?.rol as Role) || "recepcion";
    const redirectTo = DEFAULT_REDIRECT[role] || "/";

    return jsonResponse({ success: true, redirectTo });
  } catch {
    return errorResponse("Error del servidor. Intenta de nuevo.", 500);
  }
}
