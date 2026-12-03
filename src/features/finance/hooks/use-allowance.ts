import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getDailyAllowance } from '@/features/finance/api/allowance'
import {
  getCurrentPeriod,
  createOrEnsurePeriod,
  updateSavingsTarget,
  updateDailyBudgetCap,
} from '@/features/finance/api/budget-periods'
import { getJakartaDateStr } from '@/lib/format'
import { getFriendlyErrorMessage } from '@/lib/errors'
import { toast } from '@/components/ui/use-toast'

export function useDailyAllowance(date: Date = new Date()) {
  const dateKey = getJakartaDateStr(date)
  return useQuery({
    queryKey: ['daily-allowance', dateKey],
    queryFn: () => getDailyAllowance(date),
    refetchInterval: 60_000,
  })
}

export function useBudgetPeriod() {
  return useQuery({
    queryKey: ['budget-period'],
    queryFn: getCurrentPeriod,
  })
}

export function useCreatePeriod() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ periodStartDay, savingsTarget = 0 }: { periodStartDay: number; savingsTarget?: number }) =>
      createOrEnsurePeriod(periodStartDay, savingsTarget),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['daily-allowance'] })
      qc.invalidateQueries({ queryKey: ['budget-period'] })
      toast({
        title: 'Periode budget diaktifkan',
        description: 'Siklus jatah harian mulai dihitung.',
        variant: 'success',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal mengaktifkan periode',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}

export function useUpdateSavingsTarget() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ periodId, amount }: { periodId: string; amount: number }) =>
      updateSavingsTarget(periodId, amount),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['daily-allowance'] })
      qc.invalidateQueries({ queryKey: ['budget-period'] })
      qc.invalidateQueries({ queryKey: ['wallet-balances'] })
      toast({
        title: 'Target tabungan disimpan',
        description: 'Alokasi tabungan periode berhasil diperbarui.',
        variant: 'success',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal menyimpan target tabungan',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}

export function useUpdateDailyCap() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (amount: number) => updateDailyBudgetCap(amount),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['daily-allowance'] })
      qc.invalidateQueries({ queryKey: ['budget-period'] })
      toast({
        title: 'Batas harian disimpan',
        description: 'Batas pengeluaran harian berhasil disinkronkan.',
        variant: 'success',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal menyimpan batas harian',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}
