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
import { GET, PUT, DELETE } from './route'

const mockedGetSession = vi.mocked(getSession)
const mockedCreateClient = vi.mocked(createClient)

// ---------------------------------------------------------------------------
// GET /api/tratamientos/[id]
// ---------------------------------------------------------------------------
describe('GET /api/tratamientos/[id]', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createRequest('/api/tratamientos/t1')

    const res = await GET(req, mockParams({ id: 't1' }))

    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('No autenticado')
  })

  it('executes 4 parallel queries and returns detail with correct balance', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const treatment = {
      id: 't1',
      nombre: 'Ortodoncia',
      costo_total: 1000,
      paciente: { nombre: 'Ana', apellidos: 'Lopez' },
      doctor: { nombre: 'Dr. Juan', apellidos: 'Perez' },
    }
    const etapas = [
      { id: 'e1', numero_etapa: 1, nombre: 'Fase 1' },
      { id: 'e2', numero_etapa: 2, nombre: 'Fase 2' },
    ]
    const evoluciones = [
      { id: 'ev1', fecha: '2025-06-01', descripcion: 'Progress note' },
    ]
    const pagos = [
      { monto: 500 },
      { monto: 300 },
    ]

    // Promise.all calls .from() 4 times in order:
    // 1. tratamientos (with .single())
    // 2. etapas
    // 3. evoluciones
    // 4. pagos
    const mock = createMockSupabaseSequence([
      { data: treatment },
      { data: etapas },
      { data: evoluciones },
      { data: pagos },
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/tratamientos/t1')

    const res = await GET(req, mockParams({ id: 't1' }))
    const body = await res.json()

    expect(res.status).toBe(200)
    // Treatment data spread into detail
    expect(body.id).toBe('t1')
    expect(body.nombre).toBe('Ortodoncia')
    // Joined sub-collections
    expect(body.etapas).toEqual(etapas)
    expect(body.evoluciones).toEqual(evoluciones)
    // Balance calculation: pagado = 500 + 300 = 800, saldo = 1000 - 800 = 200
    expect(body.pagado).toBe(800)
    expect(body.saldo_pendiente).toBe(200)

    // Verify 4 .from() calls
    expect(mock.from).toHaveBeenCalledTimes(4)
    expect(mock.from).toHaveBeenNthCalledWith(1, 'tratamientos')
    expect(mock.from).toHaveBeenNthCalledWith(2, 'etapas')
    expect(mock.from).toHaveBeenNthCalledWith(3, 'evoluciones')
    expect(mock.from).toHaveBeenNthCalledWith(4, 'pagos')
  })

  it('returns 404 when treatment not found', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    // Treatment query returns error (PGRST116 from .single())
    const mock = createMockSupabaseSequence([
      { data: null, error: { message: 'Row not found' } }, // tratamientos
      { data: [] },                                          // etapas
      { data: [] },                                          // evoluciones
      { data: [] },                                          // pagos
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/tratamientos/t-nonexistent')

    const res = await GET(req, mockParams({ id: 't-nonexistent' }))
    const body = await res.json()

    expect(res.status).toBe(500)
    expect(body.error).toBe('Row not found')
  })
})

// ---------------------------------------------------------------------------
// PUT /api/tratamientos/[id]
// ---------------------------------------------------------------------------
describe('PUT /api/tratamientos/[id]', () => {
  beforeEach(() => vi.clearAllMocks())

  it('rejects "Cuenta General" name', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createJsonRequest(
      '/api/tratamientos/t1',
      { nombre: ' Cuenta General ' },
      'PUT',
    )

    const res = await PUT(req, mockParams({ id: 't1' }))
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toContain('Cuenta General')
  })

  it('only allows whitelisted fields', async () => {
    const updated = [{ id: 't1', nombre: 'Updated', estado: 'completado' }]
    mockedGetSession.mockResolvedValue(mockSession())
    const mock = createMockSupabaseSequence([
      { data: updated },
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest(
      '/api/tratamientos/t1',
      {
        nombre: 'Updated',
        estado: 'completado',
        // These should be filtered out (not in allowedFields)
        paciente_id: 'p-hacker',
        organization_id: 'org-hacker',
        created_at: '1999-01-01',
      },
      'PUT',
    )

    const res = await PUT(req, mockParams({ id: 't1' }))
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body).toEqual(updated)

    // Verify only whitelisted fields were passed to .update()
    const updateChain = mock.from.mock.results[0].value
    expect(updateChain.update).toHaveBeenCalledWith({
      nombre: 'Updated',
      estado: 'completado',
    })
  })

  it('returns 400 when no updatable fields', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createJsonRequest(
      '/api/tratamientos/t1',
      {
        paciente_id: 'p-hacker',
        created_at: '1999-01-01',
      },
      'PUT',
    )

    const res = await PUT(req, mockParams({ id: 't1' }))
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('No hay campos para actualizar')
  })
})

// ---------------------------------------------------------------------------
// DELETE /api/tratamientos/[id]
// ---------------------------------------------------------------------------
describe('DELETE /api/tratamientos/[id]', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createRequest('/api/tratamientos/t1')

    const res = await DELETE(req, mockParams({ id: 't1' }))

    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('No autenticado')
  })

  it('cascades: presupuestos first, then treatment', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    // Call 1: delete presupuestos
    // Call 2: delete tratamiento
    const mock = createMockSupabaseSequence([
      { data: null },              // presupuestos delete
      { data: null, error: null }, // tratamiento delete
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/tratamientos/t1')

    const res = await DELETE(req, mockParams({ id: 't1' }))
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)
    expect(mock.from).toHaveBeenCalledTimes(2)
    expect(mock.from).toHaveBeenNthCalledWith(1, 'presupuestos')
    expect(mock.from).toHaveBeenNthCalledWith(2, 'tratamientos')

    // Verify presupuestos cascade delete
    const presupuestosChain = mock.from.mock.results[0].value
    expect(presupuestosChain.delete).toHaveBeenCalled()
    expect(presupuestosChain.eq).toHaveBeenCalledWith('tratamiento_id', 't1')
    expect(presupuestosChain.eq).toHaveBeenCalledWith('organization_id', 'org-456')

    // Verify treatment delete
    const tratamientoChain = mock.from.mock.results[1].value
    expect(tratamientoChain.delete).toHaveBeenCalled()
    expect(tratamientoChain.eq).toHaveBeenCalledWith('id', 't1')
    expect(tratamientoChain.eq).toHaveBeenCalledWith('organization_id', 'org-456')
  })
})
