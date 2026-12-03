import { createContext, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { DEMO_STORAGE_KEY, supabase } from '@/lib/supabase'
import { queryClient } from '@/lib/query-client'

const AUTH_SESSION_KEY = 'fandt_auth_session'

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

function hasPendingOAuthCallback(): boolean {
  if (typeof window === 'undefined') return false
  const hash = window.location.hash
  const search = window.location.search
  return (
    hash.includes('access_token=') ||
    hash.includes('refresh_token=') ||
    search.includes('code=')
  )
}

type AuthContextValue = {
  session: Session | null
  loading: boolean
  isDemo: boolean
  signInWithGoogle: () => Promise<void>
  signInDemo: (name?: string) => void
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(() => {
    if (typeof window === 'undefined') return null

    // If an OAuth callback is in the URL, wait for Supabase client to hydrate first
    // so API calls never race ahead with an uninitialized client and load demo data.
    if (hasPendingOAuthCallback()) {
      return null
    }

    const savedAuth = localStorage.getItem(AUTH_SESSION_KEY)
    if (savedAuth) {
      try {
        const parsed = JSON.parse(savedAuth) as Session
        if (!parsed.expires_at || parsed.expires_at * 1000 > Date.now()) {
          return parsed
        }
        localStorage.removeItem(AUTH_SESSION_KEY)
      } catch {
        localStorage.removeItem(AUTH_SESSION_KEY)
      }
    }

    const savedDemo = localStorage.getItem(DEMO_STORAGE_KEY)
    if (savedDemo) {
      try {
        return JSON.parse(savedDemo) as Session
      } catch {
        localStorage.removeItem(DEMO_STORAGE_KEY)
      }
    }

    return null
  })

  const [loading, setLoading] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    if (hasPendingOAuthCallback()) return true
    return Boolean(supabase && !session)
  })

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

    const pendingOAuth = hasPendingOAuthCallback()

    // If user is explicitly in Demo Mode and not returning from Google OAuth, don't block
    if (session?.user?.app_metadata?.provider === 'demo' && !pendingOAuth) {
      setLoading(false)
      return
    }

    let cancelled = false

    const hydrateSession = async () => {
      try {
        if (typeof window !== 'undefined' && window.location.hash.includes('access_token=')) {
          const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
          const accessToken = hashParams.get('access_token')
          const refreshToken = hashParams.get('refresh_token')
          if (accessToken && refreshToken) {
            const { data, error } = await client.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            })
            if (!cancelled && !error && data.session) {
              localStorage.removeItem(DEMO_STORAGE_KEY)
              try {
                localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(data.session))
              } catch {
                // ignore storage quota errors
              }
              setSession(data.session)
            }
          }
          window.history.replaceState(
            null,
            '',
            window.location.pathname === '/login' ? '/' : window.location.pathname,
          )
        }

        const { data } = await client.auth.getSession()
        if (cancelled) return

        if (data?.session) {
          localStorage.removeItem(DEMO_STORAGE_KEY)
          try {
            localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(data.session))
          } catch {
            // ignore storage quota errors
          }
          setSession(data.session)
          if (typeof window !== 'undefined' && window.location.search.includes('code=')) {
            window.history.replaceState(
              null,
              '',
              window.location.pathname === '/login' ? '/' : window.location.pathname,
            )
          }
        } else if (!localStorage.getItem(DEMO_STORAGE_KEY)) {
          localStorage.removeItem(AUTH_SESSION_KEY)
          setSession(null)
        }
      } catch {
        // Keep current fallback state safely
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void hydrateSession()

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (cancelled) return
      if (nextSession) {
        localStorage.removeItem(DEMO_STORAGE_KEY)
        try {
          localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(nextSession))
        } catch {
          // ignore storage quota errors
        }
        setSession(nextSession)
      } else if (event === 'SIGNED_OUT') {
        localStorage.removeItem(AUTH_SESSION_KEY)
        localStorage.removeItem(DEMO_STORAGE_KEY)
        queryClient.clear()
        setSession(null)
      }
      setLoading(false)
    })

    // Generous safety timeout for slow mobile networks during OAuth exchange
    const timeout = setTimeout(() => {
      if (!cancelled) setLoading(false)
    }, 8000)

    return () => {
      cancelled = true
      listener.subscription.unsubscribe()
      clearTimeout(timeout)
    }
  }, [])

  const signInWithGoogle = async () => {
    if (!supabase) {
      throw new Error('Supabase client belum terkonfigurasi.')
    }
    // Clear any stale demo session before starting real Google OAuth
    localStorage.removeItem(DEMO_STORAGE_KEY)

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
    const mock = createMockSession(name)
    localStorage.removeItem(AUTH_SESSION_KEY)
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(mock))
    queryClient.clear()
    setSession(mock)
  }

  const signOut = async () => {
    localStorage.removeItem(AUTH_SESSION_KEY)
    localStorage.removeItem(DEMO_STORAGE_KEY)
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
