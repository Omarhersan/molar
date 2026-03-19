import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getSession } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import {
  createRequest,
  createJsonRequest,
  mockSession,
  mockParams,
  createMockSupabaseSequence,
} from '@/test/helpers'
import { GET, POST } from './route'

const mockedGetSession = vi.mocked(getSession)
const mockedCreateClient = vi.mocked(createClient)

describe('GET /api/antecedentes/[paciente_id]', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createRequest('/api/antecedentes/p1')

    const res = await GET(req, mockParams({ paciente_id: 'p1' }))

    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('No autenticado')
  })

  it('returns 404 if patient not in org', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    // Call 1: patient lookup returns null (not in org)
    const mock = createMockSupabaseSequence([
      { data: null },
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/antecedentes/p-other')

    const res = await GET(req, mockParams({ paciente_id: 'p-other' }))
    const body = await res.json()

    expect(res.status).toBe(404)
    expect(body.error).toBe('Paciente no encontrado')
  })

  it('returns antecedentes data', async () => {
    const antecedentes = {
      paciente_id: 'p1',
      alergias: 'Penicilina',
      enfermedades_cronicas: 'Diabetes',
    }
    mockedGetSession.mockResolvedValue(mockSession())

    // Call 1: patient exists in org
    // Call 2: antecedentes query
    const mock = createMockSupabaseSequence([
      { data: { id: 'p1' } },     // patient found
      { data: antecedentes },       // antecedentes data
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/antecedentes/p1')

    const res = await GET(req, mockParams({ paciente_id: 'p1' }))
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.data).toEqual(antecedentes)
    expect(mock.from).toHaveBeenNthCalledWith(1, 'pacientes')
    expect(mock.from).toHaveBeenNthCalledWith(2, 'antecedentes_medicos')
  })
})

describe('POST /api/antecedentes/[paciente_id]', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 404 if patient not in org', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const mock = createMockSupabaseSequence([
      { data: null }, // patient not found
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/antecedentes/p-other', {
      alergias: 'None',
    })

    const res = await POST(req, mockParams({ paciente_id: 'p-other' }))
    const body = await res.json()

    expect(res.status).toBe(404)
    expect(body.error).toBe('Paciente no encontrado')
  })

  it('upserts antecedentes successfully', async () => {
    const upserted = {
      paciente_id: 'p1',
      alergias: 'Aspirina',
      enfermedades_cronicas: 'None',
    }
    mockedGetSession.mockResolvedValue(mockSession())

    // Call 1: patient exists
    // Call 2: upsert result
    const mock = createMockSupabaseSequence([
      { data: { id: 'p1' } },
      { data: upserted },
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/antecedentes/p1', {
      alergias: 'Aspirina',
      enfermedades_cronicas: 'None',
    })

    const res = await POST(req, mockParams({ paciente_id: 'p1' }))
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)
    expect(body.data).toEqual(upserted)
    expect(mock.from).toHaveBeenNthCalledWith(1, 'pacientes')
    expect(mock.from).toHaveBeenNthCalledWith(2, 'antecedentes_medicos')

    // Verify upsert was called with paciente_id and onConflict
    const upsertChain = mock.from.mock.results[1].value
    expect(upsertChain.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ paciente_id: 'p1', alergias: 'Aspirina' }),
      { onConflict: 'paciente_id' },
    )
  })
})
