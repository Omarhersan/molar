import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getSession } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  createRequest,
  createJsonRequest,
  mockSession,
  mockParams,
  createMockSupabase,
  createMockSupabaseSequence,
} from '@/test/helpers'
import { GET, PATCH, DELETE } from './route'

const mockedGetSession = vi.mocked(getSession)
const mockedCreateAdminClient = vi.mocked(createAdminClient)

// ---------------------------------------------------------------------------
// Helper: build an admin mock with both auth.admin and .from() support
// ---------------------------------------------------------------------------
function buildAdminMockWithAuth(
  fromResults: Array<{ data: unknown; error?: { message: string } | null; count?: number | null }>,
  authOverrides: Record<string, unknown> = {},
) {
  let callIndex = 0

  const chainMethods = [
    'select', 'insert', 'update', 'delete', 'upsert',
    'eq', 'neq', 'gt', 'gte', 'lt', 'lte',
    'is', 'in', 'ilike', 'like', 'or', 'not',
    'order', 'range', 'limit', 'single', 'maybeSingle', 'returns',
  ]

  function makeChain(result: { data: unknown; error?: { message: string } | null; count?: number | null }) {
    const chain: Record<string, unknown> = {}
    for (const m of chainMethods) {
      chain[m] = vi.fn(() => chain)
    }
    Object.defineProperty(chain, 'then', {
      value: (resolve: (v: unknown) => void) =>
        Promise.resolve({
          data: result.data,
          error: result.error ?? null,
          count: result.count ?? null,
        }).then(resolve),
      writable: true,
      configurable: true,
    })
    return chain
  }

  const mock = {
    from: vi.fn(() => {
      const idx = callIndex++
      const r = fromResults[idx] ?? fromResults[fromResults.length - 1]
      return makeChain(r)
    }),
    auth: {
      admin: {
        updateUserById: vi.fn(async () => ({
          data: authOverrides.updateUserData ?? { user: { id: 'u1' } },
          error: authOverrides.updateUserError ?? null,
        })),
        createUser: vi.fn(async () => ({
          data: authOverrides.createUserData ?? { user: { id: 'u1' } },
          error: authOverrides.createUserError ?? null,
        })),
        listUsers: vi.fn(async () => ({
          data: authOverrides.listUsersData ?? { users: [] },
          error: authOverrides.listUsersError ?? null,
        })),
      },
    },
  }

  return mock
}

// ---------------------------------------------------------------------------
// GET /api/users/[id]
// ---------------------------------------------------------------------------
describe('GET /api/users/[id]', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 401 without session', async () => {
    mockedGetSession.mockResolvedValue(null)
    const req = createRequest('/api/users/u1')

    const res = await GET(req, mockParams({ id: 'u1' }))

    expect(res.status).toBe(401)
    const body = await res.json()
    expect(body.error).toBe('No autenticado')
  })

  it('returns 404 when user not in org', async () => {
    mockedGetSession.mockResolvedValue(mockSession())
    const { mock } = createMockSupabase({
      data: null,
      error: { message: 'Row not found' },
    })
    mockedCreateAdminClient.mockReturnValue(mock as never)

    const req = createRequest('/api/users/u-missing')

    const res = await GET(req, mockParams({ id: 'u-missing' }))
    const body = await res.json()

    expect(res.status).toBe(404)
    expect(body.error).toBe('Usuario no encontrado')
  })
})

