import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getSession } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import {
  createRequest,
  createJsonRequest,
  mockSession,
  mockParams,
  createMockSupabase,
  createMockSupabaseSequence,
} from '@/test/helpers'
import { GET, PATCH } from './route'

const mockedGetSession = vi.mocked(getSession)
const mockedCreateClient = vi.mocked(createClient)

// ---------------------------------------------------------------------------
// GET /api/presupuestos/[id]
// ---------------------------------------------------------------------------
describe('GET /api/presupuestos/[id]', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createRequest('/api/presupuestos/pres-1')

    const res = await GET(req, mockParams({ id: 'pres-1' }))

    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('No autenticado')
  })

  it('returns presupuesto with items/pagos/paciente joins', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const presupuesto = {
      id: 'pres-1',
      titulo: 'Ortodoncia completa',
      monto_total: 25000,
      paciente: { id: 'pac-1', nombre: 'Ana', apellidos: 'Lopez' },
      items: [{ id: 'item-1', descripcion: 'Brackets', costo_unitario: 5000 }],
      pagos: [{ id: 'pago-1', monto: 5000 }],
    }
    const { mock, chain } = createMockSupabase({ data: presupuesto })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/presupuestos/pres-1')

    const res = await GET(req, mockParams({ id: 'pres-1' }))
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.id).toBe('pres-1')
    expect(body.paciente).toEqual(presupuesto.paciente)
    expect(body.items).toEqual(presupuesto.items)
    expect(body.pagos).toEqual(presupuesto.pagos)

    expect(mock.from).toHaveBeenCalledWith('presupuestos')
    expect(chain.select).toHaveBeenCalledWith(
      '*, paciente:pacientes(id, nombre, apellidos), items:presupuesto_items(*), pagos:presupuesto_pagos(*)',
    )
    expect(chain.eq).toHaveBeenCalledWith('id', 'pres-1')
    expect(chain.eq).toHaveBeenCalledWith('organization_id', 'org-456')
    expect(chain.single).toHaveBeenCalled()
  })

  it('returns 404 when presupuesto not found', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const { mock } = createMockSupabase({ data: null })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/presupuestos/pres-missing')

    const res = await GET(req, mockParams({ id: 'pres-missing' }))
    const body = await res.json()

    expect(res.status).toBe(404)
    expect(body.error).toBe('Presupuesto no encontrado')
  })
})

