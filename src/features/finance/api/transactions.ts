import { format } from 'date-fns'
import { getApiContext } from '@/lib/supabase'
import { getFriendlyErrorMessage } from '@/lib/errors'
import { getJakartaDateStr } from '@/lib/format'
import type { Transaction, TransactionInsert } from '@/types/database'
import {
  getMockTransactions,
  addMockTransaction,
  updateMockTransaction,
  deleteMockTransaction,
  undoDeleteMockTransaction,
} from '@/lib/mock-storage'

export interface TransactionFilters {
  start?: Date
  end?: Date
  type?: string
  walletId?: string
  categoryId?: string
  limit?: number
}

export async function getTransactions(filters: TransactionFilters = {}): Promise<Transaction[]> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return getMockTransactions(filters)
  }
  if (ctx.mode === 'unauthenticated') {
    return []
  }

  let query = ctx.client
    .from('transactions')
    .select('*, category:categories(*), wallet:wallets!wallet_id(*), to_wallet:wallets!to_wallet_id(*)')
    .eq('user_id', ctx.user.id)
    .is('deleted_at', null)
    .order('occurred_on', { ascending: false })
    .order('created_at', { ascending: false })

  if (filters.start) {
    query = query.gte('occurred_on', format(filters.start, 'yyyy-MM-dd'))
  }
  if (filters.end) {
    query = query.lte('occurred_on', format(filters.end, 'yyyy-MM-dd'))
  }
  if (filters.type) {
    query = query.eq('type', filters.type)
  }
  if (filters.walletId) {
    query = query.or(`wallet_id.eq.${filters.walletId},to_wallet_id.eq.${filters.walletId}`)
  }
  if (filters.categoryId) {
    query = query.eq('category_id', filters.categoryId)
  }
  if (filters.limit) {
    query = query.limit(filters.limit)
  }

  const { data, error } = await query
  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memuat riwayat transaksi.'))
  }

  return (data as Transaction[]) ?? []
}

export async function createTransaction(
  input: Omit<TransactionInsert, 'user_id'>,
): Promise<Transaction> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return addMockTransaction(input as Omit<Transaction, 'id' | 'created_at' | 'updated_at' | 'user_id' | 'deleted_at'>)
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk mencatat transaksi.')
  }

  const { data, error } = await ctx.client
    .from('transactions')
    .insert({ ...input, user_id: ctx.user.id })
    .select('*, category:categories(*), wallet:wallets!wallet_id(*), to_wallet:wallets!to_wallet_id(*)')
    .single()

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal menyimpan transaksi.'))
  }

  return data as Transaction
}

export async function updateTransaction(
  id: string,
  input: Partial<Omit<TransactionInsert, 'user_id'>>,
): Promise<Transaction> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return updateMockTransaction(id, input as Partial<Transaction>)
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk mengubah transaksi.')
  }

  const { data, error } = await ctx.client
    .from('transactions')
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', ctx.user.id)
    .select('*, category:categories(*), wallet:wallets!wallet_id(*), to_wallet:wallets!to_wallet_id(*)')
    .single()

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memperbarui transaksi.'))
  }

  return data as Transaction
}

export async function softDeleteTransaction(id: string): Promise<void> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    deleteMockTransaction(id)
    return
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk menghapus transaksi.')
  }

  const { error } = await ctx.client
    .from('transactions')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', ctx.user.id)

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal menghapus transaksi.'))
  }
}

export async function undoDeleteTransaction(id: string): Promise<void> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    undoDeleteMockTransaction(id)
    return
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk memulihkan transaksi.')
  }

  const { error } = await ctx.client
    .from('transactions')
    .update({ deleted_at: null })
    .eq('id', id)
    .eq('user_id', ctx.user.id)

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memulihkan transaksi.'))
  }
}

export async function getTodayTransactions(): Promise<Transaction[]> {
  const ctx = await getApiContext()
  const today = getJakartaDateStr(new Date())

  if (ctx.mode === 'demo') {
    return getMockTransactions().filter((tx) => tx.occurred_on === today)
  }
  if (ctx.mode === 'unauthenticated') {
    return []
  }

  const { data, error } = await ctx.client
    .from('transactions')
    .select('*, category:categories(*), wallet:wallets!wallet_id(*), to_wallet:wallets!to_wallet_id(*)')
    .eq('user_id', ctx.user.id)
    .eq('occurred_on', today)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memuat transaksi hari ini.'))
  }

  return (data as Transaction[]) ?? []
}
