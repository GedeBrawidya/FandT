import { describe, expect, it } from 'vitest'
import {
  captureOAuthCallback,
  isRetryableAuthError,
  isReusableSession,
} from './auth-helpers'

describe('auth-helpers', () => {
  it('captures implicit access_token and refresh_token from hash', () => {
    const snap = captureOAuthCallback('', '#access_token=abc&refresh_token=def&token_type=bearer')
    expect(snap.hasCallback).toBe(true)
    expect(snap.accessToken).toBe('abc')
    expect(snap.refreshToken).toBe('def')
    expect(snap.code).toBeNull()
    expect(snap.urlError).toBeNull()
  })

  it('captures PKCE code from query search', () => {
    const snap = captureOAuthCallback('?code=pkce-xyz', '')
    expect(snap.hasCallback).toBe(true)
    expect(snap.code).toBe('pkce-xyz')
    expect(snap.urlError).toBeNull()
  })

  it('captures friendly error from OAuth redirect query or hash', () => {
    const snap = captureOAuthCallback('?error=access_denied&error_description=User+denied+access', '')
    expect(snap.hasCallback).toBe(false)
    expect(snap.urlError).toBeTruthy()
  })

  it('keeps expired access_token session alive when refresh_token exists', () => {
    const pastSeconds = Math.floor(Date.now() / 1000) - 7200
    expect(
      isReusableSession({
        access_token: 'expired-at',
        refresh_token: 'valid-rt',
        expires_at: pastSeconds,
        user: { id: 'user-1' },
      }),
    ).toBe(true)

    expect(
      isReusableSession({
        access_token: 'expired-at',
        refresh_token: '',
        expires_at: pastSeconds,
        user: { id: 'user-1' },
      }),
    ).toBe(false)
  })

  it('treats offline and retryable fetch errors as non-fatal', () => {
    expect(isRetryableAuthError(null, false)).toBe(true)
    expect(isRetryableAuthError({ name: 'AuthRetryableFetchError' }, true)).toBe(true)
    expect(isRetryableAuthError({ status: 400, message: 'Invalid Refresh Token' }, true)).toBe(false)
  })
})
