import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getRecurringIncomes,
  createRecurringIncome,
  updateRecurringIncome,
  deleteRecurringIncome,
} from '@/features/finance/api/recurring-incomes'
import type { InsertRecurringIncome, RecurringIncome } from '@/types/database'
import { toast } from '@/components/ui/use-toast'
import { getFriendlyErrorMessage } from '@/lib/errors'

export function useRecurringIncomes() {
  return useQuery({
    queryKey: ['recurring-incomes'],
    queryFn: getRecurringIncomes,
  })
}

export function useCreateRecurringIncome() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: Omit<InsertRecurringIncome, 'user_id'>) => createRecurringIncome(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['recurring-incomes'] })
      toast({
        title: 'Pemasukan rutin ditambahkan',
        variant: 'success',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal menambahkan pemasukan rutin',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}

export function useUpdateRecurringIncome() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<RecurringIncome> }) =>
      updateRecurringIncome(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['recurring-incomes'] })
      toast({
        title: 'Pemasukan rutin diperbarui',
        variant: 'success',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal memperbarui pemasukan rutin',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}

export function useDeleteRecurringIncome() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteRecurringIncome(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['recurring-incomes'] })
      toast({
        title: 'Pemasukan rutin dihapus',
        variant: 'default',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal menghapus pemasukan rutin',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}
