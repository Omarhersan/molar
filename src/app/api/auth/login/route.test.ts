import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  createJsonRequest,
  createMockSupabaseSequence,
} from '@/test/helpers'
import { POST } from './route'

vi.mock('@/lib/auth', () => ({
  getAuthErrorMessage: vi.fn((msg: string) => `translated: ${msg}`),
}))

vi.mock('@/config/permissions', () => ({
  DEFAULT_REDIRECT: {
    owner: '/agenda',
    admin: '/agenda',
    doctor: '/agenda/doctor',
    recepcion: '/agenda',
    contador: '/contador',
  },
}))

const mockedCreateClient = vi.mocked(createClient)
const mockedCreateAdminClient = vi.mocked(createAdminClient)

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Builds a plain (non-thenable) Supabase mock with auth.signInWithPassword.
 * The top-level object must NOT be thenable so `await createClient()` returns
 * the mock itself, not a resolved query result.
 */
function buildAuthClientMock(overrides: {
  signInData?: unknown
  signInError?: { message: string } | null
} = {}) {
  return {
    auth: {
      signInWithPassword: vi.fn(async () => ({
        data: overrides.signInData ?? {
          user: { id: 'user-1' },
          session: { access_token: 'tok-123' },
        },
        error: overrides.signInError ?? null,
      })),
    },
  }
}

// ---------------------------------------------------------------------------
// POST /api/auth/login
// ---------------------------------------------------------------------------
describe('POST /api/auth/login', () => {
  beforeEach(() => vi.clearAllMocks())

  it('returns 400 when email/password missing', async () => {
    const req = createJsonRequest('/api/auth/login', { email: 'test@clinic.com' })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(400)
    expect(body.error).toBe('Email y contrase\u00f1a son requeridos')
  })

  it('returns 401 on bad credentials (with translated error message)', async () => {
    const authMock = buildAuthClientMock({
      signInData: { user: null, session: null },
      signInError: { message: 'Invalid login credentials' },
    })
    mockedCreateClient.mockResolvedValue(authMock as never)

    const req = createJsonRequest('/api/auth/login', {
      email: 'wrong@clinic.com',
      password: 'bad-password',
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(401)
    expect(body.success).toBe(false)
    expect(body.error).toBe('translated: Invalid login credentials')
  })

  it('returns 401 when no session created', async () => {
    const authMock = buildAuthClientMock({
      signInData: { user: { id: 'user-1' }, session: null },
      signInError: null,
    })
    mockedCreateClient.mockResolvedValue(authMock as never)

    const req = createJsonRequest('/api/auth/login', {
      email: 'test@clinic.com',
      password: 'correct-password',
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(401)
    expect(body.success).toBe(false)
    expect(body.error).toBe('No se pudo crear la sesi\u00f3n')
  })

  it('returns success with role-based redirect (doctor -> /agenda/doctor)', async () => {
    const authMock = buildAuthClientMock()
    mockedCreateClient.mockResolvedValue(authMock as never)

    // createAdminClient is sync; returns a mock with .from() chain
    // Sequential calls on admin:
    // 1. usuarios -> select rol (returns doctor)
    // 2. usuarios -> update last_activity (fire-and-forget)
    const adminMock = createMockSupabaseSequence([
      { data: { rol: 'doctor' } },  // 1. role lookup
      { data: null },                 // 2. last_activity update
    ])
    mockedCreateAdminClient.mockReturnValue(adminMock as never)

    const req = createJsonRequest('/api/auth/login', {
      email: 'doctor@clinic.com',
      password: 'correct-password',
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)
    expect(body.redirectTo).toBe('/agenda/doctor')

    // Verify auth was called correctly
    expect(authMock.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'doctor@clinic.com',
      password: 'correct-password',
    })

    // Verify role lookup on admin client
    expect(adminMock.from).toHaveBeenNthCalledWith(1, 'usuarios')
  })

  it('returns 500 on unexpected exception', async () => {
    // createClient itself throws
    mockedCreateClient.mockRejectedValue(new Error('Connection refused'))

    const req = createJsonRequest('/api/auth/login', {
      email: 'test@clinic.com',
      password: 'pass',
    })

    const res = await POST(req)
    const body = await res.json()

    expect(res.status).toBe(500)
    expect(body.error).toBe('Error del servidor. Intenta de nuevo.')
  })
})
