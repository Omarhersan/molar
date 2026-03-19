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

const mockedGetSession = vi.mocked(getSession)
const mockedCreateClient = vi.mocked(createClient)

// ---------------------------------------------------------------------------
// GET /api/pacientes
// ---------------------------------------------------------------------------
describe('GET /api/pacientes', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createRequest('/api/pacientes')

    const res = await GET(req)

    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('No autenticado')
  })

  it('detail_id mode returns single patient wrapped in array', async () => {
    const patient = { id: 'p1', nombre: 'Ana', apellidos: 'Lopez' }
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock } = createMockSupabase({ data: patient })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/pacientes?detail_id=p1')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.data).toEqual([patient])
    expect(body.total).toBe(1)
    expect(body.page).toBe(1)
    expect(mock.from).toHaveBeenCalledWith('pacientes')
  })

  it('returns paginated patient list with org_id filter', async () => {
    const patients = [
      { id: 'p1', nombre: 'Ana', datos_confirmados: true, updated_at: new Date().toISOString() },
    ]
    mockedGetSession.mockResolvedValue(mockSession())

    // Call 1: .from('pacientes') paginated list
    // Call 2: .from('consultas') enrichment
    const mock = createMockSupabaseSequence([
      { data: patients, count: 1 },
      { data: [{ paciente_id: 'p1' }] }, // patient has consultas
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/pacientes?page=1&limit=20')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.data).toHaveLength(1)
    expect(body.total).toBe(1)
    expect(mock.from).toHaveBeenCalledWith('pacientes')
    expect(mock.from).toHaveBeenCalledWith('consultas')
  })

  it('search uses RPC search_pacientes', async () => {
    const patients = [
      { id: 'p2', nombre: 'Carlos', datos_confirmados: true, updated_at: new Date().toISOString() },
    ]
    mockedGetSession.mockResolvedValue(mockSession())

    // Call 1: rpc('search_pacientes') succeeds
    // Call 2: .from('consultas') enrichment
    const mock = createMockSupabaseSequence([
      { data: patients },  // RPC result
      { data: [] },        // no consultas
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/pacientes?search=Carlos')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.data).toHaveLength(1)
    expect(body.data[0].nombre).toBe('Carlos')
    expect(mock.rpc).toHaveBeenCalledWith('search_pacientes', expect.objectContaining({
      search_term: 'Carlos',
      org_id: 'org-456',
    }))
  })

  it('falls back to ilike when RPC fails', async () => {
    const patients = [
      { id: 'p3', nombre: 'Maria', datos_confirmados: true, updated_at: new Date().toISOString() },
    ]
    mockedGetSession.mockResolvedValue(mockSession())

    // Call 1: rpc('search_pacientes') fails
    // Call 2: .from('pacientes') ilike fallback
    // Call 3: .from('consultas') enrichment
    const mock = createMockSupabaseSequence([
      { data: null, error: { message: 'rpc not found' } }, // RPC fails
      { data: patients, count: 1 },                         // ilike fallback
      { data: [] },                                          // consultas enrichment
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/pacientes?search=Maria')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.data).toHaveLength(1)
    expect(body.data[0].nombre).toBe('Maria')
    // RPC was called first
    expect(mock.rpc).toHaveBeenCalledWith('search_pacientes', expect.anything())
    // Then fallback to .from('pacientes')
    expect(mock.from).toHaveBeenCalledWith('pacientes')
  })

  it('enriches patients with primera_cita=true when no consultas exist', async () => {
    const patients = [
      { id: 'p4', nombre: 'Luis', datos_confirmados: true, updated_at: new Date().toISOString() },
    ]
    mockedGetSession.mockResolvedValue(mockSession())

    const mock = createMockSupabaseSequence([
      { data: patients, count: 1 },  // paginated list
      { data: [] },                    // no consultas at all
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/pacientes')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.data[0].primera_cita).toBe(true)
  })

  it('enriches with datos_desactualizados=true when datos_confirmados is false', async () => {
    const patients = [
      { id: 'p5', nombre: 'Elena', datos_confirmados: false, updated_at: new Date().toISOString() },
    ]
    mockedGetSession.mockResolvedValue(mockSession())

    const mock = createMockSupabaseSequence([
      { data: patients, count: 1 },
      { data: [{ paciente_id: 'p5' }] }, // has consultas
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/pacientes')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.data[0].datos_desactualizados).toBe(true)
    expect(body.data[0].primera_cita).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// POST /api/pacientes
// ---------------------------------------------------------------------------
describe('POST /api/pacientes', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createJsonRequest('/api/pacientes', { nombre: 'Test' })

    const res = await POST(req)

    expect(res.status).toBe(401)
  })

  it('dedup returns existing patient when same nombre+apellidos within 60s', async () => {
    const existing = [{ id: 'p-existing', nombre: 'Ana', apellidos: 'Ruiz' }]
    mockedGetSession.mockResolvedValue(mockSession())

    // Call 1: dedup check finds existing
    const mock = createMockSupabaseSequence([
      { data: existing },
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/pacientes', {
      nombre: 'Ana',
      apellidos: 'Ruiz',
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(201)
    expect(body).toEqual(existing)
    // Only one .from() call (dedup), no insert
    expect(mock.from).toHaveBeenCalledTimes(1)
  })

  it('inserts new patient with org_id when no dedup match', async () => {
    const inserted = [{ id: 'p-new', nombre: 'Pedro', apellidos: 'Vega' }]
    mockedGetSession.mockResolvedValue(mockSession())

    // Call 1: dedup check finds nothing
    // Call 2: insert
    const mock = createMockSupabaseSequence([
      { data: [] },      // no dedup match
      { data: inserted }, // insert result
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/pacientes', {
      nombre: 'Pedro',
      apellidos: 'Vega',
      telefono_principal: '9511234567',
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(201)
    expect(body).toEqual(inserted)
    expect(mock.from).toHaveBeenCalledTimes(2)
    expect(mock.from).toHaveBeenNthCalledWith(1, 'pacientes')
    expect(mock.from).toHaveBeenNthCalledWith(2, 'pacientes')

    // Verify insert was called with org_id
    const insertChain = mock.from.mock.results[1].value
    expect(insertChain.insert).toHaveBeenCalledWith([
      expect.objectContaining({
        nombre: 'Pedro',
        apellidos: 'Vega',
        telefono_principal: '9511234567',
        organization_id: 'org-456',
      }),
    ])
  })
})

// ---------------------------------------------------------------------------
// PUT /api/pacientes
// ---------------------------------------------------------------------------
describe('PUT /api/pacientes', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 400 when id missing', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createJsonRequest('/api/pacientes', { nombre: 'Updated' }, 'PUT')

    const res = await PUT(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('ID requerido')
  })
})

// ---------------------------------------------------------------------------
// DELETE /api/pacientes
// ---------------------------------------------------------------------------
describe('DELETE /api/pacientes', () => {
  beforeEach(() => vi.clearAllMocks())

  it('soft-deletes (sets deleted_at)', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock, chain } = createMockSupabase({ data: null })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/pacientes', { id: 'p-del' }, 'DELETE')

    const res = await DELETE(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)
    expect(mock.from).toHaveBeenCalledWith('pacientes')
    expect(chain.update).toHaveBeenCalledWith(
      expect.objectContaining({ deleted_at: expect.any(String) }),
    )
    expect(chain.eq).toHaveBeenCalledWith('id', 'p-del')
    expect(chain.eq).toHaveBeenCalledWith('organization_id', 'org-456')
  })
})
