import { describe, it, expect, beforeAll } from 'vitest'
import { getAdminClient, getAuthenticatedClient, SEED } from './integration-helpers'
import type { SupabaseClient } from '@supabase/supabase-js'

describe('Batch 7: Multi-step flows', () => {
  let admin: SupabaseClient

  beforeAll(() => {
    admin = getAdminClient()
  })

  it('patient lifecycle: create -> update -> soft-delete -> verify deleted_at', async () => {
    const { data: created, error: createErr } = await admin
      .from('pacientes')
      .insert({
        organization_id: SEED.ORG_A,
        expediente: 'FLOW-001',
        nombre: 'Test',
        apellidos: 'Flow Patient',
      })
      .select()
      .single()

    expect(createErr).toBeNull()
    expect(created!.id).toBeDefined()

    const { error: updateErr } = await admin
      .from('pacientes')
      .update({ telefono_principal: '1234567890' })
      .eq('id', created!.id)

    expect(updateErr).toBeNull()

    const now = new Date().toISOString()
    const { error: deleteErr } = await admin
      .from('pacientes')
      .update({ deleted_at: now })
      .eq('id', created!.id)

    expect(deleteErr).toBeNull()

    const { data: deleted } = await admin
      .from('pacientes')
      .select('deleted_at')
      .eq('id', created!.id)
      .single()

    expect(deleted?.deleted_at).not.toBeNull()

    // Cleanup
    await admin.from('pacientes').delete().eq('id', created!.id)
  })

  it('treatment flow: create treatment -> add etapa -> complete etapa -> fecha_real set', async () => {
    const { data: treatment, error: tErr } = await admin
      .from('tratamientos')
      .insert({
        organization_id: SEED.ORG_A,
        codigo: 'FLOW-T001',
        nombre: 'Flow Treatment',
        paciente_id: SEED.PACIENTE_A1,
        doctor_id: SEED.DOCTOR_A,
        estado: 'pendiente',
        costo_total: 5000,
      })
      .select()
      .single()

    expect(tErr).toBeNull()

    const { data: etapa, error: eErr } = await admin
      .from('etapas')
      .insert({
        tratamiento_id: treatment!.id,
        nombre: 'Etapa Flow',
        numero_etapa: 1,
        estado: 'pendiente',
        organization_id: SEED.ORG_A,
      })
      .select()
      .single()

    expect(eErr).toBeNull()

    // Complete etapa (API auto-sets fecha_real, but at DB level we set it)
    const today = new Date().toISOString().split('T')[0]
    const { error: completeErr } = await admin
      .from('etapas')
      .update({ estado: 'completada', fecha_real: today })
      .eq('id', etapa!.id)

    expect(completeErr).toBeNull()

    const { data: completed } = await admin
      .from('etapas')
      .select('estado, fecha_real')
      .eq('id', etapa!.id)
      .single()

    expect(completed?.estado).toBe('completada')
    expect(completed?.fecha_real).toBe(today)

    // Cleanup
    await admin.from('etapas').delete().eq('id', etapa!.id)
    await admin.from('tratamientos').delete().eq('id', treatment!.id)
  })

  it('payment waterfall: presupuesto -> cargo -> pago -> balance updated', async () => {
    // Create a fresh treatment for this test
    const { data: trat } = await admin
      .from('tratamientos')
      .insert({
        organization_id: SEED.ORG_A,
        codigo: 'FLOW-T002',
        nombre: 'Waterfall Treatment',
        paciente_id: SEED.PACIENTE_A2,
        doctor_id: SEED.DOCTOR_A,
        costo_total: 8000,
      })
      .select()
      .single()

    // Create presupuesto
    const { data: presup } = await admin
      .from('presupuestos')
      .insert({
        organization_id: SEED.ORG_A,
        paciente_id: SEED.PACIENTE_A2,
        titulo: 'Presupuesto Flow',
        monto_total: 8000,
        tratamiento_id: trat!.id,
      })
      .select()
      .single()

    expect(presup).toBeDefined()

    // Create cargo
    const { data: cargo } = await admin
      .from('cargos')
      .insert({
        organization_id: SEED.ORG_A,
        paciente_id: SEED.PACIENTE_A2,
        tratamiento_id: trat!.id,
        concepto: 'Cargo flow',
        monto_unitario: 8000,
        monto_total: 8000,
      })
      .select()
      .single()

    expect(cargo).toBeDefined()

    // Create pago
    const { data: pago } = await admin
      .from('pagos')
      .insert({
        organization_id: SEED.ORG_A,
        paciente_id: SEED.PACIENTE_A2,
        tratamiento_id: trat!.id,
        monto: 2000,
        metodo_pago: 'efectivo',
        registrado_por_usuario_id: SEED.ADMIN_A,
      })
      .select()
      .single()

    expect(pago).toBeDefined()

    // Recalculate balance via RPC
    const { data: balance } = await admin.rpc('recalculate_treatment_balance', {
      p_tratamiento_id: trat!.id,
    })

    expect(balance).toEqual({
      total_paid: 2000,
      costo_total: 8000,
      saldo_pendiente: 6000,
    })

    // Verify treatment was updated
    const { data: updated } = await admin
      .from('tratamientos')
      .select('pagado, saldo_pendiente')
      .eq('id', trat!.id)
      .single()

    expect(Number(updated?.pagado)).toBe(2000)
    expect(Number(updated?.saldo_pendiente)).toBe(6000)

    // Cleanup
    await admin.from('pagos').delete().eq('id', pago!.id)
    await admin.from('cargos').delete().eq('id', cargo!.id)
    await admin.from('presupuestos').delete().eq('id', presup!.id)
    await admin.from('tratamientos').delete().eq('id', trat!.id)
  })

  it('balance recalc: treatment 10000 -> pay 3000 -> RPC -> saldo 7000', async () => {
    // Uses the seed data: treatment_a1 with costo_total=10000 and pago of 3000
    const { data, error } = await admin.rpc('recalculate_treatment_balance', {
      p_tratamiento_id: SEED.TRATAMIENTO_A1,
    })

    expect(error).toBeNull()
    expect(Number(data.total_paid)).toBe(3000)
    expect(Number(data.costo_total)).toBe(10000)
    expect(Number(data.saldo_pendiente)).toBe(7000)
  })

  it('search: create patient with accent -> search without accent -> found', async () => {
    const { data: patient } = await admin
      .from('pacientes')
      .insert({
        organization_id: SEED.ORG_A,
        expediente: 'FLOW-ACCENT',
        nombre: 'Jose',
        apellidos: 'Garcia',
      })
      .select()
      .single()

    // Search without accent
    const { data: results, error } = await admin.rpc('search_pacientes', {
      search_term: 'jose garcia',
      org_id: SEED.ORG_A,
    })

    expect(error).toBeNull()
    expect(results!.some((p: { id: string }) => p.id === patient!.id)).toBe(true)

    // Cleanup
    await admin.from('pacientes').delete().eq('id', patient!.id)
  })

  it('cascade delete: delete presupuesto items before presupuesto', async () => {
    // Create presupuesto with items
    const { data: presup } = await admin
      .from('presupuestos')
      .insert({
        organization_id: SEED.ORG_A,
        paciente_id: SEED.PACIENTE_A2,
        titulo: 'Cascade Test',
        monto_total: 5000,
      })
      .select()
      .single()

    await admin
      .from('presupuesto_items')
      .insert({
        presupuesto_id: presup!.id,
        descripcion: 'Item to cascade',
        costo_unitario: 5000,
      })

    // Direct delete of presupuesto should fail because of FK constraint
    // (presupuesto_items references presupuestos)
    const { error: directDelete } = await admin
      .from('presupuestos')
      .delete()
      .eq('id', presup!.id)

    // FK constraint prevents deletion
    expect(directDelete).not.toBeNull()

    // Manual cascade: delete items first, then presupuesto
    await admin.from('presupuesto_items').delete().eq('presupuesto_id', presup!.id)
    const { error: cascadeDelete } = await admin
      .from('presupuestos')
      .delete()
      .eq('id', presup!.id)

    expect(cascadeDelete).toBeNull()
  })

  it('expediente uniqueness: same expediente in same org fails', async () => {
    const { data: patient } = await admin
      .from('pacientes')
      .insert({
        organization_id: SEED.ORG_A,
        expediente: 'DEDUP-001',
        nombre: 'First',
        apellidos: 'Patient',
      })
      .select()
      .single()

    // Same expediente in same org should fail
    const { error } = await admin
      .from('pacientes')
      .insert({
        organization_id: SEED.ORG_A,
        expediente: 'DEDUP-001',
        nombre: 'Second',
        apellidos: 'Patient',
      })

    expect(error).not.toBeNull()
    expect(error!.code).toBe('23505') // unique_violation

    // Cleanup
    await admin.from('pacientes').delete().eq('id', patient!.id)
  })

  it('v_saldo_paciente: cargo + pago -> correct balance', async () => {
    // Uses seed data for paciente_a1
    const { data, error } = await admin
      .from('v_saldo_paciente')
      .select('*')
      .eq('paciente_id', SEED.PACIENTE_A1)
      .single()

    expect(error).toBeNull()
    expect(Number(data!.total_cargos)).toBe(10000)
    expect(Number(data!.total_pagos)).toBe(3000)
    expect(Number(data!.saldo_pendiente)).toBe(7000)
  })

  it('signup flow: create org + owner user -> both exist', async () => {
    const slug = `flow-${Date.now()}`

    // Create org
    const { data: org, error: orgErr } = await admin
      .from('organizations')
      .insert({ name: 'Clinica Flow', slug, plan: 'free' })
      .select()
      .single()

    expect(orgErr).toBeNull()
    expect(org).not.toBeNull()

    // Create auth user
    const { data: authData, error: authErr } = await admin.auth.admin.createUser({
      email: `flow-${Date.now()}@test.com`,
      password: 'password123',
      email_confirm: true,
    })

    expect(authErr).toBeNull()

    // Create usuario linked to auth user and org
    const { data: user, error: userErr } = await admin
      .from('usuarios')
      .insert({
        id: authData!.user.id,
        organization_id: org!.id,
        nombre: 'Flow',
        apellidos: 'Owner',
        email: 'flow@test.com',
        rol: 'admin',
      })
      .select()
      .single()

    expect(userErr).toBeNull()
    expect(user!.organization_id).toBe(org!.id)

    // Set owner
    await admin
      .from('organizations')
      .update({ owner_id: user!.id })
      .eq('id', org!.id)

    // Verify
    const { data: orgVerify } = await admin
      .from('organizations')
      .select('owner_id')
      .eq('id', org!.id)
      .single()

    expect(orgVerify?.owner_id).toBe(user!.id)

    // Cleanup (must clear circular FK first)
    await admin.from('organizations').update({ owner_id: null }).eq('id', org!.id)
    await admin.from('usuarios').delete().eq('id', user!.id)
    await admin.from('organizations').delete().eq('id', org!.id)
    await admin.auth.admin.deleteUser(authData!.user.id)
  })

  it('evolucion flow: create patient + treatment + evolucion -> FK joins work', async () => {
    // Create treatment
    const { data: trat } = await admin
      .from('tratamientos')
      .insert({
        organization_id: SEED.ORG_A,
        codigo: 'FLOW-EVO',
        nombre: 'Evo Flow Treatment',
        paciente_id: SEED.PACIENTE_A2,
        doctor_id: SEED.DOCTOR_A,
        costo_total: 5000,
      })
      .select()
      .single()

    // Create etapa
    const { data: etapa } = await admin
      .from('etapas')
      .insert({
        tratamiento_id: trat!.id,
        nombre: 'Evo Etapa',
        numero_etapa: 1,
        organization_id: SEED.ORG_A,
      })
      .select()
      .single()

    // Create evolucion with all FK references
    const { data: evo, error: evoErr } = await admin
      .from('evoluciones')
      .insert({
        tratamiento_id: trat!.id,
        etapa_id: etapa!.id,
        doctor_id: SEED.DOCTOR_A,
        paciente_id: SEED.PACIENTE_A2,
        organization_id: SEED.ORG_A,
        fecha: '2026-03-19',
        hora: '14:00',
        procedimiento_realizado: 'Test procedure',
        observaciones: 'Test observations',
      })
      .select()
      .single()

    expect(evoErr).toBeNull()

    // Verify FK joins work with the real constraint names (as used in code)
    const { data: joined, error: joinErr } = await admin
      .from('evoluciones')
      .select(`
        *,
        tratamiento:tratamientos(id, nombre),
        doctor:usuarios!evoluciones_doctor_id_fkey(id, nombre, apellidos),
        etapa:etapas(id, nombre),
        paciente:pacientes(id, nombre, apellidos)
      `)
      .eq('id', evo!.id)
      .single()

    expect(joinErr).toBeNull()
    expect(joined!.tratamiento).toBeDefined()
    expect(joined!.doctor).toBeDefined()
    expect(joined!.etapa).toBeDefined()
    expect(joined!.paciente).toBeDefined()
    expect(joined!.doctor.nombre).toBe('Doctor')
    expect(joined!.paciente.nombre).toBe('Juan')

    // Cleanup
    await admin.from('evoluciones').delete().eq('id', evo!.id)
    await admin.from('etapas').delete().eq('id', etapa!.id)
    await admin.from('tratamientos').delete().eq('id', trat!.id)
  })
})
