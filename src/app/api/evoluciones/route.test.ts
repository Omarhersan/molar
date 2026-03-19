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
// GET /api/evoluciones
// ---------------------------------------------------------------------------
describe('GET /api/evoluciones', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createRequest('/api/evoluciones?paciente_id=pac-1')

    const res = await GET(req)

    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('No autenticado')
  })

  it('returns 400 when paciente_id missing', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createRequest('/api/evoluciones')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('paciente_id requerido')
  })

  it('returns 404 when patient not in org', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    // Sequential calls:
    // 1. pacientes -> patient check (not found)
    const mock = createMockSupabaseSequence([
      { data: null }, // patient not in org
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/evoluciones?paciente_id=pac-unknown')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(404)
    expect(body.error).toBe('Paciente no encontrado')

    expect(mock.from).toHaveBeenNthCalledWith(1, 'pacientes')
  })

  it('returns paginated evoluciones', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const evoluciones = [
      {
        id: 'evo-1',
        fecha: '2025-06-01',
        procedimiento_realizado: 'Control mensual',
        tratamiento: { id: 'trat-1', nombre: 'Ortodoncia' },
        doctor: { id: 'doc-1', nombre: 'Juan', apellidos: 'Perez' },
        etapa: { id: 'eta-1', nombre: 'Fase 1' },
      },
    ]

    // Sequential calls:
    // 1. pacientes -> patient check (found)
    // 2. evoluciones -> paginated query
    const mock = createMockSupabaseSequence([
      { data: { id: 'pac-1' } },                // 1. patient found
      { data: evoluciones, count: 1 },           // 2. evoluciones query
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/evoluciones?paciente_id=pac-1&page=1&limit=10')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.data).toEqual(evoluciones)
    expect(body.pagination).toEqual({
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1,
    })

    expect(mock.from).toHaveBeenNthCalledWith(1, 'pacientes')
    expect(mock.from).toHaveBeenNthCalledWith(2, 'evoluciones')
  })
})

// ---------------------------------------------------------------------------
// POST /api/evoluciones
// ---------------------------------------------------------------------------
describe('POST /api/evoluciones', () => {
  beforeEach(() => vi.clearAllMocks())

  const validBody = {
    paciente_id: 'pac-1',
    tratamiento_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    doctor_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567891',
    procedimiento_realizado: 'Control mensual',
    fecha: '2025-06-01',
    hora: '10:00',
  }

  it('validates UUID format for tratamiento_id', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const req = createJsonRequest('/api/evoluciones', {
      ...validBody,
      tratamiento_id: 'not-a-uuid',
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('tratamiento_id inv\u00e1lido')
  })

  it('verifies patient, treatment, and doctor belong to org (404 if not)', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    // Sequential calls:
    // 1. pacientes -> found
    // 2. tratamientos -> NOT found (not in org)
    const mock = createMockSupabaseSequence([
      { data: { id: 'pac-1' } },  // 1. patient found
      { data: null },              // 2. treatment not found
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/evoluciones', validBody)

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(404)
    expect(body.error).toBe('Tratamiento no encontrado')

    expect(mock.from).toHaveBeenNthCalledWith(1, 'pacientes')
    expect(mock.from).toHaveBeenNthCalledWith(2, 'tratamientos')
  })

  it('creates evolucion and returns 201', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const insertedEvolucion = {
      id: 'evo-new',
      paciente_id: 'pac-1',
      procedimiento_realizado: 'Control mensual',
      tratamiento: { id: 'trat-1', nombre: 'Ortodoncia' },
      doctor: { id: 'doc-1', nombre: 'Juan', apellidos: 'Perez' },
    }

    // Sequential calls:
    // 1. pacientes -> found
    // 2. tratamientos -> found
    // 3. usuarios -> doctor found
    // 4. evoluciones -> insert
    const mock = createMockSupabaseSequence([
      { data: { id: 'pac-1' } },            // 1. patient
      { data: { id: 'trat-1' } },           // 2. treatment
      { data: { id: 'doc-1' } },            // 3. doctor
      { data: insertedEvolucion },           // 4. insert result
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/evoluciones', validBody)

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(201)
    expect(body.id).toBe('evo-new')
    expect(body.procedimiento_realizado).toBe('Control mensual')

    expect(mock.from).toHaveBeenNthCalledWith(1, 'pacientes')
    expect(mock.from).toHaveBeenNthCalledWith(2, 'tratamientos')
    expect(mock.from).toHaveBeenNthCalledWith(3, 'usuarios')
    expect(mock.from).toHaveBeenNthCalledWith(4, 'evoluciones')
  })
})
