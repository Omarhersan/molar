import { describe, it, expect } from 'vitest'
import { escapePostgrestSearch, esc } from './sanitize'

describe('escapePostgrestSearch', () => {
  it('escapes backslashes', () => {
    expect(escapePostgrestSearch('path\\to')).toBe('path\\\\to')
  })

  it('escapes PostgREST special characters: % _ , . ( )', () => {
    expect(escapePostgrestSearch('100%')).toBe('100\\%')
    expect(escapePostgrestSearch('first_name')).toBe('first\\_name')
    expect(escapePostgrestSearch('a,b')).toBe('a\\,b')
    expect(escapePostgrestSearch('v1.0')).toBe('v1\\.0')
    expect(escapePostgrestSearch('fn(x)')).toBe('fn\\(x\\)')
  })

  it('trims whitespace and truncates to 100 characters', () => {
    expect(escapePostgrestSearch('  hello  ')).toBe('hello')
    const longInput = 'a'.repeat(150)
    expect(escapePostgrestSearch(longInput)).toHaveLength(100)
  })

  it('handles empty string', () => {
    expect(escapePostgrestSearch('')).toBe('')
  })

  it('handles input with only whitespace', () => {
    expect(escapePostgrestSearch('   ')).toBe('')
  })

  it('escapes multiple special chars in one string', () => {
    expect(escapePostgrestSearch('Dr. López (100%)')).toBe(
      'Dr\\. López \\(100\\%\\)'
    )
  })
})

describe('esc', () => {
  it('escapes HTML entities', () => {
    expect(esc('<script>alert("xss")</script>')).toBe(
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
    )
  })

  it('escapes ampersands and single quotes', () => {
    expect(esc("Tom & Jerry's")).toBe('Tom &amp; Jerry&#39;s')
  })

  it('returns empty string for null', () => {
    expect(esc(null)).toBe('')
  })

  it('returns empty string for undefined', () => {
    expect(esc(undefined)).toBe('')
  })

  it('returns empty string for empty input', () => {
    expect(esc('')).toBe('')
  })
})
