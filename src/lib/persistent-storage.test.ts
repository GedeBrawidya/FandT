import { beforeEach, describe, expect, it } from 'vitest'
import {
  getCookieValue,
  persistentAuthStorage,
  removeCookieValue,
  setCookieValue,
} from './persistent-storage'

function clearAllCookies() {
  const cookies = document.cookie ? document.cookie.split(';') : []
  for (const c of cookies) {
    const eq = c.indexOf('=')
    const name = (eq > -1 ? c.slice(0, eq) : c).trim()
    if (name) {
      document.cookie = `${name}=; Path=/; Max-Age=0`
    }
  }
}

describe('persistentAuthStorage (Cookie + localStorage)', () => {
  beforeEach(() => {
    localStorage.clear()
    clearAllCookies()
  })

  it('persists short values to both localStorage and cookies and restores when localStorage is cleared', () => {
    const payload = JSON.stringify({ user: 'andi', refresh_token: 'rt-123' })
    persistentAuthStorage.setItem('sb-test-auth-token', payload)

    expect(localStorage.getItem('sb-test-auth-token')).toBe(payload)
    expect(getCookieValue('sb-test-auth-token')).toBe(payload)

    // Simulate mobile browser clearing localStorage while keeping cookies
    localStorage.clear()
    expect(persistentAuthStorage.getItem('sb-test-auth-token')).toBe(payload)
    // Auto-rehydrates localStorage from cookie
    expect(localStorage.getItem('sb-test-auth-token')).toBe(payload)
  })

  it('chunks large payloads (> 4KB) across cookies safely including unicode/emoji', () => {
    const bigSession = JSON.stringify({
      access_token: 'a'.repeat(2200),
      refresh_token: 'r'.repeat(1800),
      user: { name: 'Budi Santoso 🎉✨', email: 'budi@example.com' },
    })

    persistentAuthStorage.setItem('sb-big-auth-token', bigSession)
    expect(document.cookie).toContain('sb-big-auth-token.0=')
    expect(document.cookie).toContain('sb-big-auth-token.1=')

    localStorage.clear()
    expect(persistentAuthStorage.getItem('sb-big-auth-token')).toBe(bigSession)
  })

  it('mirrors pre-existing localStorage sessions into cookies automatically on read', () => {
    const legacyPayload = JSON.stringify({ access_token: 'old', refresh_token: 'rt-old' })
    localStorage.setItem('sb-legacy-auth-token', legacyPayload)
    expect(getCookieValue('sb-legacy-auth-token')).toBeNull()

    expect(persistentAuthStorage.getItem('sb-legacy-auth-token')).toBe(legacyPayload)
    expect(getCookieValue('sb-legacy-auth-token')).toBe(legacyPayload)
  })

  it('removes both localStorage and all cookie chunks on sign out', () => {
    const bigPayload = 'x'.repeat(5000)
    setCookieValue('sb-clean-test', bigPayload)
    localStorage.setItem('sb-clean-test', bigPayload)

    persistentAuthStorage.removeItem('sb-clean-test')

    expect(localStorage.getItem('sb-clean-test')).toBeNull()
    expect(getCookieValue('sb-clean-test')).toBeNull()
    expect(document.cookie).not.toContain('sb-clean-test')

    // Direct helper cleanup verification
    setCookieValue('short-cookie', '123')
    expect(getCookieValue('short-cookie')).toBe('123')
    removeCookieValue('short-cookie')
    expect(getCookieValue('short-cookie')).toBeNull()
  })
})
