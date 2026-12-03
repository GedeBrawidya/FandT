import { getApiContext } from '@/lib/supabase'
import { getFriendlyErrorMessage } from '@/lib/errors'
import type { Category, CategoryInsert } from '@/types/database'
import { getMockCategories, saveMockCategory, archiveMockCategory } from '@/lib/mock-storage'

export async function getCategories(kind?: 'expense' | 'income' | 'task'): Promise<Category[]> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return getMockCategories(kind)
  }
  if (ctx.mode === 'unauthenticated') {
    return []
  }

  let query = ctx.client
    .from('categories')
    .select('*')
    .eq('user_id', ctx.user.id)
    .eq('is_archived', false)
    .order('sort_order', { ascending: true })

  if (kind) {
    query = query.eq('kind', kind)
  }

  const { data, error } = await query
  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memuat daftar kategori.'))
  }

  return (data as Category[]) ?? []
}

export async function createCategory(input: Omit<CategoryInsert, 'user_id'>): Promise<Category> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return saveMockCategory(input as Category)
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk membuat kategori.')
  }

  const { data, error } = await ctx.client
    .from('categories')
    .insert({ ...input, user_id: ctx.user.id })
    .select()
    .single()

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal menambahkan kategori baru.'))
  }

  return data as Category
}

export async function updateCategory(
  id: string,
  input: Partial<Omit<CategoryInsert, 'user_id'>>,
): Promise<Category> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return saveMockCategory({ id, ...input } as Category)
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk mengubah kategori.')
  }

  const { data, error } = await ctx.client
    .from('categories')
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', ctx.user.id)
    .select()
    .single()

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memperbarui kategori.'))
  }

  return data as Category
}

export async function archiveCategory(id: string): Promise<void> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    archiveMockCategory(id)
    return
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk mengarsipkan kategori.')
  }

  const { error } = await ctx.client
    .from('categories')
    .update({ is_archived: true, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', ctx.user.id)

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal mengarsipkan kategori.'))
  }
}
