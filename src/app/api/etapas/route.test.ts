import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getSession } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import {
  createJsonRequest,
  mockSession,
  createMockSupabaseSequence,
} from '@/test/helpers'
import { POST } from './route'

const mockedGetSession = vi.mocked(getSession)
const mockedCreateClient = vi.mocked(createClient)

describe('POST /api/etapas', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createJsonRequest('/api/etapas', { tratamiento_id: 't1' })

    const res = await POST(req)

    expect(res.status).toBe(401)
  })

  it('returns 400 when tratamiento_id is missing', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createJsonRequest('/api/etapas', {
      nombre: 'Etapa 1',
      numero_etapa: 1,
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('tratamiento_id requerido')
  })

  it('returns 400 when nombre is empty or whitespace-only', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const reqEmpty = createJsonRequest('/api/etapas', {
      tratamiento_id: 't1',
      nombre: '',
      numero_etapa: 1,
    })
    const resEmpty = await reqEmpty
    const res1 = await POST(resEmpty)
    expect(res1.status).toBe(400)
    const body1 = await res1.json()
    expect(body1.error).toBe('Nombre de etapa requerido')

    const reqSpaces = createJsonRequest('/api/etapas', {
      tratamiento_id: 't1',
      nombre: '   ',
      numero_etapa: 1,
    })
    const res2 = await POST(reqSpaces)
    expect(res2.status).toBe(400)
    const body2 = await res2.json()
    expect(body2.error).toBe('Nombre de etapa requerido')
  })

  it('returns 404 when treatment does not belong to org', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const mock = createMockSupabaseSequence([
      { data: null, error: { message: 'not found' } }, // treatment lookup
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/etapas', {
      tratamiento_id: 't-other-org',
      nombre: 'Etapa 1',
      numero_etapa: 1,
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(404)
    expect(body.error).toContain('Tratamiento no encontrado')
  })

  it('creates etapa with correct data and returns 201', async () => {
    const created = [{ id: 'e1', nombre: 'Cementado', numero_etapa: 2 }]
    mockedGetSession.mockResolvedValue(mockSession())
    const mock = createMockSupabaseSequence([
      { data: { id: 't1' } },  // treatment exists in org
      { data: created },         // insert result
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/etapas', {
      tratamiento_id: 't1',
      nombre: ' Cementado ',
      numero_etapa: 2,
      descripcion: 'Cement brackets',
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(201)
    expect(body).toEqual(created)

    // Verify two .from() calls were made
    expect(mock.from).toHaveBeenCalledTimes(2)
    expect(mock.from).toHaveBeenNthCalledWith(1, 'tratamientos')
    expect(mock.from).toHaveBeenNthCalledWith(2, 'etapas')
  })
})
