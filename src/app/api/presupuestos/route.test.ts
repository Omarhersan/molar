import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getSession } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import {
  createRequest,
  createJsonRequest,
  mockSession,
  createMockSupabase,
  createMockSupabaseSequence,
} from '@/test/helpers'
import { GET, POST } from './route'

const mockedGetSession = vi.mocked(getSession)
const mockedCreateClient = vi.mocked(createClient)

// ---------------------------------------------------------------------------
// GET /api/presupuestos
// ---------------------------------------------------------------------------
describe('GET /api/presupuestos', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createRequest('/api/presupuestos')

    const res = await GET(req)

    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('No autenticado')
  })

  it('returns paginated presupuestos list', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const presupuestos = [
      { id: 'pres-1', titulo: 'Ortodoncia completa', monto_total: 25000 },
    ]
    const { mock, chain } = createMockSupabase({ data: presupuestos, count: 1 })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/presupuestos?page=1&limit=20')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.data).toEqual(presupuestos)
    expect(body.total).toBe(1)
    expect(body.page).toBe(1)
    expect(body.totalPages).toBe(1)

    expect(mock.from).toHaveBeenCalledWith('presupuestos')
    expect(chain.eq).toHaveBeenCalledWith('organization_id', 'org-456')
  })

  it('uses search with .or() filter', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const { mock, chain } = createMockSupabase({ data: [], count: 0 })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/presupuestos?search=Ana')

    const res = await GET(req)

    expect(res.status).toBe(200)
    expect(mock.from).toHaveBeenCalledWith('presupuestos')
    expect(chain.or).toHaveBeenCalledWith(
      'nombre.ilike.%Ana%,apellidos.ilike.%Ana%',
      { referencedTable: 'pacientes' },
    )
  })
})

// ---------------------------------------------------------------------------
// POST /api/presupuestos
// ---------------------------------------------------------------------------
describe('POST /api/presupuestos', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 400 when items array is missing', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createJsonRequest('/api/presupuestos', {
      paciente_id: 'p1',
      titulo: 'Ortodoncia',
      monto_total: 25000,
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('Agrega al menos un concepto')
  })

  it('returns 400 when titulo is missing', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createJsonRequest('/api/presupuestos', {
      paciente_id: 'p1',
      monto_total: 25000,
      items: [{ descripcion: 'Brackets', costo: 5000, cantidad: 1 }],
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('Titulo requerido')
  })

  it('creates presupuesto + items + pagos in sequence, returns 201', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const presupuesto = { id: 'pres-1', titulo: 'Ortodoncia' }

    // Sequential calls:
    // 1. presupuestos insert
    // 2. presupuesto_items insert
    // 3. presupuesto_pagos insert
    const mock = createMockSupabaseSequence([
      { data: presupuesto },  // 1. presupuesto created
      { data: null },          // 2. items inserted
      { data: null },          // 3. pagos inserted
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/presupuestos', {
      paciente_id: 'p1',
      titulo: 'Ortodoncia',
      monto_total: 10000,
      items: [{ descripcion: 'Brackets', costo: 5000, cantidad: 2 }],
      pagos: [{ descripcion: 'Cuota 1', fecha_vencimiento: '2025-06-01', monto: 5000 }],
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(201)
    expect(body).toEqual({ success: true, id: 'pres-1' })

    // Verify presupuesto insert
    expect(mock.from).toHaveBeenNthCalledWith(1, 'presupuestos')
    const chain1 = mock.from.mock.results[0].value
    expect(chain1.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        paciente_id: 'p1',
        titulo: 'Ortodoncia',
        monto_total: 10000,
        estado: 'borrador',
        organization_id: 'org-456',
      }),
    )

    // Verify items insert
    expect(mock.from).toHaveBeenNthCalledWith(2, 'presupuesto_items')
    const chain2 = mock.from.mock.results[1].value
    expect(chain2.insert).toHaveBeenCalledWith([
      expect.objectContaining({
        presupuesto_id: 'pres-1',
        descripcion: 'Brackets',
        costo_unitario: 5000,
        cantidad: 2,
        organization_id: 'org-456',
      }),
    ])

    // Verify pagos insert
    expect(mock.from).toHaveBeenNthCalledWith(3, 'presupuesto_pagos')
    const chain3 = mock.from.mock.results[2].value
    expect(chain3.insert).toHaveBeenCalledWith([
      expect.objectContaining({
        presupuesto_id: 'pres-1',
        descripcion: 'Cuota 1',
        fecha_vencimiento: '2025-06-01',
        monto: 5000,
        estado: 'pendiente',
        organization_id: 'org-456',
      }),
    ])
  })

  it('skips pagos insert when pagos array empty', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const presupuesto = { id: 'pres-2', titulo: 'Limpieza' }

    // Only 2 calls: presupuesto + items (no pagos)
    const mock = createMockSupabaseSequence([
      { data: presupuesto },  // 1. presupuesto
      { data: null },          // 2. items
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/presupuestos', {
      paciente_id: 'p1',
      titulo: 'Limpieza',
      monto_total: 1500,
      items: [{ descripcion: 'Limpieza dental', costo: 1500, cantidad: 1 }],
      pagos: [],
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(201)
    expect(body).toEqual({ success: true, id: 'pres-2' })

    // Only presupuestos + presupuesto_items, no presupuesto_pagos
    expect(mock.from).toHaveBeenCalledTimes(2)
    expect(mock.from).toHaveBeenNthCalledWith(1, 'presupuestos')
    expect(mock.from).toHaveBeenNthCalledWith(2, 'presupuesto_items')
  })
})
