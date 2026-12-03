import { format } from 'date-fns'
import { getApiContext } from '@/lib/supabase'
import { getFriendlyErrorMessage } from '@/lib/errors'
import { getJakartaDateStr } from '@/lib/format'
import type { BudgetPeriod } from '@/types/database'
import {
  getMockPeriod,
  updateMockSavingsTarget,
  updateMockDailyCap,
  updateMockPeriodStartDay,
} from '@/lib/mock-storage'

function computePeriodBounds(periodStartDay: number): { startDate: string; endDate: string } {
  const safeDay = Math.min(28, Math.max(1, Math.floor(periodStartDay) || 1))
  const [year, month, day] = getJakartaDateStr(new Date()).split('-').map(Number)

  let startYear = year
  let startMonth = month
  if (day < safeDay) {
    startMonth -= 1
    if (startMonth === 0) {
      startMonth = 12
      startYear -= 1
    }
  }

  const startDate = `${startYear}-${String(startMonth).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`

  let endMonth = startMonth + 1
  let endYear = startYear
  if (endMonth > 12) {
    endMonth = 1
    endYear += 1
  }
  const endDateObj = new Date(endYear, endMonth - 1, safeDay - 1)
  const endDate = format(endDateObj, 'yyyy-MM-dd')

  return { startDate, endDate }
}

export async function getCurrentPeriod(): Promise<BudgetPeriod | null> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return getMockPeriod()
  }
  if (ctx.mode === 'unauthenticated') {
    return null
  }

  const today = getJakartaDateStr(new Date())
  const { data, error } = await ctx.client
    .from('budget_periods')
    .select('*')
    .eq('user_id', ctx.user.id)
    .lte('start_date', today)
    .gte('end_date', today)
    .order('start_date', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memuat periode budget aktif.'))
  }

  return (data as BudgetPeriod | null) ?? null
}

export async function createOrEnsurePeriod(
  periodStartDay: number,
  initialSavingsTarget = 0,
): Promise<BudgetPeriod> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    const p = updateMockPeriodStartDay(periodStartDay)
    if (initialSavingsTarget > 0) updateMockSavingsTarget(initialSavingsTarget)
    return { ...p, savings_target: initialSavingsTarget || p.savings_target }
  }

  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk mengatur periode budget.')
  }

  const existing = await getCurrentPeriod()
  if (existing) return existing

  const { startDate, endDate } = computePeriodBounds(periodStartDay)

  const { data, error } = await ctx.client
    .from('budget_periods')
    .insert({
      user_id: ctx.user.id,
      start_date: startDate,
      end_date: endDate,
      savings_target: Math.max(0, initialSavingsTarget),
    })
    .select()
    .single()

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal membuat periode budget.'))
  }

  return data as BudgetPeriod
}

export async function updateSavingsTarget(periodId: string, amount: number): Promise<void> {
  const safeAmount = Math.max(0, amount)
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    updateMockSavingsTarget(safeAmount)
    return
  }

  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk memperbarui target tabungan.')
  }

  const { error } = await ctx.client
    .from('budget_periods')
    .update({ savings_target: safeAmount, updated_at: new Date().toISOString() })
    .eq('id', periodId)
    .eq('user_id', ctx.user.id)

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal menyimpan target tabungan.'))
  }
}

export async function updateDailyBudgetCap(amount: number): Promise<void> {
  const safeAmount = Math.max(0, amount)
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    updateMockDailyCap(safeAmount)
    return
  }

  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk mengubah batas harian.')
  }

  const period = await getCurrentPeriod()
  if (!period) {
    const created = await createOrEnsurePeriod(1, 0)
    const { error } = await ctx.client
      .from('budget_periods')
      .update({ daily_cap: safeAmount, updated_at: new Date().toISOString() })
      .eq('id', created.id)
      .eq('user_id', ctx.user.id)
    if (error) {
      if (error.message?.toLowerCase().includes('daily_cap')) {
        throw new Error('Kolom daily_cap belum tersedia di database. Jalankan migrasi 0005_improvements.sql di Supabase.')
      }
      throw new Error(getFriendlyErrorMessage(error, 'Gagal menyimpan batas jatah harian.'))
    }
    return
  }

  const { error } = await ctx.client
    .from('budget_periods')
    .update({ daily_cap: safeAmount, updated_at: new Date().toISOString() })
    .eq('id', period.id)
    .eq('user_id', ctx.user.id)

  if (error) {
    if (error.message?.toLowerCase().includes('daily_cap')) {
      throw new Error('Kolom daily_cap belum tersedia di database. Jalankan migrasi 0005_improvements.sql di Supabase.')
    }
    throw new Error(getFriendlyErrorMessage(error, 'Gagal menyimpan batas jatah harian.'))
  }
}
