import { describe, it, expect, vi, beforeEach } from 'vitest'

// Override the global setup.ts mock for @/lib/auth -- we're testing the REAL module
vi.mock('@/lib/auth', async (importOriginal) => {
  return await importOriginal()
})

// Mock dependencies
vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(),
}))

vi.mock('@/config/permissions', () => ({
  MAX_SESSION_DURATION: 10 * 60 * 60 * 1000, // 10 hours
}))

import { getSession, getAuthErrorMessage } from './auth'
import { createClient } from '@/lib/supabase/server'

const mockedCreateClient = vi.mocked(createClient)

// ---------------------------------------------------------------------------
// Helper: build a mock supabase client that supports auth + chainable queries
// ---------------------------------------------------------------------------

interface AuthSetup {
  getUserData?: { user: { id: string; email: string } | null }
  getUserError?: { message: string } | null
  signOutError?: { message: string } | null
}

interface QuerySetup {
  data?: unknown
  error?: { message: string } | null
}

function buildSupabaseMock(
  auth: AuthSetup = {},
  queryResults: QuerySetup[] = [],
) {
  let queryIndex = 0

  function createChain(result: QuerySetup) {
    const resolved = { data: result.data ?? null, error: result.error ?? null }
    const chain: Record<string, unknown> = {}
    const methods = [
      'select', 'insert', 'update', 'delete',
      'eq', 'neq', 'gt', 'gte', 'lt', 'lte',
      'is', 'in', 'ilike', 'like', 'or', 'not',
      'order', 'range', 'limit', 'single', 'maybeSingle',
    ]
    for (const m of methods) {
      chain[m] = vi.fn(() => chain)
    }
    Object.defineProperty(chain, 'then', {
      value: (resolve: (v: unknown) => void) => Promise.resolve(resolved).then(resolve),
      writable: true,
      configurable: true,
    })
    return chain
  }

  const mock = {
    auth: {
      getUser: vi.fn(async () => ({
        data: auth.getUserData ?? { user: null },
        error: auth.getUserError ?? null,
      })),
      signOut: vi.fn(async () => ({
        error: auth.signOutError ?? null,
      })),
    },
    from: vi.fn(() => {
      const idx = queryIndex
      queryIndex++
      const result = queryResults[idx] ?? queryResults[queryResults.length - 1] ?? {}
      return createChain(result)
    }),
  }

  return mock
}

// ---------------------------------------------------------------------------

describe('getSession', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns null when auth.getUser() returns an error', async () => {
    const mock = buildSupabaseMock({
      getUserError: { message: 'invalid token' },
      getUserData: { user: null },
    })
    mockedCreateClient.mockResolvedValue(mock as never)

    const result = await getSession()

    expect(result).toBeNull()
    expect(mock.auth.getUser).toHaveBeenCalled()
  })

  it('returns null when user has no usuarios DB record', async () => {
    const mock = buildSupabaseMock(
      { getUserData: { user: { id: 'u1', email: 'doc@clinic.com' } } },
      [{ data: null }], // first .from('usuarios') returns null
    )
    mockedCreateClient.mockResolvedValue(mock as never)

    const result = await getSession()

    expect(result).toBeNull()
    expect(mock.from).toHaveBeenCalledWith('usuarios')
  })

  it('returns null and calls signOut when session has expired', async () => {
    const expired = new Date(Date.now() - 11 * 60 * 60 * 1000).toISOString() // 11 hours ago
    const mock = buildSupabaseMock(
      { getUserData: { user: { id: 'u1', email: 'doc@clinic.com' } } },
      [
        {
          data: {
            rol: 'admin',
            organization_id: 'org-1',
            last_activity: expired,
            nip_configurado_at: null,
          },
        },
      ],
    )
    mockedCreateClient.mockResolvedValue(mock as never)

    const result = await getSession()

    expect(result).toBeNull()
    expect(mock.auth.signOut).toHaveBeenCalled()
  })

  it('returns a valid UserSession with correct fields', async () => {
    const recent = new Date(Date.now() - 5 * 60 * 1000).toISOString() // 5 min ago
    const mock = buildSupabaseMock(
      { getUserData: { user: { id: 'u1', email: 'doc@clinic.com' } } },
      [
        {
          data: {
            rol: 'doctor',
            organization_id: 'org-7',
            last_activity: recent,
            nip_configurado_at: '2025-01-01T00:00:00Z',
          },
        },
        { data: null }, // fire-and-forget update
      ],
    )
    mockedCreateClient.mockResolvedValue(mock as never)

    const result = await getSession()

    expect(result).toEqual({
      user: { id: 'u1', email: 'doc@clinic.com' },
      role: 'doctor',
      organizationId: 'org-7',
      nipConfigured: true,
    })
  })

  it('fires update to last_activity on success', async () => {
    const recent = new Date(Date.now() - 1000).toISOString()
    const mock = buildSupabaseMock(
      { getUserData: { user: { id: 'u1', email: 'doc@clinic.com' } } },
      [
        {
          data: {
            rol: 'admin',
            organization_id: 'org-1',
            last_activity: recent,
            nip_configurado_at: null,
          },
        },
        { data: null }, // update call
      ],
    )
    mockedCreateClient.mockResolvedValue(mock as never)

    await getSession()

    // The second .from() call is the fire-and-forget update
    expect(mock.from).toHaveBeenCalledTimes(2)
    expect(mock.from).toHaveBeenNthCalledWith(2, 'usuarios')
  })
})

describe('getAuthErrorMessage', () => {
  it('returns Spanish message for known errors and fallback for unknown', () => {
    expect(getAuthErrorMessage('Invalid login credentials')).toBe('Credenciales inv\u00e1lidas')
    expect(getAuthErrorMessage('Email not confirmed')).toBe('Email no confirmado')
    expect(getAuthErrorMessage('User not found')).toBe('Usuario no encontrado')
    expect(getAuthErrorMessage('Something weird')).toBe('Error al iniciar sesi\u00f3n. Intenta de nuevo.')
  })
})
