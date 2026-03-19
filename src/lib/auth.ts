import { createClient } from "@/lib/supabase/server";
import type { Role } from "@/config/permissions";
import { MAX_SESSION_DURATION } from "@/config/permissions";

export interface UserSession {
  user: { id: string; email: string };
  role: Role;
  organizationId: string;
  nipConfigured: boolean;
}

export async function getSession(): Promise<UserSession | null> {
  const supabase = await createClient();

  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;

  const { data: userData } = await supabase
    .from('usuarios')
    .select('rol, organization_id, last_activity, nip_configurado_at')
    .eq('id', user.id)
    .single();

  if (!userData) return null;

  // Check session expiration
  const lastActivity = new Date(userData.last_activity);
  const timeSinceLastActivity = Date.now() - lastActivity.getTime();
  if (timeSinceLastActivity > MAX_SESSION_DURATION) {
    await supabase.auth.signOut();
    return null;
  }

  // Fire-and-forget: update last_activity
  supabase
    .from('usuarios')
    .update({ last_activity: new Date().toISOString() })
    .eq('id', user.id)
    .then(() => {});

  return {
    user: { id: user.id, email: user.email! },
    role: userData.rol as Role,
    organizationId: userData.organization_id,
    nipConfigured: !!userData.nip_configurado_at,
  };
}

const ERROR_MESSAGES: Record<string, string> = {
  "Invalid login credentials": "Credenciales inv\u00e1lidas",
  "Email not confirmed": "Email no confirmado",
  "User not found": "Usuario no encontrado",
};

export function getAuthErrorMessage(error: string): string {
  return ERROR_MESSAGES[error] || "Error al iniciar sesi\u00f3n. Intenta de nuevo.";
}
