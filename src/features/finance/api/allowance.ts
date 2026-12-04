import { differenceInCalendarDays } from 'date-fns'
import { getApiContext } from '@/lib/supabase'
import { getFriendlyErrorMessage } from '@/lib/errors'
import { getJakartaDateStr } from '@/lib/format'
import type { BudgetPeriod, DailyAllowance } from '@/types/database'
import { getMockDailyAllowance } from '@/lib/mock-storage'
import { getWalletBalances } from '@/features/finance/api/wallets'
import { getBills, getBillPaymentsForPeriod } from '@/features/finance/api/bills'
import {
  calculateWalletAllowance,
  sumUnpaidActiveBills,
} from '@/features/finance/utils/allowance'
import { isSavingsWallet } from '@/features/finance/utils/savings-wallet'

function parseDateOnly(value: string): Date {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export async function getDailyAllowance(date: Date): Promise<DailyAllowance | null> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return getMockDailyAllowance(date)
  }
  if (ctx.mode === 'unauthenticated') {
    return null
  }

  const dateStr = getJakartaDateStr(date)

  const { data: periodRow, error: periodError } = await ctx.client
    .from('budget_periods')
    .select('*')
    .eq('user_id', ctx.user.id)
    .lte('start_date', dateStr)
    .gte('end_date', dateStr)
    .order('start_date', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (periodError) {
    throw new Error(getFriendlyErrorMessage(periodError, 'Gagal memuat periode budget aktif.'))
  }

  const activePeriod = periodRow as BudgetPeriod | null
  if (!activePeriod) {
    return null
  }

  const [walletBalances, bills, billPayments, todayTxRes] = await Promise.all([
    getWalletBalances(),
    getBills(),
    getBillPaymentsForPeriod(activePeriod.start_date),
    ctx.client
      .from('transactions')
      .select('amount')
      .eq('user_id', ctx.user.id)
      .eq('type', 'expense')
      .is('bill_id', null)
      .is('deleted_at', null)
      .eq('occurred_on', dateStr),
  ])

  if (todayTxRes.error) {
    throw new Error(getFriendlyErrorMessage(todayTxRes.error, 'Gagal memuat pengeluaran hari ini.'))
  }

  const totalSaldo = walletBalances
    .filter((w) => !isSavingsWallet(w))
    .reduce((sum, w) => sum + (Number(w.balance) || 0), 0)
  const paidBillIds = new Set(billPayments.map((p) => p.bill_id))
  const unpaidBillsTotal = sumUnpaidActiveBills(bills, paidBillIds)
  const terpakaiHariIni = (todayTxRes.data ?? []).reduce(
    (sum, tx) => sum + (Number(tx.amount) || 0),
    0,
  )

  const sisaHari = Math.max(
    1,
    differenceInCalendarDays(parseDateOnly(activePeriod.end_date), parseDateOnly(dateStr)) + 1,
  )

  return calculateWalletAllowance({
    totalSaldo,
    targetTabungan: activePeriod.savings_target ?? 0,
    tagihanBelumBayar: unpaidBillsTotal,
    sisaHari,
    terpakaiHariIni,
    dailyCap: activePeriod.daily_cap ?? 0,
  })
}
