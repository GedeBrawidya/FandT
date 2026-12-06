import { createContext, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { DEMO_STORAGE_KEY, SUPABASE_AUTH_STORAGE_KEY, supabase } from '@/lib/supabase'
import { persistentAuthStorage } from '@/lib/persistent-storage'
import { queryClient } from '@/lib/query-client'
import { getFriendlyErrorMessage } from '@/lib/errors'
import {
  captureOAuthCallback,
  isReusableSession,
  isRetryableAuthError,
} from '@/app/auth-helpers'

const AUTH_SESSION_KEY = 'fandt_auth_session'

function readStoredAuthSession(): Session | null {
  try {
    const rawCache = localStorage.getItem(AUTH_SESSION_KEY)
    if (rawCache) {
      const parsed = JSON.parse(rawCache) as unknown
      if (isReusableSession(parsed)) {
        return parsed
      }
      localStorage.removeItem(AUTH_SESSION_KEY)
    }
  } catch {
    localStorage.removeItem(AUTH_SESSION_KEY)
  }

  // Fallback directly to Supabase persistent Cookie + localStorage token store
  if (SUPABASE_AUTH_STORAGE_KEY) {
    try {
      const rawSupabase = persistentAuthStorage.getItem(SUPABASE_AUTH_STORAGE_KEY)
      if (rawSupabase) {
        const parsed = JSON.parse(rawSupabase) as unknown
        if (isReusableSession(parsed)) {
          localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(parsed))
          return parsed
        }
      }
    } catch {
      // Ignore malformed stored session
    }
  }

  return null
}

function createMockSession(name = 'Tamu'): Session {
  const user: User = {
    id: '00000000-0000-0000-0000-000000000001',
    app_metadata: { provider: 'demo' },
    user_metadata: {
      full_name: name,
    },
    aud: 'authenticated',
    created_at: new Date().toISOString(),
    email: 'tamu@fandt.local',
    role: 'authenticated',
    updated_at: new Date().toISOString(),
  }

  return {
    access_token: 'demo-access-token',
    token_type: 'bearer',
    expires_in: 86400 * 30,
    refresh_token: 'demo-refresh-token',
    user,
    expires_at: Math.floor(Date.now() / 1000) + 86400 * 30,
  }
}

function readWindowOAuthSnapshot() {
  if (typeof window === 'undefined') {
    return captureOAuthCallback('', '')
  }
  return captureOAuthCallback(window.location.search, window.location.hash)
}

function cleanOAuthUrl(forceRootFromLogin = true) {
  if (typeof window === 'undefined') return
  const target =
    forceRootFromLogin && window.location.pathname === '/login' ? '/' : window.location.pathname
  window.history.replaceState(null, '', target)
}

