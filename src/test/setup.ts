import { vi } from 'vitest'

// Mock Next.js headers/cookies (server-only modules)
vi.mock('next/headers', () => ({
  cookies: vi.fn(() => ({
    getAll: vi.fn(() => []),
    set: vi.fn(),
    delete: vi.fn(),
  })),
  headers: vi.fn(() => new Map()),
}))

// Mock server Supabase client (cookie-based auth)
vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(),
}))

// Mock admin Supabase client (service-role key)
vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn(),
}))

// Mock auth — getSession is the main guard
vi.mock('@/lib/auth', () => ({
  getSession: vi.fn(),
}))