// ---------------------------------------------------------------------------
// PATCH /api/users/[id]
// ---------------------------------------------------------------------------
describe('PATCH /api/users/[id]', () => {
  beforeEach(() => vi.clearAllMocks())

  it('updates auth and profile fields', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    // Call 1: verify user in org (returns existing user)
    // Call 2: update profile (.from('usuarios').update())
    const adminMock = buildAdminMockWithAuth([
      { data: { id: 'u1' } },   // verify
      { data: null },            // update profile
    ])
    mockedCreateAdminClient.mockReturnValue(adminMock as never)

    const req = createJsonRequest(
      '/api/users/u1',
      { email: 'new@clinic.com', password: 'newpass', nombre: 'Updated' },
      'PATCH',
    )

    const res = await PATCH(req, mockParams({ id: 'u1' }))
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)

    // Auth was updated with email + password
    expect(adminMock.auth.admin.updateUserById).toHaveBeenCalledWith('u1', {
      email: 'new@clinic.com',
      password: 'newpass',
    })

    // Profile was updated (nombre only, email/password stripped)
    expect(adminMock.from).toHaveBeenCalledWith('usuarios')
    const updateChain = adminMock.from.mock.results[1].value
    expect(updateChain.update).toHaveBeenCalledWith(
      expect.objectContaining({ nombre: 'Updated' }),
    )
  })

  it('returns 404 when user not found', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    // Call 1: verify user in org - not found
    const adminMock = buildAdminMockWithAuth([
      { data: null },
    ])
    mockedCreateAdminClient.mockReturnValue(adminMock as never)

    const req = createJsonRequest('/api/users/u-missing', { nombre: 'X' }, 'PATCH')

    const res = await PATCH(req, mockParams({ id: 'u-missing' }))
    const body = await res.json()

    expect(res.status).toBe(404)
    expect(body.error).toBe('Usuario no encontrado')
  })

  it('warns about orphan appointments when deactivating doctor', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    // Call 1: verify user in org
    // Call 2: update profile (set estado=inactivo)
    // Call 3: fetch user rol
    // Call 4: count orphan consultas
    const adminMock = buildAdminMockWithAuth([
      { data: { id: 'u1' } },                        // verify
      { data: null },                                  // update profile
      { data: { rol: 'doctor' } },                     // check rol
      { data: null, count: 3 },                        // orphan count
    ])
    mockedCreateAdminClient.mockReturnValue(adminMock as never)

    const req = createJsonRequest(
      '/api/users/u1',
      { estado: 'inactivo' },
      'PATCH',
    )

    const res = await PATCH(req, mockParams({ id: 'u1' }))
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)
    expect(body.warning).toBe('Este doctor tiene 3 cita(s) pendiente(s)')
  })
})

// ---------------------------------------------------------------------------
// DELETE /api/users/[id]
// ---------------------------------------------------------------------------
describe('DELETE /api/users/[id]', () => {
  beforeEach(() => vi.clearAllMocks())

  it('bans in auth + soft-deletes in DB', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    // Call 1: verify user in org (non-doctor)
    // Call 2: soft delete (.update estado=inactivo)
    const adminMock = buildAdminMockWithAuth([
      { data: { id: 'u1', rol: 'recepcion' } }, // verify
      { data: null },                              // soft delete
    ])
    mockedCreateAdminClient.mockReturnValue(adminMock as never)

    const req = createRequest('/api/users/u1')

    const res = await DELETE(req, mockParams({ id: 'u1' }))
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)

    // Auth ban
    expect(adminMock.auth.admin.updateUserById).toHaveBeenCalledWith('u1', {
      ban_duration: '876000h',
    })

    // Soft delete
    expect(adminMock.from).toHaveBeenCalledWith('usuarios')
    const deleteChain = adminMock.from.mock.results[1].value
    expect(deleteChain.update).toHaveBeenCalledWith({ estado: 'inactivo' })
  })

  it('warns about orphan appointments for doctor users', async () => {
    mockedGetSession.mockResolvedValue(mockSession())

    // Call 1: verify user in org (doctor)
    // Call 2: soft delete
    // Call 3: count orphan consultas
    const adminMock = buildAdminMockWithAuth([
      { data: { id: 'u1', rol: 'doctor' } }, // verify - is doctor
      { data: null },                           // soft delete
      { data: null, count: 5 },                 // orphan count
    ])
    mockedCreateAdminClient.mockReturnValue(adminMock as never)

    const req = createRequest('/api/users/u1')

    const res = await DELETE(req, mockParams({ id: 'u1' }))
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)
    expect(body.warning).toBe('Este doctor tiene 5 cita(s) pendiente(s)')
  })
})
