import { describe, it, expect, beforeAll } from 'vitest'
import { getAdminClient } from './integration-helpers'
import type { SupabaseClient } from '@supabase/supabase-js'

describe('Batch 2: FK join names match Postgres constraints', () => {
  let admin: SupabaseClient

  beforeAll(() => {
    admin = getAdminClient()
  })

  it('consultas -> doctor:usuarios!doctor_id works', async () => {
    const { data, error } = await admin
      .from('consultas')
      .select('id, doctor:usuarios!doctor_id(id, nombre, apellidos)')
      .limit(1)
    expect(error).toBeNull()
    expect(data).toBeDefined()
  })

  it('consultas -> paciente:pacientes!paciente_id works', async () => {
    const { data, error } = await admin
      .from('consultas')
      .select('id, paciente:pacientes!paciente_id(id, nombre, apellidos)')
      .limit(1)
    expect(error).toBeNull()
    expect(data).toBeDefined()
  })

  it('consultas -> tratamiento:tratamientos works', async () => {
    const { data, error } = await admin
      .from('consultas')
      .select('id, tratamiento:tratamientos(id, nombre)')
      .limit(1)
    expect(error).toBeNull()
    expect(data).toBeDefined()
  })

  it('consultas -> catalogo_tratamiento:catalogo_tratamientos works', async () => {
    const { data, error } = await admin
      .from('consultas')
      .select('id, catalogo_tratamiento:catalogo_tratamientos(id, nombre, duracion, codigo, color)')
      .limit(1)
    expect(error).toBeNull()
    expect(data).toBeDefined()
  })

  it('tratamientos -> doctor:usuarios!tratamientos_doctor_id_fkey works', async () => {
    const { data, error } = await admin
      .from('tratamientos')
      .select('id, doctor:usuarios!tratamientos_doctor_id_fkey(nombre, apellidos)')
      .limit(1)
    expect(error).toBeNull()
    expect(data).toBeDefined()
  })

  it('evoluciones -> doctor:usuarios!evoluciones_doctor_id_fkey works', async () => {
    const { data, error } = await admin
      .from('evoluciones')
      .select('id, doctor:usuarios!evoluciones_doctor_id_fkey(id, nombre, apellidos)')
      .limit(1)
    expect(error).toBeNull()
    expect(data).toBeDefined()
  })

  it('pagos -> usuario:usuarios!registrado_por_usuario_id works', async () => {
    const { data, error } = await admin
      .from('pagos')
      .select('id, usuario:usuarios!registrado_por_usuario_id(id, nombre, apellidos)')
      .limit(1)
    expect(error).toBeNull()
    expect(data).toBeDefined()
  })

  it('presupuestos -> paciente:pacientes works', async () => {
    const { data, error } = await admin
      .from('presupuestos')
      .select('id, paciente:pacientes(nombre, apellidos)')
      .limit(1)
    expect(error).toBeNull()
    expect(data).toBeDefined()
  })
})
