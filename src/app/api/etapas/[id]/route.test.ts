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
import { PATCH, DELETE } from './route'

const mockedGetSession = vi.mocked(getSession)
const mockedCreateClient = vi.mocked(createClient)

describe('PATCH /api/etapas/[id]', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createJsonRequest('/api/etapas/e1', { estado: 'completada' }, 'PATCH')

    const res = await PATCH(req, mockParams({ id: 'e1' }))

    expect(res.status).toBe(401)
  })

  it('returns 404 when etapa does not belong to org', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const mock = createMockSupabaseSequence([
      { data: null, error: { message: 'not found' } }, // ownership check
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/etapas/e-other', { estado: 'completada' }, 'PATCH')
    const res = await PATCH(req, mockParams({ id: 'e-other' }))
    const body = await res.json()

    expect(res.status).toBe(404)
    expect(body.error).toContain('Etapa no encontrada')
  })

  it('returns 400 when no updatable fields are sent', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const mock = createMockSupabaseSequence([
      { data: { id: 'e1', tratamiento_id: 't1' } }, // ownership OK
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/etapas/e1', { unknown_field: 'nope' }, 'PATCH')
    const res = await PATCH(req, mockParams({ id: 'e1' }))
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('No hay campos para actualizar')
  })

  it('auto-sets fecha_real when estado is "completada"', async () => {
    const updated = [{ id: 'e1', estado: 'completada', fecha_real: '2026-03-19' }]
    mockedGetSession.mockResolvedValue(mockSession())
    const mock = createMockSupabaseSequence([
      { data: { id: 'e1', tratamiento_id: 't1' } }, // ownership OK
      { data: updated },                              // update result
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest('/api/etapas/e1', { estado: 'completada' }, 'PATCH')
    const res = await PATCH(req, mockParams({ id: 'e1' }))

    expect(res.status).toBe(200)

    // Grab the second .from() chain and check what was passed to .update()
    const secondFromCall = mock.from.mock.results[1]
    const updateChain = secondFromCall.value as Record<string, ReturnType<typeof vi.fn>>
    const updateArg = updateChain.update.mock.calls[0][0] as Record<string, unknown>

    expect(updateArg.estado).toBe('completada')
    expect(updateArg.fecha_real).toBeDefined()
    expect(typeof updateArg.fecha_real).toBe('string')
  })

  it('only allows whitelisted fields and ignores unknown fields', async () => {
    const updated = [{ id: 'e1', nombre: 'Adjusted' }]
    mockedGetSession.mockResolvedValue(mockSession())
    const mock = createMockSupabaseSequence([
      { data: { id: 'e1', tratamiento_id: 't1' } }, // ownership OK
      { data: updated },                              // update result
    ])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createJsonRequest(
      '/api/etapas/e1',
      {
        nombre: 'Adjusted',
        hackerField: 'DROP TABLE',
        organization_id: 'evil-org',
        notas: 'Legit note',
      },
      'PATCH',
    )
    const res = await PATCH(req, mockParams({ id: 'e1' }))

    expect(res.status).toBe(200)

    const secondFromCall = mock.from.mock.results[1]
    const updateChain = secondFromCall.value as Record<string, ReturnType<typeof vi.fn>>
    const updateArg = updateChain.update.mock.calls[0][0] as Record<string, unknown>

    expect(updateArg).toEqual({
      nombre: 'Adjusted',
      notas: 'Legit note',
    })
    expect(updateArg).not.toHaveProperty('hackerField')
    expect(updateArg).not.toHaveProperty('organization_id')
  })
})

describe('DELETE /api/etapas/[id]', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createRequest('/api/etapas/e1', { method: 'DELETE' })

    const res = await DELETE(req, mockParams({ id: 'e1' }))

    expect(res.status).toBe(401)
  })

  it('removes with org_id filter', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    // Use sequence mock (non-thenable top-level) for a single query
    const mock = createMockSupabaseSequence([{ data: null }])
    mockedCreateClient.mockResolvedValue(mock as never)

    const req = createRequest('/api/etapas/e1', { method: 'DELETE' })
    const res = await DELETE(req, mockParams({ id: 'e1' }))
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)
    expect(mock.from).toHaveBeenCalledWith('etapas')

    // Verify the chain called delete, eq('id', ...), eq('organization_id', ...)
    const chain = mock.from.mock.results[0].value as Record<string, ReturnType<typeof vi.fn>>
    expect(chain.delete).toHaveBeenCalled()
    expect(chain.eq).toHaveBeenCalledWith('id', 'e1')
    expect(chain.eq).toHaveBeenCalledWith('organization_id', 'org-456')
  })
})
