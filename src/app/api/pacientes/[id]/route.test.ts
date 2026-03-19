import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getSession } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import {
  createRequest,
  mockSession,
  mockParams,
  createMockSupabase,
} from '@/test/helpers'
import { GET } from './route'

const mockedGetSession = vi.mocked(getSession)
const mockedCreateClient = vi.mocked(createClient)

describe('GET /api/pacientes/[id]', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createRequest('/api/pacientes/p1')

    const res = await GET(req, mockParams({ id: 'p1' }))

    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('No autenticado')
  })

  it('returns patient with tratamientos join', async () => {
    const patient = {
      id: 'p1',
      nombre: 'Ana',
      apellidos: 'Lopez',
      tratamientos: [
        { id: 't1', nombre: 'Ortodoncia', estado: 'activo', costo_total: 15000, saldo_pendiente: 5000 },
      ],
    }
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock, chain } = createMockSupabase({ data: patient })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/pacientes/p1')

    const res = await GET(req, mockParams({ id: 'p1' }))
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.data).toEqual(patient)
    expect(mock.from).toHaveBeenCalledWith('pacientes')
    expect(chain.select).toHaveBeenCalledWith(
      '*, tratamientos (id, nombre, estado, costo_total, saldo_pendiente)',
    )
    expect(chain.eq).toHaveBeenCalledWith('id', 'p1')
    expect(chain.eq).toHaveBeenCalledWith('organization_id', 'org-456')
    expect(chain.single).toHaveBeenCalled()
  })

  it('returns 404 for PGRST116 error code', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock } = createMockSupabase({
      data: null,
      error: { message: 'Row not found', code: 'PGRST116' },
    })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/pacientes/nonexistent')

    const res = await GET(req, mockParams({ id: 'nonexistent' }))
    const body = await res.json()

    expect(res.status).toBe(404)
    expect(body.error).toBe('Row not found')
  })

  it('returns 500 for other DB errors', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock } = createMockSupabase({
      data: null,
      error: { message: 'Connection refused', code: '08006' },
    })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/pacientes/p1')

    const res = await GET(req, mockParams({ id: 'p1' }))
    const body = await res.json()

    expect(res.status).toBe(500)
    expect(body.error).toBe('Connection refused')
  })
})
