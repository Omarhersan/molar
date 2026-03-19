import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/status-transitions', () => ({
  canTransition: vi.fn(() => true),
}))

import { getSession } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { canTransition } from '@/lib/status-transitions'
import {
  createRequest,
  createJsonRequest,
  mockSession,
  createMockSupabase,
  createMockSupabaseSequence,
} from '@/test/helpers'
import { GET, POST, PUT, DELETE, PATCH } from './route'

const mockedGetSession = vi.mocked(getSession)
const mockedCreateClient = vi.mocked(createClient)
const mockedCanTransition = vi.mocked(canTransition)

// ---------------------------------------------------------------------------
// GET /api/citas
// ---------------------------------------------------------------------------
describe('GET /api/citas', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createRequest('/api/citas')

    const res = await GET(req)

    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('No autenticado')
  })

  it('returns paginated appointments with org_id filter', async () => {
    const appointments = [
      { id: 'c1', fecha: '2025-06-01', hora_inicio: '09:00', estado: 'programada' },
      { id: 'c2', fecha: '2025-06-01', hora_inicio: '10:00', estado: 'programada' },
    ]
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock, chain } = createMockSupabase({ data: appointments, count: 2 })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/citas?page=1&limit=10')

    const res = await GET(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.data).toEqual(appointments)
    expect(body.total).toBe(2)
    expect(body.page).toBe(1)
    expect(body.limit).toBe(10)
    expect(body.totalPages).toBe(1)
    expect(mock.from).toHaveBeenCalledWith('consultas')
    expect(chain.eq).toHaveBeenCalledWith('organization_id', 'org-456')
    expect(chain.is).toHaveBeenCalledWith('deleted_at', null)
    expect(chain.order).toHaveBeenCalledWith('fecha', { ascending: false })
    expect(chain.range).toHaveBeenCalledWith(0, 9)
  })

  it('applies filters (paciente_id, doctor_id, fecha)', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock, chain } = createMockSupabase({ data: [], count: 0 })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest(
      '/api/citas?paciente_id=p1&doctor_id=d1&fecha=2025-06-01',
    )

    const res = await GET(req)

    expect(res.status).toBe(200)
    expect(chain.eq).toHaveBeenCalledWith('paciente_id', 'p1')
    expect(chain.eq).toHaveBeenCalledWith('doctor_id', 'd1')
    expect(chain.eq).toHaveBeenCalledWith('fecha', '2025-06-01')
  })

  it('handles only_deleted mode', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock, chain } = createMockSupabase({ data: [], count: 0 })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/citas?only_deleted=true')

    const res = await GET(req)

    expect(res.status).toBe(200)
    expect(chain.not).toHaveBeenCalledWith('deleted_at', 'is', null)
    // .is('deleted_at', null) should NOT have been called
    expect(chain.is).not.toHaveBeenCalledWith('deleted_at', null)
  })
})

// ---------------------------------------------------------------------------
// POST /api/citas
// ---------------------------------------------------------------------------
describe('POST /api/citas', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createJsonRequest('/api/citas', { fecha: '2025-06-01' })

    const res = await POST(req)

    expect(res.status).toBe(401)
  })

  it('creates appointment with org_id and returns 201', async () => {
    const created = [{ id: 'c-new', fecha: '2025-06-01', hora_inicio: '09:00' }]
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock, chain } = createMockSupabase({ data: created })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/citas', {
      fecha: '2025-06-01',
      hora_inicio: '09:00',
      doctor_id: 'd1',
      paciente_id: 'p1',
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(201)
    expect(body).toEqual(created)
    expect(mock.from).toHaveBeenCalledWith('consultas')
    expect(chain.insert).toHaveBeenCalledWith([
      expect.objectContaining({
        fecha: '2025-06-01',
        hora_inicio: '09:00',
        doctor_id: 'd1',
        paciente_id: 'p1',
        organization_id: 'org-456',
      }),
    ])
  })
})

