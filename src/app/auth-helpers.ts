import type { Session } from '@supabase/supabase-js'
import { getFriendlyErrorMessage } from '@/lib/errors'

export interface OAuthCallbackSnapshot {
  hasCallback: boolean
  accessToken: string | null
  refreshToken: string | null
  code: string | null
  urlError: string | null
}

/**
 * Captures OAuth tokens, authorization codes, and errors from search/hash params
 * before async URL cleanup clears them.
 */
export function captureOAuthCallback(search: string, hash: string): OAuthCallbackSnapshot {
  const searchParams = new URLSearchParams(search.startsWith('?') ? search : `?${search}`)
  const hashParams = new URLSearchParams(hash.replace(/^#/, ''))

  const accessToken = hashParams.get('access_token') || searchParams.get('access_token')
  const refreshToken = hashParams.get('refresh_token') || searchParams.get('refresh_token')
  const code = searchParams.get('code') || hashParams.get('code')

  const rawError =
    searchParams.get('error_description') ||
    hashParams.get('error_description') ||
    searchParams.get('error') ||
    hashParams.get('error')

  let urlError: string | null = null
  if (rawError) {
    try {
      const decoded = decodeURIComponent(rawError.replace(/\+/g, ' '))
      urlError = getFriendlyErrorMessage(decoded, 'Gagal masuk dengan Google. Silakan coba kembali.')
    } catch {
      urlError = getFriendlyErrorMessage(rawError, 'Gagal masuk dengan Google. Silakan coba kembali.')
    }
  }

  return {
    hasCallback: Boolean(accessToken || refreshToken || code),
    accessToken,
    refreshToken,
    code,
    urlError,
  }
}

export function isReusableSession(candidate: unknown): candidate is Session {
  if (!candidate || typeof candidate !== 'object') return false
  const s = candidate as Partial<Session>
  if (!s.user?.id || !s.access_token) return false
  // Keep session alive whenever a refresh_token exists so reopening after >1h never forces re-login
  const notExpired = !s.expires_at || s.expires_at * 1000 > Date.now()
  return Boolean(notExpired || s.refresh_token)
}

export function isRetryableAuthError(error: unknown, isOnline = true): boolean {
  if (!isOnline) return true
  if (!error || typeof error !== 'object') return false
  const err = error as { name?: string; status?: number; message?: string }
  if (err.name === 'AuthRetryableFetchError' || err.status === 0) return true
  const msg = (err.message ?? '').toLowerCase()
  return msg.includes('failed to fetch') || msg.includes('network') || msg.includes('timeout')
}
