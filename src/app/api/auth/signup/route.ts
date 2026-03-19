import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { jsonResponse, errorResponse } from "@/lib/api-response";

export async function POST(request: NextRequest) {
  try {
    const { clinicName, nombre, apellidos, email, password } =
      await request.json();

    if (!clinicName || !nombre || !apellidos || !email || !password) {
      return errorResponse("Todos los campos son requeridos", 400);
    }

    if (password.length < 6) {
      return errorResponse(
        "La contraseña debe tener al menos 6 caracteres",
        400,
      );
    }

    const admin = createAdminClient();

    // 1. Create organization
    const slug = clinicName
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      + "-" + Date.now().toString(36);

    const { data: org, error: orgError } = await admin
      .from("organizations")
      .insert({ name: clinicName, slug, plan: "free" })
      .select("id")
      .single();

    if (orgError || !org) {
      console.error("Signup org error:", orgError);
      return errorResponse("Error al crear la organización: " + (orgError?.message || "unknown"), 500);
    }

    // 2. Create auth user
    const { data: authData, error: authError } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });

    if (authError || !authData.user) {
      // Rollback org
      await admin.from("organizations").delete().eq("id", org.id);
      const msg = authError?.message?.includes("already been registered")
        ? "Este correo ya está registrado"
        : "Error al crear el usuario";
      return errorResponse(msg, 400);
    }

    // 3. Create usuario record
    const { error: userError } = await admin.from("usuarios").insert({
      id: authData.user.id,
      email,
      nombre,
      apellidos,
      rol: "owner",
      organization_id: org.id,
      last_activity: new Date().toISOString(),
    });

    if (userError) {
      console.error("Signup user error:", userError);
      // Rollback
      await admin.auth.admin.deleteUser(authData.user.id);
      await admin.from("organizations").delete().eq("id", org.id);
      return errorResponse("Error al crear el perfil de usuario: " + userError.message, 500);
    }

    // 4. Sign in the user
    const supabase = await createClient();
    await supabase.auth.signInWithPassword({ email, password });

    return jsonResponse({ success: true, redirectTo: "/agenda" });
  } catch {
    return errorResponse("Error del servidor. Intenta de nuevo.", 500);
  }
}