// ---------------------------------------------------------------------------
// PUT /api/citas
// ---------------------------------------------------------------------------
describe('PUT /api/citas', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 400 when id missing', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createJsonRequest('/api/citas', { estado: 'completada' }, 'PUT')

    const res = await PUT(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('ID requerido')
  })

  it('returns 404 when appointment not found during status change', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const mock = createMockSupabaseSequence([
      { data: null }, // .single() returns null -- appointment not found
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest(
      '/api/citas',
      { id: 'c-nonexistent', estado: 'completada' },
      'PUT',
    )

    const res = await PUT(req)
    const body = await res.json()

    expect(res.status).toBe(404)
    expect(body.error).toBe('Cita no encontrada')
  })

  it('returns 400 when canTransition returns false', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    mockedCanTransition.mockReturnValue(false)

    const mock = createMockSupabaseSequence([
      { data: { estado: 'programada', motivo_cancelacion: null } },
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest(
      '/api/citas',
      { id: 'c1', estado: 'completada' },
      'PUT',
    )

    const res = await PUT(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toContain('Transicion de estado no permitida')
    expect(body.error).toContain('programada -> completada')
    expect(mockedCanTransition).toHaveBeenCalledWith('programada', 'completada', null)
  })

  it('updates successfully when transition is valid', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    mockedCanTransition.mockReturnValue(true)

    const updated = [{ id: 'c1', estado: 'completada' }]
    // Call 1: fetch current estado (.single())
    // Call 2: update
    const mock = createMockSupabaseSequence([
      { data: { estado: 'programada', motivo_cancelacion: null } },
      { data: updated },
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest(
      '/api/citas',
      { id: 'c1', estado: 'completada' },
      'PUT',
    )

    const res = await PUT(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body).toEqual(updated)
    expect(mockedCanTransition).toHaveBeenCalledWith('programada', 'completada', null)
    expect(mock.from).toHaveBeenCalledTimes(2)

    // Verify the update call
    const updateChain = mock.from.mock.results[1].value
    expect(updateChain.update).toHaveBeenCalledWith({ estado: 'completada' })
    expect(updateChain.eq).toHaveBeenCalledWith('id', 'c1')
    expect(updateChain.eq).toHaveBeenCalledWith('organization_id', 'org-456')
  })
})

// ---------------------------------------------------------------------------
// DELETE /api/citas
// ---------------------------------------------------------------------------
describe('DELETE /api/citas', () => {
  beforeEach(() => vi.clearAllMocks())

  it('soft-deletes appointment with motivo_cancelacion', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock, chain } = createMockSupabase({
      data: [{ id: 'c1', deleted_at: '2025-06-01T00:00:00Z' }],
    })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/citas', { id: 'c1' }, 'DELETE')

    const res = await DELETE(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)
    expect(mock.from).toHaveBeenCalledWith('consultas')
    expect(chain.update).toHaveBeenCalledWith(
      expect.objectContaining({
        deleted_at: expect.any(String),
        motivo_cancelacion: 'cancelada',
      }),
    )
    expect(chain.eq).toHaveBeenCalledWith('id', 'c1')
    expect(chain.eq).toHaveBeenCalledWith('organization_id', 'org-456')
  })
})

// ---------------------------------------------------------------------------
// PATCH /api/citas (reschedule)
// ---------------------------------------------------------------------------
describe('PATCH /api/citas', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 400 for invalid action', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const req = createJsonRequest(
      '/api/citas',
      { id: 'c1', action: 'invalid_action' },
      'PATCH',
    )

    const res = await PATCH(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toContain('Accion invalida')
  })

  it('returns 404 when appointment not found', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const mock = createMockSupabaseSequence([
      { data: null }, // preCheck returns null
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest(
      '/api/citas',
      { id: 'c-gone', action: 'reschedule' },
      'PATCH',
    )

    const res = await PATCH(req)
    const body = await res.json()

    expect(res.status).toBe(404)
    expect(body.error).toBe('La cita no existe')
  })

  it('returns 400 when already rescheduled', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const mock = createMockSupabaseSequence([
      { data: { id: 'c1', motivo_cancelacion: 'reagendado' } }, // preCheck
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest(
      '/api/citas',
      { id: 'c1', action: 'reschedule' },
      'PATCH',
    )

    const res = await PATCH(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('La cita ya fue reagendada previamente')
  })

  it('reschedule: soft-deletes original + creates new', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const originalAppointment = {
      id: 'c-old',
      fecha: '2025-06-01',
      hora_inicio: '09:00',
      motivo_cancelacion: null,
    }
    const deletedData = [{ ...originalAppointment, deleted_at: '2025-06-01T12:00:00Z', motivo_cancelacion: 'reagendado' }]
    const newAppointment = [{ id: 'c-new', fecha: '2025-06-15', hora_inicio: '10:00' }]

    // Call 1: preCheck (.select("*").single())
    // Call 2: soft-delete update (.update().select())
    // Call 3: insert new appointment (.insert().select())
    const mock = createMockSupabaseSequence([
      { data: originalAppointment },
      { data: deletedData },
      { data: newAppointment },
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest(
      '/api/citas',
      {
        id: 'c-old',
        action: 'reschedule',
        newAppointmentData: { fecha: '2025-06-15', hora_inicio: '10:00', doctor_id: 'd1' },
      },
      'PATCH',
    )

    const res = await PATCH(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)
    expect(body.deletedAppointment).toEqual(deletedData)
    expect(body.newAppointment).toEqual(newAppointment)
    expect(mock.from).toHaveBeenCalledTimes(3)

    // Verify soft-delete update call
    const softDeleteChain = mock.from.mock.results[1].value
    expect(softDeleteChain.update).toHaveBeenCalledWith(
      expect.objectContaining({
        deleted_at: expect.any(String),
        motivo_cancelacion: 'reagendado',
      }),
    )

    // Verify new appointment insert
    const insertChain = mock.from.mock.results[2].value
    expect(insertChain.insert).toHaveBeenCalledWith([
      expect.objectContaining({
        fecha: '2025-06-15',
        hora_inicio: '10:00',
        doctor_id: 'd1',
        organization_id: 'org-456',
      }),
    ])
  })
})
