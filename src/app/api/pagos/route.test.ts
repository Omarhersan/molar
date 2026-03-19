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
import { GET, POST, PUT, DELETE } from './route'

vi.mock('@/lib/paymentService', () => ({
  updatePresupuestoPagosStatus: vi.fn(),
}))

const mockedGetSession = vi.mocked(getSession)
const mockedCreateClient = vi.mocked(createClient)

// ---------------------------------------------------------------------------
// GET /api/pagos
// ---------------------------------------------------------------------------
describe('GET /api/pagos', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createRequest('/api/pagos')

    const res = await GET(req)

    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('No autenticado')
  })

  it('returns paginated payments with joins', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const payments = [
      { id: 'pay-1', monto: 500, paciente: { id: 'p1', nombre: 'Ana' } },
      { id: 'pay-2', monto: 300, paciente: { id: 'p2', nombre: 'Luis' } },
    ]
    const { mock, chain } = createMockSupabase({ data: payments, count: 2 })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/pagos?page=1&limit=10')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.data).toEqual(payments)
    expect(body.pagination).toEqual({
      page: 1,
      limit: 10,
      total: 2,
      totalPages: 1,
    })
    expect(mock.from).toHaveBeenCalledWith('pagos')
    expect(chain.select).toHaveBeenCalled()
    expect(chain.eq).toHaveBeenCalledWith('organization_id', 'org-456')
  })

  it('applies date and paciente_id filters', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const { mock, chain } = createMockSupabase({ data: [], count: 0 })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest(
      '/api/pagos?paciente_id=p1&fecha_desde=2025-01-01&fecha_hasta=2025-12-31',
    )

    const res = await GET(req)

    expect(res.status).toBe(200)
    expect(chain.eq).toHaveBeenCalledWith('paciente_id', 'p1')
    expect(chain.gte).toHaveBeenCalledWith('fecha', '2025-01-01')
    expect(chain.lte).toHaveBeenCalledWith('fecha', '2025-12-31')
  })
})

