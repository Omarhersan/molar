import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getSession } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import {
  createRequest,
  mockSession,
  createMockSupabase,
} from '@/test/helpers'
import { GET } from './route'

const mockedGetSession = vi.mocked(getSession)
const mockedCreateClient = vi.mocked(createClient)

describe('GET /api/pacientes/saldo', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createRequest('/api/pacientes/saldo?paciente_id=p1')

    const res = await GET(req)

    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('No autenticado')
  })

  it('returns 400 when paciente_id missing', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createRequest('/api/pacientes/saldo')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('paciente_id requerido')
  })

  it('returns balance data from view', async () => {
    const balance = {
      paciente_id: 'p1',
      total_cargos: 15000,
      total_pagos: 10000,
      saldo_pendiente: 5000,
    }
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock, chain } = createMockSupabase({ data: balance })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/pacientes/saldo?paciente_id=p1')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body).toEqual(balance)
    expect(mock.from).toHaveBeenCalledWith('v_saldo_paciente')
    expect(chain.eq).toHaveBeenCalledWith('paciente_id', 'p1')
    expect(chain.single).toHaveBeenCalled()
  })

  it('returns zeroed balance for PGRST116', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock } = createMockSupabase({
      data: null,
      error: { message: 'Row not found', code: 'PGRST116' },
    })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/pacientes/saldo?paciente_id=p-new')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body).toEqual({
      paciente_id: 'p-new',
      total_cargos: 0,
      total_pagos: 0,
      saldo_pendiente: 0,
    })
  })
})
