import { getApiContext } from '@/lib/supabase'
import { getFriendlyErrorMessage } from '@/lib/errors'
import type { Event } from '@/types/database'
import { getMockEvents, saveMockEvent, deleteMockEvent } from '@/lib/mock-storage'

export async function getEvents(): Promise<Event[]> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return getMockEvents()
  }
  if (ctx.mode === 'unauthenticated') {
    return []
  }

  const { data, error } = await ctx.client
    .from('events')
    .select('*')
    .eq('user_id', ctx.user.id)
    .order('starts_at', { ascending: true })

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memuat jadwal acara.'))
  }

  return (data as Event[]) ?? []
}

export async function createEvent(
  data: Omit<Event, 'id' | 'created_at' | 'updated_at' | 'user_id'>,
): Promise<Event> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return saveMockEvent(data)
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk menambahkan acara.')
  }

  const { data: created, error } = await ctx.client
    .from('events')
    .insert({ ...data, user_id: ctx.user.id })
    .select()
    .single()

  if (error || !created) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal menyimpan acara baru.'))
  }

  return created as Event
}

export async function deleteEvent(id: string): Promise<void> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    deleteMockEvent(id)
    return
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk menghapus acara.')
  }

  const { error } = await ctx.client
    .from('events')
    .delete()
    .eq('id', id)
    .eq('user_id', ctx.user.id)

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal menghapus acara.'))
  }
}
