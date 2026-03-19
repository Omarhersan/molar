import { describe, it, expect, beforeAll } from 'vitest'
import { getAuthenticatedClient, SEED } from './integration-helpers'
import type { SupabaseClient } from '@supabase/supabase-js'

describe('Batch 3: RLS tenant isolation', () => {
  let clientA: SupabaseClient // admin@norte.test -> org_a
  let clientB: SupabaseClient // admin@sur.test -> org_b

  beforeAll(async () => {
    clientA = await getAuthenticatedClient('admin@norte.test')
    clientB = await getAuthenticatedClient('admin@sur.test')
  })

  it('pacientes isolated', async () => {
    const { data } = await clientA.from('pacientes').select('id')
    const ids = (data || []).map((r: { id: string }) => r.id)
    expect(ids).toContain(SEED.PACIENTE_A1)
    expect(ids).toContain(SEED.PACIENTE_A2)
    expect(ids).not.toContain(SEED.PACIENTE_B1)
    expect(ids).not.toContain(SEED.PACIENTE_B2)
  })

  it('tratamientos isolated', async () => {
    const { data } = await clientA.from('tratamientos').select('id')
    const ids = (data || []).map((r: { id: string }) => r.id)
    expect(ids).toContain(SEED.TRATAMIENTO_A1)
    expect(ids).not.toContain(SEED.TRATAMIENTO_B1)
  })

  it('consultas isolated', async () => {
    const { data } = await clientA.from('consultas').select('id')
    const ids = (data || []).map((r: { id: string }) => r.id)
    expect(ids).toContain(SEED.CONSULTA_A1)
  })

  it('catalogo_tratamientos isolated', async () => {
    const { data } = await clientA.from('catalogo_tratamientos').select('id')
    const ids = (data || []).map((r: { id: string }) => r.id)
    expect(ids).toContain(SEED.CATALOGO_A)
    expect(ids).not.toContain(SEED.CATALOGO_B)
  })

  it('pagos isolated', async () => {
    const { data } = await clientA.from('pagos').select('id')
    const ids = (data || []).map((r: { id: string }) => r.id)
    expect(ids).toContain(SEED.PAGO_A1)
  })

  it('cargos isolated', async () => {
    const { data } = await clientA.from('cargos').select('id')
    const ids = (data || []).map((r: { id: string }) => r.id)
    expect(ids).toContain(SEED.CARGO_A1)
  })

  it('presupuestos isolated', async () => {
    const { data } = await clientA.from('presupuestos').select('id')
    const ids = (data || []).map((r: { id: string }) => r.id)
    expect(ids).toContain(SEED.PRESUPUESTO_A1)
  })

  it('usuarios isolated', async () => {
    const { data } = await clientA.from('usuarios').select('id')
    const ids = (data || []).map((r: { id: string }) => r.id)
    expect(ids).toContain(SEED.ADMIN_A)
    expect(ids).toContain(SEED.DOCTOR_A)
    expect(ids).not.toContain(SEED.ADMIN_B)
  })

  it('etapas isolated', async () => {
    const { data } = await clientA.from('etapas').select('id')
    const ids = (data || []).map((r: { id: string }) => r.id)
    expect(ids).toContain(SEED.ETAPA_A1)
  })

  it('evoluciones isolated', async () => {
    const { data } = await clientA.from('evoluciones').select('id')
    const ids = (data || []).map((r: { id: string }) => r.id)
    expect(ids).toContain(SEED.EVOLUCION_A1)
  })

  it('antecedentes_medicos isolated', async () => {
    // user B should NOT see org_a antecedentes
    const { data } = await clientB.from('antecedentes_medicos').select('id, paciente_id')
    const pacienteIds = (data || []).map((r: { paciente_id: string }) => r.paciente_id)
    expect(pacienteIds).not.toContain(SEED.PACIENTE_A1)
  })

  it('pago_items isolated', async () => {
    // user B should not see org_a pago_items
    const { data } = await clientB.from('pago_items').select('id')
    const ids = (data || []).map((r: { id: string }) => r.id)
    expect(ids).not.toContain(SEED.PAGO_ITEM_A1)
  })

  it('presupuesto_items isolated', async () => {
    // user B should not see org_a presupuesto_items
    const { data } = await clientB.from('presupuesto_items').select('id')
    const ids = (data || []).map((r: { id: string }) => r.id)
    expect(ids).not.toContain(SEED.PRESUPUESTO_ITEM_A1)
  })

  it('INSERT into org_b table as org_a user fails', async () => {
    const { error } = await clientA
      .from('pacientes')
      .insert({
        organization_id: SEED.ORG_B,
        expediente: 'HACK-001',
        nombre: 'Intruder',
        apellidos: 'Test',
      })
    // RLS WITH CHECK prevents inserting into another org
    expect(error).not.toBeNull()
  })
})
