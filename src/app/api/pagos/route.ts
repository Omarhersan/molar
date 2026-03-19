import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { jsonResponse, errorResponse } from "@/lib/api-response";
import { updatePresupuestoPagosStatus } from "@/lib/paymentService";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const supabase = await createClient();
  const orgId = session.organizationId;
  const url = request.nextUrl;

  const pacienteId = url.searchParams.get("paciente_id");
  const fechaDesde = url.searchParams.get("fecha_desde");
  const fechaHasta = url.searchParams.get("fecha_hasta");
  const page = parseInt(url.searchParams.get("page") || "1", 10);
  const limit = parseInt(url.searchParams.get("limit") || "50", 10);
  const offset = (page - 1) * limit;

  let query = supabase
    .from("pagos")
    .select(
      `*,
       paciente:pacientes(id, nombre, apellidos, expediente),
       tratamiento:tratamientos(id, nombre),
       usuario:usuarios!registrado_por_usuario_id(id, nombre, apellidos),
       pago_items(id, concepto, cantidad, monto_unitario)`,
      { count: "exact" }
    )
    .eq("organization_id", orgId)
    .order("fecha", { ascending: false })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (pacienteId) {
    query = query.eq("paciente_id", pacienteId);
  }
  if (fechaDesde) {
    query = query.gte("fecha", fechaDesde);
  }
  if (fechaHasta) {
    query = query.lte("fecha", fechaHasta);
  }

  const { data, error, count } = await query;
  if (error) return errorResponse(error.message, 500);

  return jsonResponse({
    data,
    pagination: {
      page,
      limit,
      total: count || 0,
      totalPages: Math.ceil((count || 0) / limit),
    },
  });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const supabase = await createClient();
  const orgId = session.organizationId;

  try {
    const body = await request.json();

    const {
      paciente_id,
      tratamiento_id,
      monto,
      metodo_pago,
      fecha,
      notas,
      requiere_factura,
      items,
    } = body;

    if (!paciente_id) return errorResponse("Paciente requerido", 400);
    if (!monto || Number(monto) <= 0)
      return errorResponse("Monto debe ser mayor a 0", 400);
    if (
      !metodo_pago ||
      !["efectivo", "tarjeta_credito", "tarjeta_debito", "transferencia"].includes(
        metodo_pago
      )
    )
      return errorResponse("Método de pago inválido", 400);

    // Verify patient belongs to org
    const { data: paciente } = await supabase
      .from("pacientes")
      .select("id")
      .eq("id", paciente_id)
      .eq("organization_id", orgId)
      .single();

    if (!paciente) return errorResponse("Paciente no encontrado", 404);

    // If tratamiento_id provided, verify it belongs to org
    if (tratamiento_id) {
      const { data: tratamiento } = await supabase
        .from("tratamientos")
        .select("id")
        .eq("id", tratamiento_id)
        .eq("organization_id", orgId)
        .single();

      if (!tratamiento)
        return errorResponse("Tratamiento no encontrado", 404);
    }

    // Insert payment
    const { data: pago, error: pagoError } = await supabase
      .from("pagos")
      .insert([
        {
          paciente_id,
          tratamiento_id: tratamiento_id || null,
          monto: Number(monto),
          metodo_pago,
          fecha: fecha || new Date().toISOString().split("T")[0],
          notas: notas || null,
          requiere_factura: requiere_factura || false,
          registrado_por_usuario_id: session.user.id,
          organization_id: orgId,
        },
      ])
      .select()
      .single();

    if (pagoError) return errorResponse(pagoError.message, 500);

    // Insert pago_items if provided
    if (items && Array.isArray(items) && items.length > 0) {
      const pagoItems = items.map(
        (item: { concepto: string; cantidad: number; monto_unitario: number }) => ({
          pago_id: pago.id,
          concepto: item.concepto,
          cantidad: Number(item.cantidad) || 1,
          monto_unitario: Number(item.monto_unitario) || 0,
        })
      );

      const { error: itemsError } = await supabase
        .from("pago_items")
        .insert(pagoItems);

      if (itemsError) {
        console.error("Error inserting pago_items:", itemsError.message);
      }
    }

    // Recalculate treatment balance via RPC if treatment linked
    if (tratamiento_id) {
      const { error: rpcError } = await supabase.rpc(
        "recalculate_treatment_balance",
        { p_tratamiento_id: tratamiento_id }
      );
      if (rpcError) {
        console.error("Error recalculating balance:", rpcError.message);
      }
    }

    // Update presupuesto pagos status (waterfall)
    await updatePresupuestoPagosStatus(paciente_id);

    return jsonResponse(pago, { status: 201 });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Error interno";
    return errorResponse(message, 500);
  }
}

export async function PUT(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  // Only owner/admin can update payments
  if (!["owner", "admin"].includes(session.role)) {
    return errorResponse("No autorizado", 403);
  }

  const supabase = await createClient();
  const orgId = session.organizationId;

  try {
    const body = await request.json();
    const { id, ...updateData } = body;

    if (!id) return errorResponse("ID requerido", 400);

    // Remove fields that shouldn't be updated directly
    delete updateData.organization_id;
    delete updateData.usuario_id;
    delete updateData.created_at;

    const { data, error } = await supabase
      .from("pagos")
      .update(updateData)
      .eq("id", id)
      .eq("organization_id", orgId)
      .select();

    if (error) return errorResponse(error.message, 500);
    if (!data || data.length === 0)
      return errorResponse("Pago no encontrado", 404);

    // Recalculate if treatment linked
    const pago = data[0];
    if (pago.tratamiento_id) {
      await supabase.rpc("recalculate_treatment_balance", {
        p_tratamiento_id: pago.tratamiento_id,
      });
    }

    if (pago.paciente_id) {
      await updatePresupuestoPagosStatus(pago.paciente_id);
    }

    return jsonResponse(data);
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Error interno";
    return errorResponse(message, 500);
  }
}

export async function DELETE(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  const supabase = await createClient();
  const orgId = session.organizationId;

  try {
    const { id } = await request.json();
    if (!id) return errorResponse("ID requerido", 400);

    // Fetch pago before delete for recalculation
    const { data: pago } = await supabase
      .from("pagos")
      .select("id, paciente_id, tratamiento_id")
      .eq("id", id)
      .eq("organization_id", orgId)
      .single();

    if (!pago) return errorResponse("Pago no encontrado", 404);

    // Delete pago_items first
    await supabase.from("pago_items").delete().eq("pago_id", id);

    // Delete the payment
    const { error } = await supabase
      .from("pagos")
      .delete()
      .eq("id", id)
      .eq("organization_id", orgId);

    if (error) return errorResponse(error.message, 500);

    // Recalculate treatment balance
    if (pago.tratamiento_id) {
      await supabase.rpc("recalculate_treatment_balance", {
        p_tratamiento_id: pago.tratamiento_id,
      });
    }

    // Update presupuesto pagos status
    await updatePresupuestoPagosStatus(pago.paciente_id);

    return jsonResponse({ success: true });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : "Error interno";
    return errorResponse(message, 500);
  }
}
