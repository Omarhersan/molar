import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { jsonResponse, errorResponse } from "@/lib/api-response";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const supabase = await createClient();
  const orgId = session.organizationId;
  const url = request.nextUrl;

  const page = parseInt(url.searchParams.get("page") || "1");
  const limit = parseInt(url.searchParams.get("limit") || "20");
  const search = url.searchParams.get("search");
  const offset = (page - 1) * limit;

  let data: unknown[] | null = null;
  let count: number | null = null;
  let error: { message: string } | null = null;

  if (search) {
    const safeTerm = search.trim().slice(0, 100);

    const result = await supabase
      .from("presupuestos")
      .select(
        "*, paciente:pacientes!inner(nombre, apellidos), items:presupuesto_items(count), pagos:presupuesto_pagos(count)",
        { count: "exact" }
      )
      .eq("organization_id", orgId)
      .or(
        `nombre.ilike.%${safeTerm}%,apellidos.ilike.%${safeTerm}%`,
        { referencedTable: "pacientes" }
      )
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    data = result.data;
    count = result.count;
    error = result.error;
  } else {
    const result = await supabase
      .from("presupuestos")
      .select(
        "*, paciente:pacientes(nombre, apellidos), items:presupuesto_items(count), pagos:presupuesto_pagos(count)",
        { count: "exact" }
      )
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    data = result.data;
    count = result.count;
    error = result.error;
  }

  if (error) return errorResponse(error.message, 500);

  return jsonResponse({
    data: data || [],
    total: count || 0,
    page,
    limit,
    totalPages: Math.ceil((count || 0) / limit),
  });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  try {
    const body = await request.json();
    const { paciente_id, titulo, monto_total, items, pagos, tratamiento_id } = body;
    const supabase = await createClient();
    const orgId = session.organizationId;

    if (!paciente_id) return errorResponse("Paciente requerido", 400);
    if (!titulo) return errorResponse("Titulo requerido", 400);
    if (!items || !Array.isArray(items) || items.length === 0) {
      return errorResponse("Agrega al menos un concepto", 400);
    }

    // 1. Create presupuesto
    const { data: presupuesto, error } = await supabase
      .from("presupuestos")
      .insert({
        paciente_id,
        titulo,
        monto_total,
        estado: "borrador",
        tratamiento_id: tratamiento_id || null,
        organization_id: orgId,
      })
      .select()
      .single();

    if (error) return errorResponse(error.message, 500);

    // 2. Create items
    const itemsToInsert = items.map(
      (item: { descripcion: string; costo: number; cantidad: number }) => ({
        presupuesto_id: presupuesto.id,
        descripcion: item.descripcion,
        costo_unitario: item.costo,
        cantidad: item.cantidad,
        organization_id: orgId,
      })
    );

    const { error: itemsError } = await supabase
      .from("presupuesto_items")
      .insert(itemsToInsert);
    if (itemsError) return errorResponse(itemsError.message, 500);

    // 3. Create payment schedule
    if (pagos && Array.isArray(pagos) && pagos.length > 0) {
      const pagosToInsert = pagos.map(
        (pago: { descripcion: string; fecha_vencimiento: string; monto: number }) => ({
          presupuesto_id: presupuesto.id,
          descripcion: pago.descripcion,
          fecha_vencimiento: pago.fecha_vencimiento,
          monto: pago.monto,
          estado: "pendiente",
          organization_id: orgId,
        })
      );

      const { error: pagosError } = await supabase
        .from("presupuesto_pagos")
        .insert(pagosToInsert);
      if (pagosError) return errorResponse(pagosError.message, 500);
    }

    return jsonResponse({ success: true, id: presupuesto.id }, { status: 201 });
  } catch {
    return errorResponse("Error al crear presupuesto", 500);
  }
}
