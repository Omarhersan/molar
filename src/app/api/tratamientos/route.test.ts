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
// GET /api/tratamientos
// ---------------------------------------------------------------------------
describe('GET /api/tratamientos', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createRequest('/api/tratamientos')

    const res = await GET(req)

    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('No autenticado')
  })

  it('returns treatments with joins', async () => {
    const treatments = [
      {
        id: 't1',
        nombre: 'Ortodoncia',
        paciente: { nombre: 'Ana', apellidos: 'Lopez' },
        doctor: { nombre: 'Dr. Juan', apellidos: 'Perez' },
      },
    ]
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock, chain } = createMockSupabase({ data: treatments })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/tratamientos')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body).toEqual(treatments)
    expect(mock.from).toHaveBeenCalledWith('tratamientos')
    expect(chain.select).toHaveBeenCalledWith(
      '*, paciente:pacientes(nombre, apellidos), doctor:usuarios!tratamientos_doctor_id_fkey(nombre, apellidos)',
    )
    expect(chain.eq).toHaveBeenCalledWith('organization_id', 'org-456')
    expect(chain.order).toHaveBeenCalledWith('created_at', { ascending: false })
  })
})

// ---------------------------------------------------------------------------
// POST /api/tratamientos
// ---------------------------------------------------------------------------
describe('POST /api/tratamientos', () => {
  beforeEach(() => vi.clearAllMocks())

  it('rejects "Cuenta General" with 400', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createJsonRequest('/api/tratamientos', {
      nombre: ' Cuenta General ',
      paciente_id: 'p1',
      doctor_id: 'd1',
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toContain('Cuenta General')
  })

  it('creates treatment with org_id, returns 201', async () => {
    const created = [{ id: 't-new', nombre: 'Limpieza', organization_id: 'org-456' }]
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock, chain } = createMockSupabase({ data: created })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/tratamientos', {
      nombre: 'Limpieza',
      paciente_id: 'p1',
      doctor_id: 'd1',
      costo_total: 5000,
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(201)
    expect(body).toEqual(created)
    expect(mock.from).toHaveBeenCalledWith('tratamientos')
    expect(chain.insert).toHaveBeenCalledWith([
      expect.objectContaining({
        nombre: 'Limpieza',
        paciente_id: 'p1',
        doctor_id: 'd1',
        costo_total: 5000,
        organization_id: 'org-456',
      }),
    ])
  })
})

// ---------------------------------------------------------------------------
// PUT /api/tratamientos
// ---------------------------------------------------------------------------
describe('PUT /api/tratamientos', () => {
  beforeEach(() => vi.clearAllMocks())

  it('rejects "Cuenta General" with 400', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createJsonRequest(
      '/api/tratamientos',
      { id: 't1', nombre: 'cuenta general' },
      'PUT',
    )

    const res = await PUT(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toContain('Cuenta General')
  })

  it('updates with org_id filter', async () => {
    const updated = [{ id: 't1', nombre: 'Brackets', costo_total: 12000 }]
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock, chain } = createMockSupabase({ data: updated })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest(
      '/api/tratamientos',
      { id: 't1', costo_total: 12000 },
      'PUT',
    )

    const res = await PUT(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body).toEqual(updated)
    expect(mock.from).toHaveBeenCalledWith('tratamientos')
    expect(chain.update).toHaveBeenCalledWith({ costo_total: 12000 })
    expect(chain.eq).toHaveBeenCalledWith('id', 't1')
    expect(chain.eq).toHaveBeenCalledWith('organization_id', 'org-456')
  })
})

// ---------------------------------------------------------------------------
// DELETE /api/tratamientos
// ---------------------------------------------------------------------------
describe('DELETE /api/tratamientos', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 400 when id missing', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createJsonRequest('/api/tratamientos', {}, 'DELETE')

    const res = await DELETE(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('ID requerido')
  })

  it('cascades: presupuestos first, then treatment', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    // Call 1: delete presupuestos
    // Call 2: delete tratamiento
    const mock = createMockSupabaseSequence([
      { data: null },           // presupuestos delete
      { data: null, error: null }, // tratamiento delete
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/tratamientos', { id: 't1' }, 'DELETE')

    const res = await DELETE(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)
    expect(mock.from).toHaveBeenCalledTimes(2)
    expect(mock.from).toHaveBeenNthCalledWith(1, 'presupuestos')
    expect(mock.from).toHaveBeenNthCalledWith(2, 'tratamientos')

    // Verify presupuestos delete used tratamiento_id filter
    const presupuestosChain = mock.from.mock.results[0].value
    expect(presupuestosChain.delete).toHaveBeenCalled()
    expect(presupuestosChain.eq).toHaveBeenCalledWith('tratamiento_id', 't1')
    expect(presupuestosChain.eq).toHaveBeenCalledWith('organization_id', 'org-456')

    // Verify tratamiento delete
    const tratamientoChain = mock.from.mock.results[1].value
    expect(tratamientoChain.delete).toHaveBeenCalled()
    expect(tratamientoChain.eq).toHaveBeenCalledWith('id', 't1')
    expect(tratamientoChain.eq).toHaveBeenCalledWith('organization_id', 'org-456')
  })
})
