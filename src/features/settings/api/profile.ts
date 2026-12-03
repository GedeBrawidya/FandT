import { getApiContext } from '@/lib/supabase'
import { getFriendlyErrorMessage } from '@/lib/errors'
import type { Profile } from '@/types/database'

const DEMO_PROFILE_KEY = 'fandt_demo_profile'

export interface ProfileSettingsInput {
  display_name: string
  period_start_day: number
}

export async function getUserProfile(): Promise<Profile | null> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    try {
      const saved = localStorage.getItem(DEMO_PROFILE_KEY)
      if (saved) return JSON.parse(saved) as Profile
    } catch {
      // ignore
    }
    return {
      id: 'demo-profile',
      user_id: '00000000-0000-0000-0000-000000000001',
      display_name: 'Tamu',
      timezone: 'Asia/Jakarta',
      period_start_day: 1,
      theme: 'light',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
  }

  if (ctx.mode === 'unauthenticated') return null

  const { data, error } = await ctx.client
    .from('profiles')
    .select('*')
    .eq('user_id', ctx.user.id)
    .maybeSingle()

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memuat profil pengguna.'))
  }

  return (data as Profile | null) ?? null
}

export async function saveUserProfile(input: ProfileSettingsInput): Promise<Profile> {
  const safeDay = Math.min(28, Math.max(1, Math.floor(input.period_start_day) || 1))
  const safeName = input.display_name.trim() || 'Pengguna'

  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    const profile: Profile = {
      id: 'demo-profile',
      user_id: '00000000-0000-0000-0000-000000000001',
      display_name: safeName,
      timezone: 'Asia/Jakarta',
      period_start_day: safeDay,
      theme: localStorage.getItem('ruang_theme') || 'light',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    localStorage.setItem(DEMO_PROFILE_KEY, JSON.stringify(profile))
    return profile
  }

  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk memperbarui profil.')
  }

  const { data, error } = await ctx.client
    .from('profiles')
    .upsert(
      {
        user_id: ctx.user.id,
        display_name: safeName,
        period_start_day: safeDay,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    )
    .select()
    .single()

  if (error || !data) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal menyimpan perubahan profil.'))
  }

  // Sync display name into Supabase Auth user metadata as well
  await ctx.client.auth
    .updateUser({ data: { full_name: safeName } })
    .catch(() => {})

  return data as Profile
}
