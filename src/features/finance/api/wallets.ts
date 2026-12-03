import { getApiContext } from '@/lib/supabase'
import { getFriendlyErrorMessage } from '@/lib/errors'
import type { Wallet, WalletBalance, WalletInsert } from '@/types/database'
import { archiveMockWallet, getMockWallets, getMockWalletBalances, saveMockWallet } from '@/lib/mock-storage'

export async function getWallets(): Promise<Wallet[]> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return getMockWallets()
  }
  if (ctx.mode === 'unauthenticated') {
    return []
  }

  const { data, error } = await ctx.client
    .from('wallets')
    .select('*')
    .eq('user_id', ctx.user.id)
    .eq('is_archived', false)
    .order('created_at', { ascending: true })

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memuat daftar dompet.'))
  }

  return (data as Wallet[]) ?? []
}

export async function getWalletBalances(): Promise<WalletBalance[]> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return getMockWalletBalances()
  }
  if (ctx.mode === 'unauthenticated') {
    return []
  }

  const { data, error } = await ctx.client.rpc('get_wallet_balances', {
    p_user_id: ctx.user.id,
  })

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memuat saldo dompet.'))
  }

  return (data as WalletBalance[]) ?? []
}

export async function createWallet(input: Omit<WalletInsert, 'user_id'>): Promise<Wallet> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return saveMockWallet(input as Wallet)
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk menambahkan dompet.')
  }

  const { data, error } = await ctx.client
    .from('wallets')
    .insert({ ...input, user_id: ctx.user.id })
    .select()
    .single()

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal menambahkan dompet baru.'))
  }

  return data as Wallet
}

export async function updateWallet(
  id: string,
  input: Partial<Omit<WalletInsert, 'user_id'>>,
): Promise<Wallet> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    const current = getMockWallets().find((wallet) => wallet.id === id)
    if (!current) throw new Error('Dompet tidak ditemukan')
    return saveMockWallet({ ...current, ...input })
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk mengubah dompet.')
  }

  const { data, error } = await ctx.client
    .from('wallets')
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', ctx.user.id)
    .select()
    .single()

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memperbarui dompet.'))
  }

  return data as Wallet
}

export async function archiveWallet(id: string): Promise<void> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    archiveMockWallet(id)
    return
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk mengarsipkan dompet.')
  }

  const { error } = await ctx.client
    .from('wallets')
    .update({ is_archived: true, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', ctx.user.id)

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal mengarsipkan dompet.'))
  }
}
