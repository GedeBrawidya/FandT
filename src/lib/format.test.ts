import { describe, it, expect } from 'vitest'
import { formatDate, formatDateLong, getJakartaDateStr } from './format'

describe('format helpers', () => {
  it('returns dash for invalid or empty dates', () => {
    expect(formatDate('')).toBe('-')
    expect(formatDate('invalid-date')).toBe('-')
    expect(formatDateLong('not-a-date')).toBe('-')
  })

  it('formats YYYY-MM-DD cleanly without shifting days', () => {
    const formatted = formatDate('2026-12-01')
    expect(formatted).toContain('01')
    expect(formatted).toContain('2026')
  })

  it('returns YYYY-MM-DD string for Jakarta timezone', () => {
    expect(getJakartaDateStr(new Date('2026-12-03T10:00:00Z'))).toBe('2026-12-03')
  })
})
