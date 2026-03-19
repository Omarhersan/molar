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

// ---------------------------------------------------------------------------
// POST /api/tratamientos/create
// ---------------------------------------------------------------------------
describe('POST /api/tratamientos/create', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createJsonRequest('/api/tratamientos/create', {
      paciente_id: 'p1',
      doctor_id: 'd1',
      nombres: ['Ortodoncia'],
    })

    const res = await POST(req)

    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('No autenticado')
  })

  it('returns 400 when paciente_id missing', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createJsonRequest('/api/tratamientos/create', {
      doctor_id: 'd1',
      nombres: ['Ortodoncia'],
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('Paciente requerido')
  })

  it('returns 400 when nombres array is empty', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createJsonRequest('/api/tratamientos/create', {
      paciente_id: 'p1',
      doctor_id: 'd1',
      nombres: [],
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('Selecciona al menos un tipo de tratamiento')
  })

  it('rejects "Cuenta General" in nombres array', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createJsonRequest('/api/tratamientos/create', {
      paciente_id: 'p1',
      doctor_id: 'd1',
      nombres: ['Ortodoncia', ' Cuenta General '],
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toContain('Cuenta General')
  })

  it('creates treatments and etapas in loop, returns 201', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const treatment1 = { id: 't1', nombre: 'Ortodoncia' }
    const treatment2 = { id: 't2', nombre: 'Limpieza' }

    // For 2 treatments with etapas:
    // Call 1: insert treatment 1 (.single())
    // Call 2: insert etapas for treatment 1
    // Call 3: insert treatment 2 (.single())
    // Call 4: insert etapas for treatment 2
    const mock = createMockSupabaseSequence([
      { data: treatment1 },    // treatment 1 insert
      { data: null },           // etapas for treatment 1
      { data: treatment2 },    // treatment 2 insert
      { data: null },           // etapas for treatment 2
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/tratamientos/create', {
      paciente_id: 'p1',
      doctor_id: 'd1',
      nombres: ['Ortodoncia', 'Limpieza'],
      etapas: [{ numero_etapa: 1, nombre: 'Fase 1' }],
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(201)
    expect(body.data).toEqual([treatment1, treatment2])
    expect(body.errors).toBeUndefined()
    expect(mock.from).toHaveBeenCalledTimes(4)

    // Verify treatment inserts
    expect(mock.from).toHaveBeenNthCalledWith(1, 'tratamientos')
    expect(mock.from).toHaveBeenNthCalledWith(3, 'tratamientos')

    // Verify etapas inserts
    expect(mock.from).toHaveBeenNthCalledWith(2, 'etapas')
    expect(mock.from).toHaveBeenNthCalledWith(4, 'etapas')

    // Verify first treatment insert data
    const t1Chain = mock.from.mock.results[0].value
    expect(t1Chain.insert).toHaveBeenCalledWith([
      expect.objectContaining({
        nombre: 'Ortodoncia',
        paciente_id: 'p1',
        doctor_id: 'd1',
        estado: 'en_progreso',
        organization_id: 'org-456',
      }),
    ])

    // Verify etapas for treatment 1 include correct tratamiento_id
    const e1Chain = mock.from.mock.results[1].value
    expect(e1Chain.insert).toHaveBeenCalledWith([
      expect.objectContaining({
        tratamiento_id: 't1',
        numero_etapa: 1,
        nombre: 'Fase 1',
        organization_id: 'org-456',
      }),
    ])
  })

  it('returns partial success with errors when some insertions fail', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const treatment1 = { id: 't1', nombre: 'Ortodoncia' }

    // Treatment 1 succeeds (no etapas provided in this test)
    // Treatment 2 fails
    const mock = createMockSupabaseSequence([
      { data: treatment1 },                                      // treatment 1 OK
      { data: null, error: { message: 'duplicate key' } },       // treatment 2 fails
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/tratamientos/create', {
      paciente_id: 'p1',
      doctor_id: 'd1',
      nombres: ['Ortodoncia', 'Duplicado'],
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(201)
    expect(body.data).toEqual([treatment1])
    expect(body.errors).toHaveLength(1)
    expect(body.errors[0]).toContain('Duplicado')
    expect(body.errors[0]).toContain('duplicate key')
  })
})
