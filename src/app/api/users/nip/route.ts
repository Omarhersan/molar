import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { jsonResponse, errorResponse } from "@/lib/api-response";
import crypto from "node:crypto";

// ---------------------------------------------------------------------------
// PBKDF2 hashing
// ---------------------------------------------------------------------------

const PBKDF2_ITERATIONS = 100_000;
const KEY_LENGTH = 64;
const DIGEST = "sha512";

function hashNip(nip: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto
    .pbkdf2Sync(nip, salt, PBKDF2_ITERATIONS, KEY_LENGTH, DIGEST)
    .toString("hex");
  return `${salt}:${derived}`;
}

function verifyNip(nip: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const derived = crypto
    .pbkdf2Sync(nip, salt, PBKDF2_ITERATIONS, KEY_LENGTH, DIGEST)
    .toString("hex");
  return crypto.timingSafeEqual(
    Buffer.from(hash, "hex"),
    Buffer.from(derived, "hex")
  );
}

// ---------------------------------------------------------------------------
// Rate limiting (in-memory, per-process)
// ---------------------------------------------------------------------------

const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 5 * 60 * 1000; // 5 minutes

interface AttemptRecord {
  count: number;
  firstAttempt: number;
  lockedUntil: number | null;
}

const failedAttempts = new Map<string, AttemptRecord>();

function checkRateLimit(userId: string): {
  allowed: boolean;
  remaining: number;
} {
  const now = Date.now();
  const record = failedAttempts.get(userId);
  if (!record) return { allowed: true, remaining: MAX_ATTEMPTS };

  if (record.lockedUntil && now < record.lockedUntil) {
    return { allowed: false, remaining: 0 };
  }
  if (record.lockedUntil && now >= record.lockedUntil) {
    failedAttempts.delete(userId);
    return { allowed: true, remaining: MAX_ATTEMPTS };
  }

  return { allowed: true, remaining: MAX_ATTEMPTS - record.count };
}

function recordFailure(userId: string): number {
  const now = Date.now();
  const record = failedAttempts.get(userId) || {
    count: 0,
    firstAttempt: now,
    lockedUntil: null,
  };
  record.count++;
  if (record.count >= MAX_ATTEMPTS) {
    record.lockedUntil = now + LOCKOUT_MS;
  }
  failedAttempts.set(userId, record);
  return MAX_ATTEMPTS - record.count;
}

// ---------------------------------------------------------------------------
// Route handler
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return errorResponse("No autenticado", 401);

  try {
    const { action, nip, nip_confirm, firma } = await request.json();
    const admin = createAdminClient();

    const { data: usuario } = await admin
      .from("usuarios")
      .select(
        "id, rol, nip_hash, firma_registrada, nip_configurado_at"
      )
      .eq("id", session.user.id)
      .eq("organization_id", session.organizationId)
      .single();

    if (!usuario) return errorResponse("Usuario no encontrado", 404);

    // ----- SETUP -----
    if (action === "setup") {
      if (usuario.rol !== "doctor") {
        return errorResponse(
          "Solo doctores pueden configurar NIP",
          403
        );
      }
      if (!nip || !/^\d{4}$/.test(nip)) {
        return errorResponse("NIP debe ser 4 dígitos", 400);
      }
      if (nip !== nip_confirm) {
        return errorResponse("NIP y confirmación no coinciden", 400);
      }
      if (!firma || !firma.startsWith("data:image")) {
        return errorResponse("Firma requerida", 400);
      }

      const nipHash = hashNip(nip);
      const { error } = await admin
        .from("usuarios")
        .update({
          nip_hash: nipHash,
          firma_registrada: firma,
          nip_configurado_at: new Date().toISOString(),
        })
        .eq("id", usuario.id);

      if (error) return errorResponse("Error al guardar NIP", 500);

      // Clear any failed attempts
      failedAttempts.delete(usuario.id);

      return jsonResponse({ success: true });
    }

    // ----- VERIFY -----
    if (action === "verify") {
      if (!usuario.nip_hash) {
        return errorResponse("NIP no configurado", 400);
      }

      const rateCheck = checkRateLimit(usuario.id);
      if (!rateCheck.allowed) {
        return errorResponse(
          "Demasiados intentos. Espera 5 minutos.",
          429
        );
      }

      if (!nip || !/^\d{4}$/.test(nip)) {
        return errorResponse("NIP debe ser 4 dígitos", 400);
      }

      if (!verifyNip(nip, usuario.nip_hash)) {
        const remaining = recordFailure(usuario.id);
        return jsonResponse(
          {
            success: false,
            error: "NIP incorrecto",
            remaining: Math.max(remaining, 0),
          },
          { status: 401 }
        );
      }

      // Success — clear attempts
      failedAttempts.delete(usuario.id);

      return jsonResponse({
        success: true,
        firma: usuario.firma_registrada,
      });
    }

    return errorResponse(`Acción desconocida: ${action}`, 400);
  } catch (e: unknown) {
    const message =
      e instanceof Error ? e.message : "Error interno";
    return errorResponse(message, 500);
  }
}
