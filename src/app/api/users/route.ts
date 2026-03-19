import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { jsonResponse, errorResponse } from "@/lib/api-response";
import { escapePostgrestSearch } from "@/lib/sanitize";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const url = request.nextUrl;
  const page = parseInt(url.searchParams.get("page") || "1");
  const limit = parseInt(url.searchParams.get("limit") || "20");
  const search = url.searchParams.get("search") || "";
  const role = url.searchParams.get("role") || "";
  const offset = (page - 1) * limit;

  const admin = createAdminClient();
  let query = admin
    .from("usuarios")
    .select("*", { count: "exact" })
    .eq("organization_id", session.organizationId);

  if (search) {
    const safe = escapePostgrestSearch(search);
    query = query.or(
      `nombre.ilike.%${safe}%,apellidos.ilike.%${safe}%,email.ilike.%${safe}%`
    );
  }
  if (role) query = query.eq("rol", role);

  const { data, count, error } = await query
    .range(offset, offset + limit - 1)
    .order("created_at", { ascending: false });

  if (error) return errorResponse(error.message, 500);

  return jsonResponse({
    users: data,
    total: count,
    page,
    totalPages: Math.ceil((count || 0) / limit),
  });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  try {
    const { email, password, nombre, apellidos, rol, telefono } =
      await request.json();
    if (!email || !password || !nombre || !apellidos || !rol) {
      return errorResponse("Campos requeridos faltantes", 400);
    }

    const admin = createAdminClient();

    // Create auth user
    let authUser;
    const { data: authData, error: authError } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { nombre, apellidos, rol },
      });

    if (authError) {
      if (authError.message?.includes("already been registered")) {
        // Recover orphan: find existing user by email
        const { data: listData } = await admin.auth.admin.listUsers();
        const existing = listData?.users?.find(
          (u: { email?: string }) => u.email === email
        );
        if (!existing)
          return errorResponse("Usuario existe pero no se encontró", 500);
        const { data: updated, error: updateError } =
          await admin.auth.admin.updateUserById(existing.id, {
            password,
            email_confirm: true,
            user_metadata: { nombre, apellidos, rol },
          });
        if (updateError) return errorResponse(updateError.message, 500);
        authUser = updated.user;
      } else {
        return errorResponse(authError.message, 500);
      }
    } else {
      authUser = authData.user;
    }

    // Upsert usuario record WITH organization_id
    const { error: dbError } = await admin.from("usuarios").upsert({
      id: authUser!.id,
      email,
      nombre,
      apellidos,
      rol,
      telefono: telefono || null,
      estado: "activo",
      organization_id: session.organizationId,
      password_hash: "MANAGED_BY_SUPABASE_AUTH",
    });

    if (dbError) return errorResponse(dbError.message, 500);

    return jsonResponse({ success: true, user: authUser }, { status: 201 });
  } catch (e: unknown) {
    const message =
      e instanceof Error ? e.message : "Error interno";
    return errorResponse(message, 500);
  }
}
