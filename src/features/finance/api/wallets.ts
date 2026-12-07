import { getApiContext } from '@/lib/supabase'
import { getFriendlyErrorMessage } from '@/lib/errors'
import { getJakartaDateStr } from '@/lib/format'
import type { Wallet, WalletBalance, WalletInsert } from '@/types/database'
import { deleteMockWallet, getMockWallets, getMockWalletBalances, saveMockWallet } from '@/lib/mock-storage'
import {
  isSavingsWallet,
  SAVINGS_WALLET_NAME,
  AUTO_ROLLOVER_NOTE_PREFIX,
} from '@/features/finance/utils/savings-wallet'

const rolloverStorageKey = (userId: string) => `fandt_last_rollover_${userId}`
const inFlightGetWallets = new Map<string, Promise<Wallet[]>>()

async function archiveEmptyDuplicateSavingsWallets(
  ctx: Extract<Awaited<ReturnType<typeof getApiContext>>, { mode: 'supabase' }>,
  duplicates: Wallet[],
): Promise<Set<string>> {
  const archivedIds = new Set<string>()
  const zeroInitIds = duplicates
    .filter((w) => (Number(w.initial_balance) || 0) === 0)
    .map((w) => w.id)

  if (zeroInitIds.length === 0) return archivedIds

  const idList = zeroInitIds.join(',')
  const { data: referencedTxs } = await ctx.client
    .from('transactions')
    .select('wallet_id, to_wallet_id')
    .eq('user_id', ctx.user.id)
    .is('deleted_at', null)
    .or(`wallet_id.in.(${idList}),to_wallet_id.in.(${idList})`)

  const usedIds = new Set<string>()
  for (const tx of referencedTxs ?? []) {
    if (tx.wallet_id) usedIds.add(tx.wallet_id)
    if (tx.to_wallet_id) usedIds.add(tx.to_wallet_id)
  }

  const emptyDuplicateIds = zeroInitIds.filter((id) => !usedIds.has(id))
  if (emptyDuplicateIds.length === 0) return archivedIds

  const { error } = await ctx.client
    .from('wallets')
    .update({ is_archived: true, updated_at: new Date().toISOString() })
    .in('id', emptyDuplicateIds)
    .eq('user_id', ctx.user.id)

  if (!error) {
    for (const id of emptyDuplicateIds) archivedIds.add(id)
  }
  return archivedIds
}

async function ensureSupabaseSavingsAndRollover(
  ctx: Extract<Awaited<ReturnType<typeof getApiContext>>, { mode: 'supabase' }>,
  wallets: Wallet[],
): Promise<Wallet[]> {
  let list = wallets
  const savingsWallets = list.filter((w) => isSavingsWallet(w))
  let savingsWallet = savingsWallets[0]

  if (savingsWallets.length > 1) {
    const archivedIds = await archiveEmptyDuplicateSavingsWallets(ctx, savingsWallets.slice(1))
    if (archivedIds.size > 0) {
      list = list.filter((w) => !archivedIds.has(w.id))
    }
  }

  if (!savingsWallet) {
    const { data: created, error } = await ctx.client
      .from('wallets')
      .insert({
        user_id: ctx.user.id,
        name: SAVINGS_WALLET_NAME,
        type: 'bank',
        initial_balance: 0,
        is_archived: false,
      })
      .select()
      .single()

    if (!error && created) {
      savingsWallet = created as Wallet
      list = [...list, savingsWallet]
    }
  }

  if (!savingsWallet || typeof window === 'undefined') {
    return list
  }

  const todayStr = getJakartaDateStr(new Date())
  const currentMonth = todayStr.slice(0, 7)
  const monthStartStr = `${currentMonth}-01`
  const key = rolloverStorageKey(ctx.user.id)
  const lastRollover = localStorage.getItem(key)

  if (lastRollover === currentMonth) {
    return list
  }

  const { data: existingRollover } = await ctx.client
    .from('transactions')
    .select('id')
    .eq('user_id', ctx.user.id)
    .eq('occurred_on', monthStartStr)
    .eq('type', 'transfer')
    .eq('to_wallet_id', savingsWallet.id)
    .ilike('note', `${AUTO_ROLLOVER_NOTE_PREFIX}%`)
    .is('deleted_at', null)
    .limit(1)

  if (existingRollover && existingRollover.length > 0) {
    localStorage.setItem(key, currentMonth)
    return list
  }

  let hasPrevActivity = Boolean(lastRollover && lastRollover < currentMonth)
  if (!hasPrevActivity) {
    const { data: prevTx } = await ctx.client
      .from('transactions')
      .select('id')
      .eq('user_id', ctx.user.id)
      .lt('occurred_on', monthStartStr)
      .is('deleted_at', null)
      .limit(1)
    hasPrevActivity = Boolean(prevTx && prevTx.length > 0)
  }

  if (hasPrevActivity) {
    const { data: balancesData } = await ctx.client.rpc('get_wallet_balances', {
      p_user_id: ctx.user.id,
    })
    const balances = (balancesData as WalletBalance[] | null) ?? []
    let totalSwept = 0
    for (const b of balances) {
      const wId = b.wallet_id || b.id
      if (!wId || wId === savingsWallet.id || isSavingsWallet(b)) continue
      const bal = Number(b.balance) || 0
      if (bal > 0) {
        totalSwept += bal
        await ctx.client.from('transactions').insert({
          user_id: ctx.user.id,
          type: 'transfer',
          amount: bal,
          wallet_id: wId,
          to_wallet_id: savingsWallet.id,
          category_id: null,
          bill_id: null,
          occurred_on: monthStartStr,
          note: `${AUTO_ROLLOVER_NOTE_PREFIX} Sisa ${b.name} bulan lalu`,
        })
      }
    }
    if (totalSwept > 0) {
      const { data: activeWish } = await ctx.client
        .from('wishlist_items')
        .select('id, target_price')
        .eq('user_id', ctx.user.id)
        .neq('status', 'tercapai')
        .order('priority', { ascending: true })
        .limit(1)
        .maybeSingle()

      if (activeWish) {
        await ctx.client.from('wishlist_contributions').insert({
          item_id: activeWish.id,
          amount: totalSwept,
          contributed_on: monthStartStr,
        })
      }
    }
  }

  localStorage.setItem(key, currentMonth)
  return list
}

