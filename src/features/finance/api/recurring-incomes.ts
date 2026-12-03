import { getApiContext } from '@/lib/supabase'
import { getFriendlyErrorMessage } from '@/lib/errors'
import type { RecurringIncome, InsertRecurringIncome } from '@/types/database'

export async function getRecurringIncomes(): Promise<RecurringIncome[]> {
  const ctx = await getApiContext()
  if (ctx.mode !== 'supabase') return []

  const { data, error } = await ctx.client
    .from('recurring_incomes')
    .select('*, wallet:wallets(*)')
    .eq('user_id', ctx.user.id)
    .order('day_of_month', { ascending: true })

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memuat pemasukan rutin.'))
  }

  return (data as RecurringIncome[]) ?? []
}

export async function createRecurringIncome(
  data: Omit<InsertRecurringIncome, 'user_id'>,
): Promise<RecurringIncome> {
  const ctx = await getApiContext()
  if (ctx.mode !== 'supabase') {
    throw new Error('Fitur pemasukan rutin hanya tersedia saat masuk dengan akun.')
  }

  const { data: created, error } = await ctx.client
    .from('recurring_incomes')
    .insert({ ...data, user_id: ctx.user.id })
    .select('*, wallet:wallets(*)')
    .single()

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal menambahkan pemasukan rutin.'))
  }

  return created as RecurringIncome
}

export async function updateRecurringIncome(
  id: string,
  data: Partial<RecurringIncome>,
): Promise<RecurringIncome> {
  const ctx = await getApiContext()
  if (ctx.mode !== 'supabase') {
    throw new Error('Fitur pemasukan rutin hanya tersedia saat masuk dengan akun.')
  }

  const { data: updated, error } = await ctx.client
    .from('recurring_incomes')
    .update({ ...data, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', ctx.user.id)
    .select('*, wallet:wallets(*)')
    .single()

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memperbarui pemasukan rutin.'))
  }

  return updated as RecurringIncome
}

export async function deleteRecurringIncome(id: string): Promise<void> {
  const ctx = await getApiContext()
  if (ctx.mode !== 'supabase') {
    throw new Error('Fitur pemasukan rutin hanya tersedia saat masuk dengan akun.')
  }

  const { error } = await ctx.client
    .from('recurring_incomes')
    .delete()
    .eq('id', id)
    .eq('user_id', ctx.user.id)

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal menghapus pemasukan rutin.'))
  }
}