// ---------------------------------------------------------------------------
// PATCH /api/presupuestos/[id]
// ---------------------------------------------------------------------------
describe('PATCH /api/presupuestos/[id]', () => {
  beforeEach(() => vi.clearAllMocks())

  it('approve: creates new treatment when create_treatment flag set', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const newTreatment = { id: 'trat-new' }
    const items = [
      { id: 'item-1', descripcion: 'Brackets', cantidad: 2, costo_unitario: 5000 },
    ]
    const approvedBudgets = [{ monto_total: 25000 }]

    // 8 sequential .from() calls for approve with create_treatment:
    // 1. presupuestos -> get pres info
    // 2. tratamientos -> insert new treatment
    // 3. presupuestos -> update estado=aprobado
    // 4. presupuesto_items -> select items
    // 5. cargos -> insert cargos
    // 6. presupuestos -> select all approved for cost
    // 7. tratamientos -> update costo_total
    const mock = createMockSupabaseSequence([
      { data: { paciente_id: 'pac-1', monto_total: 25000 } }, // 1. pres info
      { data: newTreatment },                                   // 2. new treatment
      { data: null },                                            // 3. update estado (skip step 3 fallback since create_treatment gives finalTratamientoId)
      { data: items },                                           // 4. presupuesto_items
      { data: null },                                            // 5. cargos insert
      { data: approvedBudgets },                                 // 6. approved budgets
      { data: null },                                            // 7. update costo_total
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest(
      '/api/presupuestos/pres-1',
      { action: 'approve', create_treatment: true, new_treatment_title: 'Ortodoncia' },
      'PATCH',
    )

    const res = await PATCH(req, mockParams({ id: 'pres-1' }))
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)

    // Verify treatment insert
    expect(mock.from).toHaveBeenNthCalledWith(2, 'tratamientos')
    const treatmentChain = mock.from.mock.results[1].value
    expect(treatmentChain.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        paciente_id: 'pac-1',
        nombre: 'Ortodoncia',
        estado: 'pendiente',
        costo_total: 0,
        organization_id: 'org-456',
      }),
    )
  })

  it('approve: generates cargos from presupuesto_items', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const items = [
      { id: 'item-1', descripcion: 'Brackets', cantidad: 2, costo_unitario: 5000 },
      { id: 'item-2', descripcion: 'Limpieza', cantidad: 1, costo_unitario: 1500 },
    ]

    // Approve flow with existing tratamiento_id (no create_treatment, no fallback needed)
    // 1. presupuestos -> pres info
    // 2. presupuestos -> update estado
    // 3. presupuesto_items -> select items
    // 4. cargos -> insert
    // 5. presupuestos -> approved budgets
    // 6. tratamientos -> update costo_total
    const mock = createMockSupabaseSequence([
      { data: { paciente_id: 'pac-1', monto_total: 11500 } }, // 1. pres info
      { data: null },                                           // 2. update estado
      { data: items },                                          // 3. items
      { data: null },                                           // 4. cargos insert
      { data: [{ monto_total: 11500 }] },                      // 5. approved budgets
      { data: null },                                           // 6. update costo_total
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest(
      '/api/presupuestos/pres-1',
      { action: 'approve', tratamiento_id: 'trat-1' },
      'PATCH',
    )

    const res = await PATCH(req, mockParams({ id: 'pres-1' }))
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)

    // Verify cargos insert (call 4)
    expect(mock.from).toHaveBeenNthCalledWith(4, 'cargos')
    const cargosChain = mock.from.mock.results[3].value
    expect(cargosChain.insert).toHaveBeenCalledWith([
      expect.objectContaining({
        paciente_id: 'pac-1',
        tratamiento_id: 'trat-1',
        presupuesto_item_id: 'item-1',
        concepto: 'Brackets',
        cantidad: 2,
        monto_unitario: 5000,
        organization_id: 'org-456',
      }),
      expect.objectContaining({
        paciente_id: 'pac-1',
        tratamiento_id: 'trat-1',
        presupuesto_item_id: 'item-2',
        concepto: 'Limpieza',
        cantidad: 1,
        monto_unitario: 1500,
        organization_id: 'org-456',
      }),
    ])
  })

  it('approve: updates treatment costo_total from all approved budgets', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const approvedBudgets = [
      { monto_total: 10000 },
      { monto_total: 5000 },
    ]

    // Approve flow with tratamiento_id, no items
    // 1. presupuestos -> pres info
    // 2. presupuestos -> update estado
    // 3. presupuesto_items -> empty items
    // 4. presupuestos -> approved budgets
    // 5. tratamientos -> update costo_total
    const mock = createMockSupabaseSequence([
      { data: { paciente_id: 'pac-1', monto_total: 5000 } }, // 1. pres info
      { data: null },                                          // 2. update estado
      { data: [] },                                            // 3. no items
      { data: approvedBudgets },                               // 4. approved budgets
      { data: null },                                          // 5. update costo_total
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest(
      '/api/presupuestos/pres-1',
      { action: 'approve', tratamiento_id: 'trat-1' },
      'PATCH',
    )

    const res = await PATCH(req, mockParams({ id: 'pres-1' }))
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)

    // Verify treatment cost update (last call)
    const lastCallIdx = mock.from.mock.calls.length - 1
    expect(mock.from).toHaveBeenNthCalledWith(lastCallIdx + 1, 'tratamientos')
    const tratChain = mock.from.mock.results[lastCallIdx].value
    expect(tratChain.update).toHaveBeenCalledWith(
      expect.objectContaining({ costo_total: 15000 }),
    )
  })

  it('default update (e.g. reject) updates status', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const { mock } = createMockSupabase({ data: null })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest(
      '/api/presupuestos/pres-1',
      { estado: 'rechazado' },
      'PATCH',
    )

    const res = await PATCH(req, mockParams({ id: 'pres-1' }))
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)

    expect(mock.from).toHaveBeenCalledWith('presupuestos')
    const chain = mock.from.mock.results[0].value
    expect(chain.update).toHaveBeenCalledWith({ estado: 'rechazado' })
    expect(chain.eq).toHaveBeenCalledWith('id', 'pres-1')
    expect(chain.eq).toHaveBeenCalledWith('organization_id', 'org-456')
  })
})