// ---------------------------------------------------------------------------
// POST /api/pagos
// ---------------------------------------------------------------------------
describe('POST /api/pagos', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 400 for invalid metodo_pago', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createJsonRequest('/api/pagos', {
      paciente_id: 'p1',
      monto: 500,
      metodo_pago: 'bitcoin',
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('Método de pago inválido')
  })

  it('returns 400 when monto <= 0', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createJsonRequest('/api/pagos', {
      paciente_id: 'p1',
      monto: 0,
      metodo_pago: 'efectivo',
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('Monto debe ser mayor a 0')
  })

  it('returns 404 for patient not in org', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    // Patient lookup returns null (not found in org)
    const mock = createMockSupabaseSequence([
      { data: null }, // pacientes -> not found
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/pagos', {
      paciente_id: 'p-missing',
      monto: 500,
      metodo_pago: 'efectivo',
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(404)
    expect(body.error).toBe('Paciente no encontrado')
  })

  it('creates payment with items, calls RPC and waterfall, returns 201', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const pago = { id: 'pay-1', monto: 500, tratamiento_id: 'trat-1', paciente_id: 'p1' }

    // Sequential calls:
    // 1. pacientes check
    // 2. tratamientos check
    // 3. pagos insert
    // 4. pago_items insert
    // 5. rpc recalculate_treatment_balance
    const mock = createMockSupabaseSequence([
      { data: { id: 'p1' } },           // 1. patient exists
      { data: { id: 'trat-1' } },       // 2. treatment exists
      { data: pago },                    // 3. pago inserted
      { data: null },                    // 4. pago_items inserted
      { data: null },                    // 5. rpc
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/pagos', {
      paciente_id: 'p1',
      tratamiento_id: 'trat-1',
      monto: 500,
      metodo_pago: 'efectivo',
      items: [{ concepto: 'Consulta', cantidad: 1, monto_unitario: 500 }],
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(201)
    expect(body).toEqual(pago)

    // Verify patient lookup
    expect(mock.from).toHaveBeenNthCalledWith(1, 'pacientes')
    // Verify treatment lookup
    expect(mock.from).toHaveBeenNthCalledWith(2, 'tratamientos')
    // Verify pago insert
    expect(mock.from).toHaveBeenNthCalledWith(3, 'pagos')
    // Verify pago_items insert
    expect(mock.from).toHaveBeenNthCalledWith(4, 'pago_items')
    // Verify RPC call
    expect(mock.rpc).toHaveBeenCalledWith('recalculate_treatment_balance', {
      p_tratamiento_id: 'trat-1',
    })
  })
})

// ---------------------------------------------------------------------------
// PUT /api/pagos
// ---------------------------------------------------------------------------
describe('PUT /api/pagos', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 403 for non-owner/non-admin roles', async () => {
    mockedGetSession.mockResolvedValue(mockSession({ role: 'doctor' }))
    const req = createJsonRequest('/api/pagos', { id: 'pay-1', monto: 999 }, 'PUT')

    const res = await PUT(req)
    const body = await res.json()

    expect(res.status).toBe(403)
    expect(body.error).toBe('No autorizado')
  })

  it('updates and recalculates balance', async () => {
    mockedGetSession.mockResolvedValue(mockSession({ role: 'admin' }))

    const updatedPago = {
      id: 'pay-1',
      monto: 800,
      tratamiento_id: 'trat-1',
      paciente_id: 'p1',
    }

    // Sequential calls:
    // 1. pagos update
    // 2. rpc recalculate_treatment_balance
    const mock = createMockSupabaseSequence([
      { data: [updatedPago] },  // 1. pagos update returns data
      { data: null },           // 2. rpc
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/pagos', { id: 'pay-1', monto: 800 }, 'PUT')

    const res = await PUT(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body).toEqual([updatedPago])

    expect(mock.from).toHaveBeenNthCalledWith(1, 'pagos')
    const chain1 = mock.from.mock.results[0].value
    expect(chain1.update).toHaveBeenCalledWith(
      expect.objectContaining({ monto: 800 }),
    )
    expect(mock.rpc).toHaveBeenCalledWith('recalculate_treatment_balance', {
      p_tratamiento_id: 'trat-1',
    })
  })
})

// ---------------------------------------------------------------------------
// DELETE /api/pagos
// ---------------------------------------------------------------------------
describe('DELETE /api/pagos', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 404 when payment not found', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const mock = createMockSupabaseSequence([
      { data: null }, // pagos fetch returns null
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/pagos', { id: 'pay-missing' }, 'DELETE')

    const res = await DELETE(req)
    const body = await res.json()

    expect(res.status).toBe(404)
    expect(body.error).toBe('Pago no encontrado')
  })

  it('deletes items then payment, recalculates balance', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const pago = { id: 'pay-1', paciente_id: 'p1', tratamiento_id: 'trat-1' }

    // Sequential calls:
    // 1. pagos fetch
    // 2. pago_items delete
    // 3. pagos delete
    // 4. rpc recalculate
    const mock = createMockSupabaseSequence([
      { data: pago },   // 1. fetch pago
      { data: null },    // 2. delete pago_items
      { data: null },    // 3. delete pagos
      { data: null },    // 4. rpc
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/pagos', { id: 'pay-1' }, 'DELETE')

    const res = await DELETE(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)

    // Verify fetch
    expect(mock.from).toHaveBeenNthCalledWith(1, 'pagos')
    // Verify items delete
    expect(mock.from).toHaveBeenNthCalledWith(2, 'pago_items')
    const chain2 = mock.from.mock.results[1].value
    expect(chain2.delete).toHaveBeenCalled()
    expect(chain2.eq).toHaveBeenCalledWith('pago_id', 'pay-1')
    // Verify pago delete
    expect(mock.from).toHaveBeenNthCalledWith(3, 'pagos')
    // Verify RPC
    expect(mock.rpc).toHaveBeenCalledWith('recalculate_treatment_balance', {
      p_tratamiento_id: 'trat-1',
    })
  })
})
