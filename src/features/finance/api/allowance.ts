import { getApiContext } from '@/lib/supabase'
import { getFriendlyErrorMessage } from '@/lib/errors'
import { getJakartaDateStr } from '@/lib/format'
import type { DailyAllowance } from '@/types/database'
import { getMockDailyAllowance } from '@/lib/mock-storage'
import { getCurrentPeriod } from '@/features/finance/api/budget-periods'

export async function getDailyAllowance(date: Date): Promise<DailyAllowance | null> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return getMockDailyAllowance(date)
  }
  if (ctx.mode === 'unauthenticated') {
    return null
  }

  const dateStr = getJakartaDateStr(date)
  const [{ data, error }, activePeriod] = await Promise.all([
    ctx.client.rpc('get_daily_allowance', {
      p_user_id: ctx.user.id,
      p_date: dateStr,
    }),
    getCurrentPeriod().catch(() => null),
  ])

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal menghitung jatah harian.'))
  }

  const row = Array.isArray(data) ? data[0] : data
  if (!row || (!activePeriod && (row.sisa_hari ?? 0) <= 0)) {
    return null
  }

  const rawCap = activePeriod?.daily_cap ?? 0
  const effectiveCap = rawCap > 0 ? rawCap : Number(row.jatah_harian ?? 0)
  const terpakai = Number(row.terpakai_hari_ini ?? 0)
  const sisaHariIni = rawCap > 0 ? effectiveCap - terpakai : Number(row.sisa_hari_ini ?? 0)
  const sisaBudget = Number(row.sisa_budget ?? 0)

  return {
    budget_variabel: Number(row.budget_variabel ?? 0),
    sisa_budget: sisaBudget,
    sisa_hari: Number(row.sisa_hari ?? 0),
    jatah_harian: effectiveCap,
    terpakai_hari_ini: terpakai,
    sisa_hari_ini: sisaHariIni,
    savings_target: activePeriod?.savings_target ?? 0,
    is_over_budget: sisaHariIni < 0,
    is_savings_at_risk: sisaBudget <= 0,
    is_safe: sisaHariIni >= 0,
  }
}
