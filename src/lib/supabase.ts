import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js'
import { persistentAuthStorage } from '@/lib/persistent-storage'

export const DEMO_STORAGE_KEY = 'ruang_demo_session'

function normalizeSupabaseUrl(raw?: string): string | undefined {
  const trimmed = raw?.trim()
  if (!trimmed) return undefined
  try {
    // Strip accidental paths like /rest/v1/ if copied from Data API URL
    return new URL(trimmed).origin
  } catch {
    return trimmed
  }
}

const url = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL)
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

export const hasSupabaseConfig = Boolean(url && anonKey)

function deriveSupabaseStorageKey(supabaseUrl?: string): string | null {
  if (!supabaseUrl) return null
  try {
    const parsed = new URL(supabaseUrl)
    return `sb-${parsed.hostname.split('.')[0]}-auth-token`
  } catch {
    return null
  }
}

export const SUPABASE_AUTH_STORAGE_KEY = deriveSupabaseStorageKey(url)

export const supabase: SupabaseClient | null = hasSupabaseConfig
  ? createClient(url!, anonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: persistentAuthStorage,
      },
    })
  : null

export type ApiContext =
  | { mode: 'supabase'; client: SupabaseClient; user: User }
  | { mode: 'demo' }
  | { mode: 'unauthenticated' }

/**
 * Resolves whether API calls should target Supabase for the active authenticated user,
 * local mock storage for explicit Demo Mode, or reject when unauthenticated.
 */
export async function getApiContext(): Promise<ApiContext> {
  if (supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession()

    if (session?.user && session.user.app_metadata?.provider !== 'demo') {
      return { mode: 'supabase', client: supabase, user: session.user }
    }

    // Fallback check when session exists in memory/refresh queue
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (user && user.app_metadata?.provider !== 'demo') {
      return { mode: 'supabase', client: supabase, user }
    }
  }

  if (typeof window !== 'undefined' && persistentAuthStorage.getItem(DEMO_STORAGE_KEY)) {
    return { mode: 'demo' }
  }

  if (!supabase) {
    return { mode: 'demo' }
  }

  return { mode: 'unauthenticated' }
}
