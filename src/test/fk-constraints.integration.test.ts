import { describe, it, expect, beforeAll } from 'vitest'
import { getAdminClient, SEED } from './integration-helpers'
import type { SupabaseClient } from '@supabase/supabase-js'

const NONEXISTENT = 'ffffffff-ffff-ffff-ffff-ffffffffffff'

describe('Batch 6: FK constraints enforce referential integrity', () => {
  let admin: SupabaseClient

  beforeAll(() => {
    admin = getAdminClient()
  })

  it('cannot insert etapa for nonexistent tratamiento (FK 23503)', async () => {
    const { error } = await admin
      .from('etapas')
      .insert({
        tratamiento_id: NONEXISTENT,
        numero_etapa: 1,
        nombre: 'Ghost Stage',
        organization_id: SEED.ORG_A,
      })
    expect(error).not.toBeNull()
    expect(error!.code).toBe('23503')
  })

  it('cannot insert pago for nonexistent paciente (FK 23503)', async () => {
    const { error } = await admin
      .from('pagos')
      .insert({
        paciente_id: NONEXISTENT,
        organization_id: SEED.ORG_A,
        monto: 100,
        metodo_pago: 'efectivo',
        registrado_por_usuario_id: SEED.ADMIN_A,
      })
    expect(error).not.toBeNull()
    expect(error!.code).toBe('23503')
  })

  it('cannot insert evolucion for nonexistent tratamiento (FK 23503)', async () => {
    const { error } = await admin
      .from('evoluciones')
      .insert({
        tratamiento_id: NONEXISTENT,
        doctor_id: SEED.DOCTOR_A,
        procedimiento_realizado: 'Test',
        organization_id: SEED.ORG_A,
      })
    expect(error).not.toBeNull()
    expect(error!.code).toBe('23503')
  })

  it('cannot insert presupuesto_item for nonexistent presupuesto (FK 23503)', async () => {
    const { error } = await admin
      .from('presupuesto_items')
      .insert({
        presupuesto_id: NONEXISTENT,
        descripcion: 'Ghost Item',
      })
    expect(error).not.toBeNull()
    expect(error!.code).toBe('23503')
  })

  it('cannot insert usuario with nonexistent organization_id (FK 23503)', async () => {
    const { error } = await admin
      .from('usuarios')
      .insert({
        organization_id: NONEXISTENT,
        nombre: 'Ghost',
        apellidos: 'User',
        email: 'ghost@test.com',
        rol: 'recepcion',
      })
    expect(error).not.toBeNull()
    expect(error!.code).toBe('23503')
  })
})
