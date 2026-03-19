import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  createJsonRequest,
  createMockSupabaseSequence,
} from '@/test/helpers'
import { POST } from './route'

const mockedCreateAdminClient = vi.mocked(createAdminClient)

describe('POST /api/public/antecedentes', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 400 when paciente_id missing', async () => {
    const req = createJsonRequest('/api/public/antecedentes', {
      alergias: 'None',
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('paciente_id requerido')
  })

  it('returns 404 when patient not found', async () => {
    const mock = createMockSupabaseSequence([
      { data: null, error: { message: 'not found' } }, // patient lookup fails
    ])
    mockedCreateAdminClient.mockReturnValue(mock as never)

    const req = createJsonRequest('/api/public/antecedentes', {
      paciente_id: 'p-nonexistent',
      alergias: 'None',
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(404)
    expect(body.error).toBe('Paciente no encontrado')
  })

  it('upserts antecedentes successfully', async () => {
    const upserted = {
      paciente_id: 'p1',
      alergias: 'Penicilina',
      medicamentos_actuales: 'Metformina',
    }

    // Call 1: patient exists
    // Call 2: upsert result
    const mock = createMockSupabaseSequence([
      { data: { id: 'p1' } },
      { data: upserted },
    ])
    mockedCreateAdminClient.mockReturnValue(mock as never)

    const req = createJsonRequest('/api/public/antecedentes', {
      paciente_id: 'p1',
      alergias: 'Penicilina',
      medicamentos_actuales: 'Metformina',
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)
    expect(body.data).toEqual(upserted)
    expect(mock.from).toHaveBeenNthCalledWith(1, 'pacientes')
    expect(mock.from).toHaveBeenNthCalledWith(2, 'antecedentes_medicos')

    // Verify upsert was called with correct data
    const upsertChain = mock.from.mock.results[1].value
    expect(upsertChain.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ paciente_id: 'p1', alergias: 'Penicilina' }),
      { onConflict: 'paciente_id' },
    )
  })
})
