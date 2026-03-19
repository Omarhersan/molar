import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { inject } from 'vitest'

// Well-known test data IDs from seed.sql
export const SEED = {
  ORG_A: '11111111-1111-1111-1111-111111111111',
  ORG_B: '22222222-2222-2222-2222-222222222222',

  ADMIN_A: 'aa000000-0000-0000-0000-000000000001',
  ADMIN_B: 'bb000000-0000-0000-0000-000000000001',
  DOCTOR_A: 'dd000000-0000-0000-0000-000000000001',

  PACIENTE_A1: 'aaa00000-0000-0000-0000-000000000001',
  PACIENTE_A2: 'aaa00000-0000-0000-0000-000000000002',
  PACIENTE_B1: 'bbb00000-0000-0000-0000-000000000001',
  PACIENTE_B2: 'bbb00000-0000-0000-0000-000000000002',

  CATALOGO_A: 'cca00000-0000-0000-0000-000000000001',
  CATALOGO_B: 'ccb00000-0000-0000-0000-000000000001',

  TRATAMIENTO_A1: 'fade0000-0000-0000-0000-000000000001',
  TRATAMIENTO_B1: 'fade0000-0000-0000-0000-000000000002',

  ETAPA_A1: 'eea00000-0000-0000-0000-000000000001',
  EVOLUCION_A1: 'face0000-0000-0000-0000-000000000001',

  PAGO_A1: 'bade0000-0000-0000-0000-000000000001',
  PAGO_ITEM_A1: 'bade0000-0000-0000-0000-000000000011',

  CARGO_A1: 'cafe0000-0000-0000-0000-000000000001',

  PRESUPUESTO_A1: 'dace0000-0000-0000-0000-000000000001',
  PRESUPUESTO_ITEM_A1: 'dace0000-0000-0000-0000-000000000011',

  CONSULTA_A1: 'ccc00000-0000-0000-0000-000000000001',

  ANTECEDENTE_A1: 'abed0000-0000-0000-0000-000000000001',
} as const

export const TEST_PASSWORD = 'password123'

/**
 * Creates a Supabase client with service_role key (bypasses RLS).
 */
export function getAdminClient(): SupabaseClient {
  return createClient(
    inject('supabaseUrl'),
    inject('supabaseServiceKey'),
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

/**
 * Creates a Supabase client with anon key (subject to RLS).
 */
export function getAnonClient(): SupabaseClient {
  return createClient(
    inject('supabaseUrl'),
    inject('supabaseAnonKey'),
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

/**
 * Signs in as a user and returns an authenticated Supabase client.
 * The returned client is subject to RLS policies.
 */
export async function getAuthenticatedClient(
  email: string,
  password: string = TEST_PASSWORD
): Promise<SupabaseClient> {
  const client = getAnonClient()
  const { error } = await client.auth.signInWithPassword({ email, password })
  if (error) throw new Error(`Auth failed for ${email}: ${error.message}`)
  return client
}
