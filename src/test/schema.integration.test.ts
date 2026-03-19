import { describe, it, expect, beforeAll } from 'vitest'
import { getAdminClient, SEED } from './integration-helpers'
import type { SupabaseClient } from '@supabase/supabase-js'

describe('Batch 1: Schema & RPCs exist', () => {
  let admin: SupabaseClient

  beforeAll(() => {
    admin = getAdminClient()
  })

  it('table etapas exists (after rename from etapas_tratamiento)', async () => {
    const { error } = await admin.from('etapas').select('id').limit(1)
    expect(error).toBeNull()
  })

  it('table evoluciones exists (after rename from evoluciones_tratamiento)', async () => {
    const { error } = await admin.from('evoluciones').select('id').limit(1)
    expect(error).toBeNull()
  })

  it('table consultas has deleted_at column', async () => {
    const { error } = await admin.from('consultas').select('deleted_at').limit(1)
    expect(error).toBeNull()
  })

  it('table evoluciones has paciente_id column', async () => {
    const { error } = await admin.from('evoluciones').select('paciente_id').limit(1)
    expect(error).toBeNull()
  })

  it('table pacientes has datos_confirmados column', async () => {
    const { error } = await admin.from('pacientes').select('datos_confirmados').limit(1)
    expect(error).toBeNull()
  })

  it('RPC search_pacientes exists and returns results', async () => {
    const { data, error } = await admin.rpc('search_pacientes', {
      search_term: 'Maria',
      lim: 5,
    })
    expect(error).toBeNull()
    expect(Array.isArray(data)).toBe(true)
  })

  it('RPC recalculate_treatment_balance exists and returns JSON', async () => {
    const { data, error } = await admin.rpc('recalculate_treatment_balance', {
      p_tratamiento_id: SEED.TRATAMIENTO_A1,
    })
    expect(error).toBeNull()
    expect(data).toHaveProperty('total_paid')
    expect(data).toHaveProperty('costo_total')
    expect(data).toHaveProperty('saldo_pendiente')
  })

  it('view v_saldo_paciente exists and is queryable', async () => {
    const { data, error } = await admin
      .from('v_saldo_paciente')
      .select('*')
      .limit(1)
    expect(error).toBeNull()
    expect(Array.isArray(data)).toBe(true)
  })

  it('function current_user_org_id() exists', async () => {
    // service_role has no auth context so auth.uid() returns null,
    // but the function itself should exist and not error
    const { error } = await admin.rpc('current_user_org_id')
    expect(error).toBeNull()
  })

  it('all tenant tables have RLS enabled', async () => {
    const { data, error } = await admin.rpc('check_rls_status')
    expect(error).toBeNull()

    const expectedRlsTables = [
      'organizations', 'usuarios', 'pacientes', 'catalogo_tratamientos',
      'tratamientos', 'consultas', 'etapas', 'evoluciones',
      'antecedentes_medicos', 'pagos', 'pago_items', 'cargos',
      'presupuestos', 'presupuesto_items', 'presupuesto_pagos',
      'pagos_por_cobrar', 'datos_fiscales', 'solicitudes_factura',
      'reportes_diarios', 'registro_asistencias', 'media_pacientes',
      'mensajes_whatsapp', 'invitations', 'organization_billing',
      'audit_log', 'notifications', 'api_keys', 'organization_features',
    ]

    for (const tableName of expectedRlsTables) {
      const entry = (data as { table_name: string; rls_enabled: boolean }[])
        .find((d) => d.table_name === tableName)
      expect(entry, `Table ${tableName} not found in pg_tables`).toBeDefined()
      expect(entry!.rls_enabled, `RLS not enabled on ${tableName}`).toBe(true)
    }
  })
})
