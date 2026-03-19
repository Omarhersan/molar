import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getSession } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import {
  createRequest,
  createJsonRequest,
  mockSession,
  mockParams,
  createMockSupabase,
  createMockSupabaseSequence,
} from '@/test/helpers'
import { GET, PUT } from './route'

const mockedGetSession = vi.mocked(getSession)
const mockedCreateClient = vi.mocked(createClient)

// ---------------------------------------------------------------------------
// GET /api/evoluciones/[id]
// ---------------------------------------------------------------------------
describe('GET /api/evoluciones/[id]', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createRequest('/api/evoluciones/evo-1')

    const res = await GET(req, mockParams({ id: 'evo-1' }))

    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('No autenticado')
  })

  it('returns 403 when organization_id mismatch via treatment', async () => {
    mockedGetSession.mockResolvedValue(mockSession({ organizationId: 'org-456' }))

    const evolucion = {
      id: 'evo-1',
      doctor_id: 'doc-1',
      tratamiento: { id: 'trat-1', nombre: 'Ortodoncia', organization_id: 'org-OTHER' },
      doctor: { id: 'doc-1', nombre: 'Juan', apellidos: 'Perez' },
      etapa: null,
      paciente: { id: 'pac-1', nombre: 'Ana', apellidos: 'Lopez' },
    }
    const { mock } = createMockSupabase({ data: evolucion })
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/evoluciones/evo-1')

    const res = await GET(req, mockParams({ id: 'evo-1' }))
    const body = await res.json()

    expect(res.status).toBe(403)
    expect(body.error).toBe('No autorizado')
  })
})

// ---------------------------------------------------------------------------
// PUT /api/evoluciones/[id]
// ---------------------------------------------------------------------------
describe('PUT /api/evoluciones/[id]', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 403 when non-creating doctor tries to edit', async () => {
    // Session user is a doctor but NOT the one who created the evolution
    mockedGetSession.mockResolvedValue(
      mockSession({ userId: 'doc-other', role: 'doctor' }),
    )

    const existing = {
      id: 'evo-1',
      doctor_id: 'doc-creator',
      tratamiento: { id: 'trat-1', organization_id: 'org-456' },
    }

    // 1 call: fetch existing evolution
    const mock = createMockSupabaseSequence([
      { data: existing },
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest(
      '/api/evoluciones/evo-1',
      { procedimiento_realizado: 'Hacked edit', firma: 'some-nip' },
      'PUT',
    )

    const res = await PUT(req, mockParams({ id: 'evo-1' }))
    const body = await res.json()

    expect(res.status).toBe(403)
    expect(body.error).toBe('Solo el doctor que cre\u00f3 la evoluci\u00f3n puede editarla')
  })

  it('allows owner/admin to edit any evolution', async () => {
    // Session user is admin, NOT the creating doctor
    mockedGetSession.mockResolvedValue(
      mockSession({ userId: 'admin-user', role: 'admin' }),
    )

    const existing = {
      id: 'evo-1',
      doctor_id: 'doc-creator',
      tratamiento: { id: 'trat-1', organization_id: 'org-456' },
    }
    const updated = {
      id: 'evo-1',
      procedimiento_realizado: 'Updated procedure',
      tratamiento: { id: 'trat-1', nombre: 'Ortodoncia' },
      doctor: { id: 'doc-creator', nombre: 'Juan', apellidos: 'Perez' },
      etapa: null,
    }

    // Sequential calls:
    // 1. evoluciones -> fetch existing
    // 2. evoluciones -> update
    const mock = createMockSupabaseSequence([
      { data: existing },  // 1. existing
      { data: updated },   // 2. update result
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest(
      '/api/evoluciones/evo-1',
      { procedimiento_realizado: 'Updated procedure', firma: 'admin-nip' },
      'PUT',
    )

    const res = await PUT(req, mockParams({ id: 'evo-1' }))
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.procedimiento_realizado).toBe('Updated procedure')

    // Verify update was called
    expect(mock.from).toHaveBeenNthCalledWith(2, 'evoluciones')
    const updateChain = mock.from.mock.results[1].value
    expect(updateChain.update).toHaveBeenCalledWith(
      expect.objectContaining({
        procedimiento_realizado: 'Updated procedure',
        firma: 'admin-nip',
      }),
    )
  })

  it('requires firma field (returns 400 without it)', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    const existing = {
      id: 'evo-1',
      doctor_id: 'user-123',
      tratamiento: { id: 'trat-1', organization_id: 'org-456' },
    }

    const mock = createMockSupabaseSequence([
      { data: existing },
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest(
      '/api/evoluciones/evo-1',
      { procedimiento_realizado: 'Something' },
      'PUT',
    )

    const res = await PUT(req, mockParams({ id: 'evo-1' }))
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('Firma requerida para editar evoluci\u00f3n')
  })

  it('returns 400 when no updatable fields provided', async () => {
    // NOTE: The firma guard runs before the empty-fields check. Since firma
    // always adds itself to updateData when truthy, the "no updatable fields"
    // path is unreachable through normal usage. We verify the guard ordering:
    // sending firma='' (falsy) triggers the firma guard, NOT the empty-fields
    // check. Sending firma + only disallowed fields still results in at least
    // firma in updateData, so the route succeeds. We test the former path here.
    mockedGetSession.mockResolvedValue(mockSession())

    const existing = {
      id: 'evo-1',
      doctor_id: 'user-123',
      tratamiento: { id: 'trat-1', organization_id: 'org-456' },
    }

    const mock = createMockSupabaseSequence([
      { data: existing },
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    // Empty string firma is falsy -- hits the firma guard first
    const req = createJsonRequest(
      '/api/evoluciones/evo-1',
      { firma: '', paciente_id: 'hacked', created_at: '1999-01-01' },
      'PUT',
    )

    const res = await PUT(req, mockParams({ id: 'evo-1' }))
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('Firma requerida para editar evoluci\u00f3n')
  })
})