export async function getWallets(): Promise<Wallet[]> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return getMockWallets()
  }
  if (ctx.mode === 'unauthenticated') {
    return []
  }

  const existing = inFlightGetWallets.get(ctx.user.id)
  if (existing) {
    return existing
  }

  const promise = (async () => {
    const { data, error } = await ctx.client
      .from('wallets')
      .select('*')
      .eq('user_id', ctx.user.id)
      .eq('is_archived', false)
      .order('created_at', { ascending: true })

    if (error) {
      throw new Error(getFriendlyErrorMessage(error, 'Gagal memuat daftar dompet.'))
    }

    return ensureSupabaseSavingsAndRollover(ctx, (data as Wallet[]) ?? [])
  })().finally(() => {
    inFlightGetWallets.delete(ctx.user.id)
  })

  inFlightGetWallets.set(ctx.user.id, promise)
  return promise
}

export async function getWalletBalances(): Promise<WalletBalance[]> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return getMockWalletBalances()
  }
  if (ctx.mode === 'unauthenticated') {
    return []
  }

  // Ensure system Tabungan wallet & monthly rollover are applied before reading balances
  await getWallets()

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

export async function deleteWallet(id: string): Promise<void> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    deleteMockWallet(id)
    return
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk menghapus dompet.')
  }

  const { data: targetWallet } = await ctx.client
    .from('wallets')
    .select('id, name')
    .eq('id', id)
    .eq('user_id', ctx.user.id)
    .maybeSingle()

  if (isSavingsWallet(targetWallet)) {
    throw new Error('Dompet Tabungan adalah dompet sistem dan tidak dapat dihapus.')
  }

  const now = new Date().toISOString()

  // Unlink foreign keys explicitly so deleting works even before DB migration 0005 is applied
  const { error: txWalletErr } = await ctx.client
    .from('transactions')
    .update({ wallet_id: null, updated_at: now })
    .eq('wallet_id', id)
    .eq('user_id', ctx.user.id)

  if (txWalletErr) {
    throw new Error(getFriendlyErrorMessage(txWalletErr, 'Gagal melepaskan transaksi dompet.'))
  }

  const { error: txToWalletErr } = await ctx.client
    .from('transactions')
    .update({ to_wallet_id: null, updated_at: now })
    .eq('to_wallet_id', id)
    .eq('user_id', ctx.user.id)

  if (txToWalletErr) {
    throw new Error(getFriendlyErrorMessage(txToWalletErr, 'Gagal melepaskan riwayat transfer dompet.'))
  }

  const { error: recurringErr } = await ctx.client
    .from('recurring_incomes')
    .update({ wallet_id: null })
    .eq('wallet_id', id)
    .eq('user_id', ctx.user.id)

  if (recurringErr) {
    throw new Error(getFriendlyErrorMessage(recurringErr, 'Gagal melepaskan pemasukan rutin dompet.'))
  }

  const { error } = await ctx.client
    .from('wallets')
    .delete()
    .eq('id', id)
    .eq('user_id', ctx.user.id)

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal menghapus dompet.'))
  }
}
