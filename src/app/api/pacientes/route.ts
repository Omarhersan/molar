import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { jsonResponse, errorResponse } from "@/lib/api-response";
import { escapePostgrestSearch } from "@/lib/sanitize";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const url = request.nextUrl;
  const supabase = await createClient();
  const orgId = session.organizationId;

  // Detail mode — single patient by ID
  const detailId = url.searchParams.get("detail_id");
  if (detailId) {
    const { data, error } = await supabase
      .from("pacientes")
      .select("*")
      .eq("id", detailId)
      .eq("organization_id", orgId)
      .is("deleted_at", null)
      .single();

    if (error) return errorResponse(error.message, 500);
    return jsonResponse({
      data: data ? [data] : [],
      total: data ? 1 : 0,
      page: 1,
    });
  }

  const page = parseInt(url.searchParams.get("page") || "1");
  const limit = parseInt(url.searchParams.get("limit") || "20");
  const search = url.searchParams.get("search");
  const offset = (page - 1) * limit;

  let data: Record<string, unknown>[] | null = null;
  let count: number | null = null;

  if (search) {
    const safeTerm = search.trim().slice(0, 100);

    // Try RPC search first (full-text / trigram if available)
    const { data: rpcData, error: rpcError } = await supabase.rpc(
      "search_pacientes",
      {
        search_term: safeTerm,
        lim: limit,
        off_set: offset,
        org_id: orgId,
      }
    );

    if (rpcError) {
      // Fallback: ilike search across key fields
      const safe = escapePostgrestSearch(safeTerm);
      const { data: likeData, count: likeCount } = await supabase
        .from("pacientes")
        .select(
          "id, nombre, apellidos, expediente, telefono_principal, email, datos_confirmados, created_at, updated_at",
          { count: "exact" }
        )
        .eq("organization_id", orgId)
        .is("deleted_at", null)
        .or(
          `nombre.ilike.%${safe}%,apellidos.ilike.%${safe}%,expediente.ilike.%${safe}%,telefono_principal.ilike.%${safe}%`
        )
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

      data = likeData;
      count = likeCount;
    } else {
      data = rpcData;
      count = data?.length ?? 0;
    }
  } else {
    // Default: paginated list
    const result = await supabase
      .from("pacientes")
      .select(
        "id, nombre, apellidos, expediente, telefono_principal, email, datos_confirmados, created_at, updated_at",
        { count: "exact" }
      )
      .eq("organization_id", orgId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    data = result.data;
    count = result.count;
  }

  // Enrich with primera_cita and datos_desactualizados flags
  const ids = (data || []).map((p) => p.id as string);
  let citasSet = new Set<string>();

  if (ids.length > 0) {
    const { data: citas } = await supabase
      .from("consultas")
      .select("paciente_id")
      .eq("organization_id", orgId)
      .in("paciente_id", ids);

    citasSet = new Set((citas || []).map((c) => c.paciente_id));
  }

  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

  const enriched = (data || []).map((p) => ({
    ...p,
    datos_desactualizados:
      !p.datos_confirmados ||
      (p.updated_at
        ? new Date(p.updated_at as string) < oneYearAgo
        : true),
    primera_cita: !citasSet.has(p.id as string),
  }));

  return jsonResponse({
    data: enriched,
    total: count,
    page,
    limit,
    totalPages: Math.ceil((count || 0) / limit),
  });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const body = await request.json();
  const supabase = await createClient();
  const orgId = session.organizationId;

  // Dedup check: same nombre+apellidos in the last 60 seconds
  if (body.nombre && body.apellidos) {
    const since = new Date(Date.now() - 60_000).toISOString();
    const { data: existing } = await supabase
      .from("pacientes")
      .select("*")
      .eq("organization_id", orgId)
      .eq("nombre", body.nombre)
      .eq("apellidos", body.apellidos)
      .gte("created_at", since)
      .is("deleted_at", null)
      .limit(1);

    if (existing && existing.length > 0) {
      return jsonResponse(existing, { status: 201 });
    }
  }

  const { data, error } = await supabase
    .from("pacientes")
    .insert([{ ...body, organization_id: orgId }])
    .select();

  if (error) return errorResponse(error.message, 500);
  return jsonResponse(data, { status: 201 });
}

export async function PUT(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const body = await request.json();
  const { id, ...updateData } = body;
  if (!id) return errorResponse("ID requerido", 400);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("pacientes")
    .update(updateData)
    .eq("id", id)
    .eq("organization_id", session.organizationId)
    .select();

  if (error) return errorResponse(error.message, 500);
  return jsonResponse(data);
}

export async function DELETE(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const { id } = await request.json();
  if (!id) return errorResponse("ID requerido", 400);

  const supabase = await createClient();
  const { error } = await supabase
    .from("pacientes")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("organization_id", session.organizationId);

  if (error) return errorResponse(error.message, 500);
  return jsonResponse({ success: true });
}
