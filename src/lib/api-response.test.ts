import { describe, it, expect } from 'vitest'
import { jsonResponse, errorResponse } from './api-response'

describe('jsonResponse', () => {
  it('returns 200 with JSON body and Content-Type header', async () => {
    const res = jsonResponse({ ok: true })

    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toBe('application/json')

    const body = await res.json()
    expect(body).toEqual({ ok: true })
  })

  it('sets Cache-Control when cacheSeconds is provided', () => {
    const res = jsonResponse({}, { cacheSeconds: 300 })
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=300')
  })

  it('sets private Cache-Control when isPrivate is true', () => {
    const res = jsonResponse({}, { cacheSeconds: 60, isPrivate: true })
    expect(res.headers.get('Cache-Control')).toBe('private, max-age=60')
  })

  it('does not set Cache-Control when cacheSeconds is 0 or absent', () => {
    expect(jsonResponse({}).headers.get('Cache-Control')).toBeNull()
    expect(jsonResponse({}, { cacheSeconds: 0 }).headers.get('Cache-Control')).toBeNull()
  })

  it('supports custom status code', () => {
    const res = jsonResponse({ created: true }, { status: 201 })
    expect(res.status).toBe(201)
  })
})

describe('errorResponse', () => {
  it('returns error JSON with the given status', async () => {
    const res = errorResponse('Not found', 404)

    expect(res.status).toBe(404)
    expect(res.headers.get('Content-Type')).toBe('application/json')

    const body = await res.json()
    expect(body).toEqual({ error: 'Not found' })
  })

  it('defaults to status 500', () => {
    const res = errorResponse('Unexpected error')
    expect(res.status).toBe(500)
  })
})
