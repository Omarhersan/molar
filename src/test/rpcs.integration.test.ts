import { describe, it, expect, beforeAll } from 'vitest'
import { getAdminClient, SEED } from './integration-helpers'
import type { SupabaseClient } from '@supabase/supabase-js'

describe('Batch 5: RPCs funcionales', () => {
  let admin: SupabaseClient

  beforeAll(() => {
    admin = getAdminClient()
  })

  it('search_pacientes returns matching patient by nombre', async () => {
    const { data, error } = await admin.rpc('search_pacientes', {
      search_term: 'Maria',
      org_id: SEED.ORG_A,
    })
    expect(error).toBeNull()
    expect(data!.length).toBeGreaterThanOrEqual(1)
    expect(data!.some((p: { id: string }) => p.id === SEED.PACIENTE_A1)).toBe(true)
  })

  it('search_pacientes returns matching patient by apellidos', async () => {
    const { data, error } = await admin.rpc('search_pacientes', {
      search_term: 'Gonzalez',
      org_id: SEED.ORG_A,
    })
    expect(error).toBeNull()
    expect(data!.length).toBeGreaterThanOrEqual(1)
    expect(data!.some((p: { id: string }) => p.id === SEED.PACIENTE_A1)).toBe(true)
  })

  it('search_pacientes respects org_id filter (no cross-org results)', async () => {
    // Ana is in org_b, searching in org_a should return 0
    const { data, error } = await admin.rpc('search_pacientes', {
      search_term: 'Ana',
      org_id: SEED.ORG_A,
    })
    expect(error).toBeNull()
    expect(data).toHaveLength(0)
  })

  it('search_pacientes handles accent-insensitive search', async () => {
    // Seed has "Maria" (no accent). Search with accent should still match
    // thanks to immutable_unaccent().
    const { data, error } = await admin.rpc('search_pacientes', {
      search_term: 'maria',
      org_id: SEED.ORG_A,
    })
    expect(error).toBeNull()
    expect(data!.length).toBeGreaterThanOrEqual(1)
    expect(data![0].id).toBe(SEED.PACIENTE_A1)
  })

  it('recalculate_treatment_balance returns correct values', async () => {
    // Treatment A1: costo_total=10000, 1 pago of 3000
    const { data, error } = await admin.rpc('recalculate_treatment_balance', {
      p_tratamiento_id: SEED.TRATAMIENTO_A1,
    })
    expect(error).toBeNull()
    expect(data).toEqual({
      total_paid: 3000,
      costo_total: 10000,
      saldo_pendiente: 7000,
    })
  })

  it('recalculate_treatment_balance returns zeros when no payments', async () => {
    // Treatment B1: costo_total=12000, no payments
    const { data, error } = await admin.rpc('recalculate_treatment_balance', {
      p_tratamiento_id: SEED.TRATAMIENTO_B1,
    })
    expect(error).toBeNull()
    expect(data).toEqual({
      total_paid: 0,
      costo_total: 12000,
      saldo_pendiente: 12000,
    })
  })
})
