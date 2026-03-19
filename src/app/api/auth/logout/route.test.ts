import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createClient } from '@/lib/supabase/server'
import { POST } from './route'

const mockedCreateClient = vi.mocked(createClient)

/**
 * Build a plain (non-thenable) supabase mock with auth.signOut.
 * createMockSupabaseWithAuth from helpers is thenable, which breaks
 * `await createClient()` -- the await resolves the inner QueryResult
 * instead of the mock object. We need a plain object here.
 */
function buildAuthMock(signOutImpl?: () => Promise<unknown>) {
  return {
    auth: {
      signOut: vi.fn(signOutImpl ?? (async () => ({ error: null }))),
    },
  }
}

describe('POST /api/auth/logout', () => {
  beforeEach(() => vi.clearAllMocks())

  it('calls signOut and returns success with redirectTo /login', async () => {
    const mock = buildAuthMock()
    mockedCreateClient.mockResolvedValue(mock as never)

    const res = await POST()
    const body = await res.json()

    expect(mock.auth.signOut).toHaveBeenCalled()
    expect(res.status).toBe(200)
    expect(body.success).toBe(true)
    expect(body.redirectTo).toBe('/login')
  })

  it('returns the correct message "Sesi\u00f3n cerrada"', async () => {
    const mock = buildAuthMock()
    mockedCreateClient.mockResolvedValue(mock as never)

    const res = await POST()
    const body = await res.json()

    expect(body.message).toBe('Sesi\u00f3n cerrada')
  })

  it('returns 500 when signOut throws', async () => {
    const mock = buildAuthMock(async () => {
      throw new Error('network failure')
    })
    mockedCreateClient.mockResolvedValue(mock as never)

    const res = await POST()
    const body = await res.json()

    expect(res.status).toBe(500)
    expect(body.error).toBe('Error al cerrar sesi\u00f3n')
  })
})
