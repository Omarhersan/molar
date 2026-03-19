import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { getAdminClient, getAuthenticatedClient, SEED } from './integration-helpers'
import type { SupabaseClient } from '@supabase/supabase-js'

describe('Batch 4: Public routes security audit', () => {
  let admin: SupabaseClient

  beforeAll(() => {
    admin = getAdminClient()
  })

  it('VULNERABILITY: /public/antecedentes can access any org patient medical history', async () => {
    // The public route uses createAdminClient() (service_role) which bypasses RLS.
    // It only checks if the patient exists, NOT which org they belong to.
    // An attacker with any valid paciente_id can read/write medical records.

    // Simulate what the route does: lookup patient by ID only
    const { data: orgAPatient, error } = await admin
      .from('pacientes')
      .select('id')
      .eq('id', SEED.PACIENTE_A1)
      .single()

    expect(error).toBeNull()
    expect(orgAPatient).toBeDefined()

    // Then read antecedentes for that patient - succeeds with no org check
    const { data: antecedentes, error: antError } = await admin
      .from('antecedentes_medicos')
      .select('*')
      .eq('paciente_id', SEED.PACIENTE_A1)
      .single()

    expect(antError).toBeNull()
    expect(antecedentes).toBeDefined()
    // GAP: No org validation. Any valid UUID exposes medical data.
  })

  it('VULNERABILITY: /public/pacientes can update any org patient data', async () => {
    // The public route uses createAdminClient() and accepts any paciente_id.
    // It reads the patient's org_id from the record itself but doesn't
    // validate it against any session or token.

    const { data, error } = await admin
      .from('pacientes')
      .select('id, organization_id')
      .eq('id', SEED.PACIENTE_B1)
      .single()

    expect(error).toBeNull()
    expect(data).toBeDefined()
    expect(data!.organization_id).toBe(SEED.ORG_B)
    // GAP: No authentication required. Any UUID works.
  })

  it('VULNERABILITY: v_saldo_paciente view leaks cross-org data', async () => {
    const clientA = await getAuthenticatedClient('admin@norte.test')

    // Try to read org_b patient balance from org_a user
    const { data } = await clientA
      .from('v_saldo_paciente')
      .select('*')
      .eq('paciente_id', SEED.PACIENTE_B1)
      .maybeSingle()

    // GAP CONFIRMED: The view does NOT respect RLS.
    // User from org_a CAN see org_b patient balance.
    // The /pacientes/saldo route uses this view without org validation.
    expect(data).not.toBeNull()
    expect(data!.organization_id).toBe(SEED.ORG_B)
  })

  it('datos_confirmados is always set to true on public update', async () => {
    // Simulate the public route behavior
    const { error: updateErr } = await admin
      .from('pacientes')
      .update({ datos_confirmados: true, telefono_principal: '9990001111' })
      .eq('id', SEED.PACIENTE_A1)

    expect(updateErr).toBeNull()

    const { data } = await admin
      .from('pacientes')
      .select('datos_confirmados')
      .eq('id', SEED.PACIENTE_A1)
      .single()

    expect(data?.datos_confirmados).toBe(true)

    // Restore original
    await admin
      .from('pacientes')
      .update({ datos_confirmados: false, telefono_principal: '9511234567' })
      .eq('id', SEED.PACIENTE_A1)
  })

  it('only whitelisted fields accepted by DB (service_role can update anything)', async () => {
    // The route filters fields, but at DB level the admin client has full access.
    // If an attacker bypasses the route, they can change ANY field.
    const { error } = await admin
      .from('pacientes')
      .update({ nombre: 'Hacked Name' })
      .eq('id', SEED.PACIENTE_A1)

    // DB allows it - protection is route-level only
    expect(error).toBeNull()

    // Restore
    await admin
      .from('pacientes')
      .update({ nombre: 'Maria' })
      .eq('id', SEED.PACIENTE_A1)
  })
})