type AuthContextValue = {
  session: Session | null
  loading: boolean
  isDemo: boolean
  authError: string | null
  clearAuthError: () => void
  signInWithGoogle: () => Promise<void>
  signInDemo: (name?: string) => void
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: PropsWithChildren) {
  const initialOAuthRef = useRef(readWindowOAuthSnapshot())

  const [session, setSession] = useState<Session | null>(() => {
    if (typeof window === 'undefined') return null

    // If an OAuth callback is in the URL, wait for Supabase client to hydrate first
    // so API calls never race ahead with an uninitialized client and load demo data.
    if (initialOAuthRef.current.hasCallback) {
      return null
    }

    const restored = readStoredAuthSession()
    if (restored) {
      return restored
    }

    const savedDemo = persistentAuthStorage.getItem(DEMO_STORAGE_KEY)
    if (savedDemo) {
      try {
        return JSON.parse(savedDemo) as Session
      } catch {
        persistentAuthStorage.removeItem(DEMO_STORAGE_KEY)
      }
    }

    return null
  })

  const [loading, setLoading] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    if (initialOAuthRef.current.urlError) return false
    if (initialOAuthRef.current.hasCallback) return true
    return Boolean(supabase && !session)
  })

  const [authError, setAuthError] = useState<string | null>(() => initialOAuthRef.current.urlError)

  const previousUserIdRef = useRef<string | null>(session?.user?.id ?? null)

  // Clear React Query cache whenever active account or demo mode switches
  useEffect(() => {
    const nextUserId = session?.user?.id ?? null
    if (previousUserIdRef.current !== nextUserId) {
      queryClient.clear()
      previousUserIdRef.current = nextUserId
    }
  }, [session?.user?.id])

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }
    const client = supabase
    const oauthSnapshot = initialOAuthRef.current

    // If user is explicitly in Demo Mode and not returning from Google OAuth, don't block
    if (
      session?.user?.app_metadata?.provider === 'demo' &&
      !oauthSnapshot.hasCallback &&
      !oauthSnapshot.urlError
    ) {
      setLoading(false)
      return
    }

    let cancelled = false
    let hydrated = false
    let sessionObserved = false

    const saveActiveSession = (nextSession: Session) => {
      sessionObserved = true
      persistentAuthStorage.removeItem(DEMO_STORAGE_KEY)
      try {
        localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(nextSession))
      } catch {
        // ignore storage quota errors
      }
      // Ensure pre-existing localStorage sessions get mirrored into cookies immediately
      if (SUPABASE_AUTH_STORAGE_KEY) {
        persistentAuthStorage.getItem(SUPABASE_AUTH_STORAGE_KEY)
      }
      setAuthError(null)
      setSession(nextSession)
    }

    const clearStoredSession = () => {
      try {
        localStorage.removeItem(AUTH_SESSION_KEY)
      } catch {
        // ignore
      }
      if (SUPABASE_AUTH_STORAGE_KEY) {
        persistentAuthStorage.removeItem(SUPABASE_AUTH_STORAGE_KEY)
      }
      setSession(null)
    }

    const hydrateSession = async () => {
      try {
        if (oauthSnapshot.urlError) {
          setAuthError(oauthSnapshot.urlError)
          cleanOAuthUrl(false)
          return
        }

        // Let Supabase GoTrueClient finish initializePromise (handles both #access_token and ?code)
        const { data, error } = await client.auth.getSession()
        if (cancelled) return

        if (data?.session) {
          saveActiveSession(data.session)
          if (oauthSnapshot.hasCallback) {
            cleanOAuthUrl(true)
          }
          return
        }

        // Fallback if hash tokens existed but GoTrue initialize didn't persist them yet
        if (oauthSnapshot.accessToken && oauthSnapshot.refreshToken) {
          const { data: setRes, error: setErr } = await client.auth.setSession({
            access_token: oauthSnapshot.accessToken,
            refresh_token: oauthSnapshot.refreshToken,
          })
          if (cancelled) return
          if (setRes?.session) {
            saveActiveSession(setRes.session)
            cleanOAuthUrl(true)
            return
          }
          if (setErr) {
            const detail = setErr.message ? ` (${setErr.message})` : ''
            setAuthError(
              getFriendlyErrorMessage(
                setErr,
                `Gagal memverifikasi sesi masuk Google${detail}. Silakan coba masuk lagi.`,
              ),
            )
            cleanOAuthUrl(false)
            return
          }
        }

        if (oauthSnapshot.hasCallback) {
          const fallbackMsg = oauthSnapshot.accessToken && !oauthSnapshot.refreshToken
            ? 'Sesi Google tidak lengkap (refresh token tidak tersedia). Silakan masuk ulang.'
            : 'Verifikasi login Google tidak selesai atau kedaluwarsa. Silakan coba lagi.'
          setAuthError(error ? getFriendlyErrorMessage(error, fallbackMsg) : fallbackMsg)
          cleanOAuthUrl(false)
          return
        }

        if (!persistentAuthStorage.getItem(DEMO_STORAGE_KEY) && !sessionObserved) {
          const online = typeof navigator === 'undefined' ? true : navigator.onLine
          if (!isRetryableAuthError(error, online)) {
            clearStoredSession()
          }
        }
      } catch (err) {
        if (cancelled) return
        if (oauthSnapshot.hasCallback) {
          setAuthError(
            getFriendlyErrorMessage(err, 'Gagal memproses login Google. Silakan coba kembali.'),
          )
          cleanOAuthUrl(false)
        } else if (!persistentAuthStorage.getItem(DEMO_STORAGE_KEY) && !sessionObserved) {
          const online = typeof navigator === 'undefined' ? true : navigator.onLine
          if (!isRetryableAuthError(err, online)) {
            clearStoredSession()
          }
        }
      } finally {
        hydrated = true
        if (!cancelled) setLoading(false)
      }
    }

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (cancelled) return
      if (nextSession) {
        saveActiveSession(nextSession)
        if (oauthSnapshot.hasCallback) {
          cleanOAuthUrl(true)
        }
        setLoading(false)
      } else if (event === 'SIGNED_OUT') {
        sessionObserved = false
        persistentAuthStorage.removeItem(DEMO_STORAGE_KEY)
        queryClient.clear()
        clearStoredSession()
        setLoading(false)
      } else if (hydrated) {
        setLoading(false)
      }
    })

    void hydrateSession()

    // Refresh session seamlessly when mobile PWA comes back to foreground or regains network
    const handleResumeOrOnline = () => {
      if (cancelled) return
      if (persistentAuthStorage.getItem(DEMO_STORAGE_KEY)) return
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      void client.auth.startAutoRefresh()
      void client.auth.getSession()
    }

    window.addEventListener('online', handleResumeOrOnline)
    document.addEventListener('visibilitychange', handleResumeOrOnline)

    // Generous safety timeout for slow mobile networks during OAuth exchange
    const timeout = setTimeout(() => {
      if (!cancelled) setLoading(false)
    }, 10000)

    return () => {
      cancelled = true
      listener.subscription.unsubscribe()
      window.removeEventListener('online', handleResumeOrOnline)
      document.removeEventListener('visibilitychange', handleResumeOrOnline)
      clearTimeout(timeout)
    }
  }, [])

  const signInWithGoogle = async () => {
    if (!supabase) {
      throw new Error('Supabase client belum terkonfigurasi.')
    }
    setAuthError(null)
    // Clear any stale demo session before starting real Google OAuth
    persistentAuthStorage.removeItem(DEMO_STORAGE_KEY)

    const redirectTo =
      typeof window !== 'undefined' ? `${window.location.origin}/` : 'https://fand-t.vercel.app/'

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
      },
    })
    if (error) throw error
  }

  const signInDemo = (name = 'Tamu') => {
    setAuthError(null)
    const mock = createMockSession(name)
    try {
      localStorage.removeItem(AUTH_SESSION_KEY)
    } catch {
      // ignore
    }
    persistentAuthStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(mock))
    queryClient.clear()
    setSession(mock)
  }

  const signOut = async () => {
    setAuthError(null)
    const activeUserId = session?.user?.id
    try {
      localStorage.removeItem(AUTH_SESSION_KEY)
      if (activeUserId) {
        localStorage.removeItem(`fandt_last_rollover_${activeUserId}`)
        localStorage.removeItem(`fandt_local_notes_${activeUserId}`)
      }
    } catch {
      // ignore
    }
    persistentAuthStorage.removeItem(DEMO_STORAGE_KEY)
    if (SUPABASE_AUTH_STORAGE_KEY) {
      persistentAuthStorage.removeItem(SUPABASE_AUTH_STORAGE_KEY)
    }
    queryClient.clear()
    setSession(null)
    if (supabase) {
      await supabase.auth.signOut().catch(() => {})
    }
  }

  const isDemo = session?.user?.app_metadata?.provider === 'demo'

  return (
    <AuthContext.Provider
      value={{
        session,
        loading,
        isDemo,
        authError,
        clearAuthError: () => setAuthError(null),
        signInWithGoogle,
        signInDemo,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth harus digunakan di dalam AuthProvider')
  return context
}
