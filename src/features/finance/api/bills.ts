import { format } from 'date-fns'
import { getApiContext } from '@/lib/supabase'
import { getFriendlyErrorMessage } from '@/lib/errors'
import { getJakartaDateStr } from '@/lib/format'
import type { Bill, BillPayment, InsertBill, Transaction } from '@/types/database'
import {
  getMockBills,
  saveMockBill,
  deleteMockBill,
  getMockBillPayments,
  payMockBill,
} from '@/lib/mock-storage'
import { getCurrentPeriod } from '@/features/finance/api/budget-periods'

export async function getBills(): Promise<Bill[]> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return getMockBills()
  }
  if (ctx.mode === 'unauthenticated') {
    return []
  }

  const { data, error } = await ctx.client
    .from('bills')
    .select('*, category:categories(*)')
    .eq('user_id', ctx.user.id)
    .order('due_day', { ascending: true, nullsFirst: false })

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memuat daftar tagihan.'))
  }

  return (data as Bill[]) ?? []
}

export async function createBill(data: Omit<InsertBill, 'user_id'>): Promise<Bill> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return saveMockBill(data as Bill)
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk menambahkan tagihan.')
  }

  const { data: created, error } = await ctx.client
    .from('bills')
    .insert({ ...data, user_id: ctx.user.id })
    .select('*, category:categories(*)')
    .single()

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal menambahkan tagihan baru.'))
  }

  return created as Bill
}

export async function updateBill(id: string, data: Partial<Bill>): Promise<Bill> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return saveMockBill({ id, ...data } as Bill)
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk mengubah tagihan.')
  }

  const { data: updated, error } = await ctx.client
    .from('bills')
    .update({ ...data, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', ctx.user.id)
    .select('*, category:categories(*)')
    .single()

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memperbarui tagihan.'))
  }

  return updated as Bill
}

export async function deleteBill(id: string): Promise<void> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    deleteMockBill(id)
    return
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk menghapus tagihan.')
  }

  const { error } = await ctx.client
    .from('bills')
    .delete()
    .eq('id', id)
    .eq('user_id', ctx.user.id)

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal menghapus tagihan.'))
  }
}

export async function getBillPaymentsForPeriod(periodStart: string): Promise<BillPayment[]> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return getMockBillPayments(periodStart)
  }
  if (ctx.mode === 'unauthenticated') {
    return []
  }

  const { data, error } = await ctx.client
    .from('bill_payments')
    .select('*, bill:bills!inner(user_id)')
    .eq('period_start', periodStart)
    .eq('bill.user_id', ctx.user.id)

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memuat status pembayaran tagihan.'))
  }

  return (data as BillPayment[]) ?? []
}

export async function payBill({
  billId,
  walletId,
  amount,
  periodStart,
}: {
  billId: string
  walletId: string
  amount: number
  periodStart?: string
}): Promise<{ transaction: Transaction; payment: BillPayment }> {
  const ctx = await getApiContext()
  const activePeriod = await getCurrentPeriod().catch(() => null)
  const resolvedPeriodStart =
    periodStart || activePeriod?.start_date || format(new Date(), 'yyyy-MM-01')

  if (ctx.mode === 'demo') {
    return payMockBill({
      billId,
      walletId,
      amount,
      periodStart: resolvedPeriodStart,
    })
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk membayar tagihan.')
  }

  const { data: billInfo } = await ctx.client
    .from('bills')
    .select('name, category_id')
    .eq('id', billId)
    .eq('user_id', ctx.user.id)
    .maybeSingle()

  // 1. Create expense transaction with bill_id & category_id
  const { data: tx, error: txError } = await ctx.client
    .from('transactions')
    .insert({
      user_id: ctx.user.id,
      type: 'expense',
      amount,
      wallet_id: walletId,
      category_id: billInfo?.category_id ?? null,
      bill_id: billId,
      occurred_on: getJakartaDateStr(new Date()),
      note: billInfo?.name ? `Pembayaran tagihan: ${billInfo.name}` : 'Pembayaran tagihan rutin',
    })
    .select()
    .single()

  if (txError || !tx) {
    throw new Error(getFriendlyErrorMessage(txError, 'Gagal mencatat transaksi pembayaran tagihan.'))
  }

  // 2. Record bill payment; roll back transaction if recording payment fails
  const { data: payment, error: payError } = await ctx.client
    .from('bill_payments')
    .insert({
      bill_id: billId,
      period_start: resolvedPeriodStart,
      transaction_id: tx.id,
    })
    .select()
    .single()

  if (payError || !payment) {
    await ctx.client.from('transactions').delete().eq('id', tx.id).eq('user_id', ctx.user.id)
    throw new Error(getFriendlyErrorMessage(payError, 'Gagal mencatat status lunas tagihan.'))
  }

  return { transaction: tx as Transaction, payment: payment as BillPayment }
}
