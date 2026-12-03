import { getApiContext } from '@/lib/supabase'
import { getFriendlyErrorMessage } from '@/lib/errors'
import { getJakartaDateStr } from '@/lib/format'
import type { WishlistItem, WishlistContribution } from '@/types/database'
import {
  addMockWishlistContribution,
  deleteMockWishlistItem,
  getMockWishlist,
  saveMockWishlistItem,
} from '@/lib/mock-storage'

export async function getWishlistItems(): Promise<
  (WishlistItem & { contributions: WishlistContribution[] })[]
> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return getMockWishlist()
  }
  if (ctx.mode === 'unauthenticated') {
    return []
  }

  const { data, error } = await ctx.client
    .from('wishlist_items')
    .select('*, contributions:wishlist_contributions(*)')
    .eq('user_id', ctx.user.id)
    .order('priority', { ascending: false })

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memuat daftar wishlist.'))
  }

  return ((data as (WishlistItem & { contributions?: WishlistContribution[] })[]) ?? []).map((item) => ({
    ...item,
    contributions: item.contributions ?? [],
  }))
}

export async function createWishlistItem(
  data: Omit<WishlistItem, 'id' | 'created_at' | 'updated_at' | 'user_id' | 'achieved_at' | 'contributions'>,
): Promise<WishlistItem> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return saveMockWishlistItem(data)
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk menambahkan target wishlist.')
  }

  const { data: created, error } = await ctx.client
    .from('wishlist_items')
    .insert({ ...data, user_id: ctx.user.id })
    .select()
    .single()

  if (error || !created) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal menambahkan target wishlist.'))
  }

  return created as WishlistItem
}

export async function updateWishlistItem(
  id: string,
  data: Partial<WishlistItem>,
): Promise<WishlistItem> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    const current = getMockWishlist().find((item) => item.id === id)
    if (!current) throw new Error('Target wishlist tidak ditemukan')
    return saveMockWishlistItem({ ...current, ...data })
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk mengubah target wishlist.')
  }

  const { contributions: _contrib, ...payload } = data
  const { data: updated, error } = await ctx.client
    .from('wishlist_items')
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', ctx.user.id)
    .select()
    .single()

  if (error || !updated) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memperbarui target wishlist.'))
  }

  return updated as WishlistItem
}

export async function deleteWishlistItem(id: string): Promise<void> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    deleteMockWishlistItem(id)
    return
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk menghapus target wishlist.')
  }

  const { error } = await ctx.client
    .from('wishlist_items')
    .delete()
    .eq('id', id)
    .eq('user_id', ctx.user.id)

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal menghapus target wishlist.'))
  }
}

export async function addWishlistContribution({
  itemId,
  amount,
  date = getJakartaDateStr(new Date()),
}: {
  itemId: string
  amount: number
  date?: string
}): Promise<WishlistContribution> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return addMockWishlistContribution(itemId, amount)
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk mencatat setoran tabungan.')
  }

  const { data, error } = await ctx.client
    .from('wishlist_contributions')
    .insert({
      item_id: itemId,
      amount,
      contributed_on: date,
    })
    .select()
    .single()

  if (error || !data) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal mencatat setoran tabungan.'))
  }

  // Check if wishlist item reached 100% target and automatically mark achieved
  const { data: itemWithContribs } = await ctx.client
    .from('wishlist_items')
    .select('id, target_price, status, contributions:wishlist_contributions(amount)')
    .eq('id', itemId)
    .eq('user_id', ctx.user.id)
    .maybeSingle()

  if (itemWithContribs) {
    const contribs = (itemWithContribs.contributions as { amount: number }[] | null) ?? []
    const totalSaved = contribs.reduce((sum, c) => sum + (c.amount || 0), 0)
    if (totalSaved >= (itemWithContribs.target_price || 0) && itemWithContribs.status !== 'tercapai') {
      await ctx.client
        .from('wishlist_items')
        .update({
          status: 'tercapai',
          achieved_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', itemId)
        .eq('user_id', ctx.user.id)
    } else if (itemWithContribs.status === 'impian') {
      await ctx.client
        .from('wishlist_items')
        .update({ status: 'menabung', updated_at: new Date().toISOString() })
        .eq('id', itemId)
        .eq('user_id', ctx.user.id)
    }
  }

  return data as WishlistContribution
}
