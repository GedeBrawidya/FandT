export interface AuthStorageAdapter {
  isServer?: boolean
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
  removeItem: (key: string) => void
}

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365 // 365 days
const COOKIE_CHUNK_SIZE = 2800

function hasDocument(): boolean {
  return typeof document !== 'undefined'
}

function getCookieSecurityFlag(): string {
  if (typeof window !== 'undefined' && window.location?.protocol === 'https:') {
    return '; Secure'
  }
  return ''
}

function parseAllCookies(): Map<string, string> {
  const map = new Map<string, string>()
  if (!hasDocument() || !document.cookie) return map

  const pairs = document.cookie.split(';')
  for (const rawPair of pairs) {
    const trimmed = rawPair.trim()
    if (!trimmed) continue
    const eqIndex = trimmed.indexOf('=')
    if (eqIndex <= 0) continue
    const rawName = trimmed.slice(0, eqIndex).trim()
    const rawVal = trimmed.slice(eqIndex + 1)
    try {
      const name = decodeURIComponent(rawName)
      map.set(name, rawVal)
    } catch {
      map.set(rawName, rawVal)
    }
  }
  return map
}

function writeRawCookie(name: string, encodedValue: string, maxAgeSeconds: number): void {
  if (!hasDocument()) return
  const safeName = encodeURIComponent(name)
  const expires = maxAgeSeconds <= 0 ? '; Expires=Thu, 01 Jan 1970 00:00:00 GMT' : ''
  document.cookie = `${safeName}=${encodedValue}; Path=/; Max-Age=${maxAgeSeconds}${expires}; SameSite=Lax${getCookieSecurityFlag()}`
}

export function getCookieValue(key: string): string | null {
  try {
    const cookies = parseAllCookies()
    const direct = cookies.get(key)
    if (direct !== undefined) {
      return decodeURIComponent(direct)
    }

    // Reassemble chunked cookies (`key.0`, `key.1`, ...) when payload exceeds single-cookie size
    const chunks: string[] = []
    let index = 0
    while (cookies.has(`${key}.${index}`)) {
      chunks.push(cookies.get(`${key}.${index}`) ?? '')
      index += 1
    }

    if (chunks.length === 0) return null
    return decodeURIComponent(chunks.join(''))
  } catch {
    return null
  }
}

export function removeCookieValue(key: string): void {
  try {
    if (!hasDocument()) return
    const cookies = parseAllCookies()
    if (cookies.has(key)) {
      writeRawCookie(key, '', 0)
    }
    const chunkPrefix = `${key}.`
    for (const name of cookies.keys()) {
      if (name.startsWith(chunkPrefix) && /^\d+$/.test(name.slice(chunkPrefix.length))) {
        writeRawCookie(name, '', 0)
      }
    }
  } catch {
    // Ignore cookie errors in restricted contexts
  }
}

export function setCookieValue(key: string, value: string, maxAgeSeconds = COOKIE_MAX_AGE_SECONDS): void {
  try {
    if (!hasDocument()) return
    const encoded = encodeURIComponent(value)
    removeCookieValue(key)

    if (encoded.length <= COOKIE_CHUNK_SIZE) {
      writeRawCookie(key, encoded, maxAgeSeconds)
      return
    }

    let chunkIndex = 0
    let offset = 0
    while (offset < encoded.length) {
      let end = Math.min(encoded.length, offset + COOKIE_CHUNK_SIZE)
      // Avoid splitting mid-%XX percent-encoding sequence
      if (end < encoded.length) {
        if (encoded[end - 1] === '%') end -= 1
        else if (end >= 2 && encoded[end - 2] === '%') end -= 2
      }
      const part = encoded.slice(offset, end)
      writeRawCookie(`${key}.${chunkIndex}`, part, maxAgeSeconds)
      chunkIndex += 1
      offset = end
    }
  } catch {
    // Ignore cookie errors in restricted contexts
  }
}

function safeLocalGet(key: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeLocalSet(key: string, value: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return
    window.localStorage.setItem(key, value)
  } catch {
    // Ignore quota or storage restriction errors
  }
}

function safeLocalRemove(key: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return
    window.localStorage.removeItem(key)
  } catch {
    // Ignore storage restriction errors
  }
}

/**
 * Dual persistence storage (localStorage + chunked 365-day SameSite=Lax cookies).
 * Automatically restores sessions from cookies if localStorage is cleared, and
 * mirrors pre-existing localStorage sessions into cookies on read.
 */
export const persistentAuthStorage: AuthStorageAdapter = {
  isServer: false,
  getItem(key: string): string | null {
    const fromLocal = safeLocalGet(key)
    if (fromLocal !== null) {
      // Auto-backfill pre-existing localStorage sessions into browser cookies
      if (hasDocument() && getCookieValue(key) === null) {
        setCookieValue(key, fromLocal)
      }
      return fromLocal
    }

    const fromCookie = getCookieValue(key)
    if (fromCookie !== null) {
      safeLocalSet(key, fromCookie)
      return fromCookie
    }

    return null
  },
  setItem(key: string, value: string): void {
    safeLocalSet(key, value)
    setCookieValue(key, value)
  },
  removeItem(key: string): void {
    safeLocalRemove(key)
    removeCookieValue(key)
  },
}
