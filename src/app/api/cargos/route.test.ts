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
import { GET, POST, DELETE } from './route'

const mockedGetSession = vi.mocked(getSession)
const mockedCreateClient = vi.mocked(createClient)

// ---------------------------------------------------------------------------
// GET /api/cargos
// ---------------------------------------------------------------------------
describe('GET /api/cargos', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createRequest('/api/cargos')

    const res = await GET(req)

    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('No autenticado')
  })

  it('returns paginated charges with joins', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const charges = [
      { id: 'ch-1', concepto: 'Limpieza', monto: 800, paciente: { id: 'p1', nombre: 'Ana' } },
    ]
    const { mock, chain } = createMockSupabase({ data: charges, count: 1 })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/cargos?page=1&limit=20')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.data).toEqual(charges)
    expect(body.pagination).toEqual({
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1,
    })
    expect(mock.from).toHaveBeenCalledWith('cargos')
    expect(chain.eq).toHaveBeenCalledWith('organization_id', 'org-456')
  })
})

// ---------------------------------------------------------------------------
// POST /api/cargos
// ---------------------------------------------------------------------------
describe('POST /api/cargos', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 400 for missing concepto', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createJsonRequest('/api/cargos', {
      paciente_id: 'p1',
      monto: 500,
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('Concepto requerido')
  })

  it('returns 400 when monto <= 0', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createJsonRequest('/api/cargos', {
      paciente_id: 'p1',
      concepto: 'Limpieza',
      monto: -100,
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('Monto debe ser mayor a 0')
  })

  it('verifies patient belongs to org before insert', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    // Patient not found in org
    const mock = createMockSupabaseSequence([
      { data: null }, // pacientes check -> not found
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/cargos', {
      paciente_id: 'p-other',
      concepto: 'Limpieza',
      monto: 500,
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(404)
    expect(body.error).toBe('Paciente no encontrado')
    expect(mock.from).toHaveBeenCalledWith('pacientes')
  })

  it('creates cargo with org_id and returns 201', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const cargo = { id: 'ch-1', concepto: 'Limpieza', monto: 500 }

    // Sequential calls (no tratamiento_id):
    // 1. pacientes check
    // 2. cargos insert
    const mock = createMockSupabaseSequence([
      { data: { id: 'p1' } },  // 1. patient exists
      { data: [cargo] },        // 2. cargo inserted
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/cargos', {
      paciente_id: 'p1',
      concepto: 'Limpieza',
      monto: 500,
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(201)
    expect(body).toEqual([cargo])

    expect(mock.from).toHaveBeenNthCalledWith(1, 'pacientes')
    expect(mock.from).toHaveBeenNthCalledWith(2, 'cargos')

    const chain2 = mock.from.mock.results[1].value
    expect(chain2.insert).toHaveBeenCalledWith([
      expect.objectContaining({
        paciente_id: 'p1',
        concepto: 'Limpieza',
        monto: 500,
        organization_id: 'org-456',
      }),
    ])
  })
})

// ---------------------------------------------------------------------------
// DELETE /api/cargos
// ---------------------------------------------------------------------------
describe('DELETE /api/cargos', () => {
  beforeEach(() => vi.clearAllMocks())

  it('deletes with org_id filter', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const { mock, chain } = createMockSupabase({ data: null })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/cargos', { id: 'ch-1' }, 'DELETE')

    const res = await DELETE(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)

    expect(mock.from).toHaveBeenCalledWith('cargos')
    expect(chain.delete).toHaveBeenCalled()
    expect(chain.eq).toHaveBeenCalledWith('id', 'ch-1')
    expect(chain.eq).toHaveBeenCalledWith('organization_id', 'org-456')
  })
})
