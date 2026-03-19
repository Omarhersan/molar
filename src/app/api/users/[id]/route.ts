import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { jsonResponse, errorResponse } from "@/lib/api-response";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);
  const { id } = await params;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("usuarios")
    .select("*")
    .eq("id", id)
    .eq("organization_id", session.organizationId)
    .single();

  if (error) return errorResponse("Usuario no encontrado", 404);
  return jsonResponse(data);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);
  const { id } = await params;

  try {
    const body = await request.json();
    const { email, password, ...profileData } = body;
    const admin = createAdminClient();

    // Verify user belongs to org
    const { data: existingUser } = await admin
      .from("usuarios")
      .select("id")
      .eq("id", id)
      .eq("organization_id", session.organizationId)
      .single();
    if (!existingUser) return errorResponse("Usuario no encontrado", 404);

    // Update auth if needed
    if (email || password) {
      const updateAttrs: Record<string, string> = {};
      if (email) updateAttrs.email = email;
      if (password) updateAttrs.password = password;
      try {
        await admin.auth.admin.updateUserById(id, updateAttrs);
      } catch (authErr: unknown) {
        const code = (authErr as { code?: string })?.code;
        const status = (authErr as { status?: number })?.status;
        if (code !== "user_not_found" && status !== 404) throw authErr;
        // Auth user not found — just update profile
        if (email) profileData.email = email;
      }
    }

    // Update profile
    if (Object.keys(profileData).length > 0) {
      const { error: dbError } = await admin
        .from("usuarios")
        .update(profileData)
        .eq("id", id)
        .eq("organization_id", session.organizationId);
      if (dbError) throw dbError;
    }

    // Check orphan appointments if deactivating doctor
    let warning: string | undefined;
    if (profileData.estado === "inactivo") {
      const { data: user } = await admin
        .from("usuarios")
        .select("rol")
        .eq("id", id)
        .single();
      if (user?.rol === "doctor") {
        const today = new Date().toLocaleDateString("en-CA", {
          timeZone: "America/Mexico_City",
        });
        const { count } = await admin
          .from("consultas")
          .select("*", { count: "exact", head: true })
          .eq("doctor_id", id)
          .eq("organization_id", session.organizationId)
          .gte("fecha", today)
          .in("estado", ["programada", "confirmada"])
          .is("deleted_at", null);
        if (count && count > 0)
          warning = `Este doctor tiene ${count} cita(s) pendiente(s)`;
      }
    }

    return jsonResponse({ success: true, warning });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Error interno";
    return errorResponse(message, 500);
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);
  const { id } = await params;

  try {
    const admin = createAdminClient();

    // Verify belongs to org
    const { data: existingUser } = await admin
      .from("usuarios")
      .select("id, rol")
      .eq("id", id)
      .eq("organization_id", session.organizationId)
      .single();
    if (!existingUser) return errorResponse("Usuario no encontrado", 404);

    // Ban in auth
    try {
      await admin.auth.admin.updateUserById(id, {
        ban_duration: "876000h",
      });
    } catch (authErr: unknown) {
      const code = (authErr as { code?: string })?.code;
      const status = (authErr as { status?: number })?.status;
      if (code !== "user_not_found" && status !== 404) throw authErr;
    }

    // Soft delete
    await admin
      .from("usuarios")
      .update({ estado: "inactivo" })
      .eq("id", id)
      .eq("organization_id", session.organizationId);

    // Check orphan appointments
    let warning: string | undefined;
    if (existingUser.rol === "doctor") {
      const today = new Date().toLocaleDateString("en-CA", {
        timeZone: "America/Mexico_City",
      });
      const { count } = await admin
        .from("consultas")
        .select("*", { count: "exact", head: true })
        .eq("doctor_id", id)
        .eq("organization_id", session.organizationId)
        .gte("fecha", today)
        .in("estado", ["programada", "confirmada"])
        .is("deleted_at", null);
      if (count && count > 0)
        warning = `Este doctor tiene ${count} cita(s) pendiente(s)`;
    }

    return jsonResponse({ success: true, warning });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Error interno";
    return errorResponse(message, 500);
  }
}
