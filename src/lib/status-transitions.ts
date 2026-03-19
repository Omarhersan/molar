/**
 * Valid state transitions for appointments.
 * Ported from Recepción's STATUS_TRANSITIONS.
 */
export const STATUS_TRANSITIONS: Record<string, string[]> = {
  programada: ["confirmada", "cancelada", "no_asistio"],
  confirmada: ["completada", "cancelada", "no_asistio"],
  cancelada: ["programada"],
  no_asistio: ["programada"],
};

/**
 * Check if a status transition is valid.
 * Blocks re-activating a cancelled appointment that was rescheduled.
 */
export function canTransition(
  from: string,
  to: string,
  motivoCancelacion?: string | null
): boolean {
  const allowed = STATUS_TRANSITIONS[from];
  if (!allowed || !allowed.includes(to)) return false;

  // Cannot reactivate a rescheduled appointment
  if (from === "cancelada" && to === "programada" && motivoCancelacion === "reagendado") {
    return false;
  }

  return true;
}
