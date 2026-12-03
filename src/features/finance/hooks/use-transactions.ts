import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getTransactions,
  getTodayTransactions,
  createTransaction,
  updateTransaction,
  softDeleteTransaction,
  undoDeleteTransaction,
  type TransactionFilters,
} from '@/features/finance/api/transactions'
import type { TransactionInsert } from '@/types/database'
import { toast } from '@/components/ui/use-toast'
import { getFriendlyErrorMessage } from '@/lib/errors'

export function useTransactions(filters: TransactionFilters = {}) {
  return useQuery({
    queryKey: ['transactions', filters],
    queryFn: () => getTransactions(filters),
  })
}

export function useTodayTransactions() {
  return useQuery({
    queryKey: ['transactions', 'today'],
    queryFn: getTodayTransactions,
  })
}

export function useCreateTransaction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: Omit<TransactionInsert, 'user_id'>) => createTransaction(data),
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: ['daily-allowance'] })
      await qc.cancelQueries({ queryKey: ['transactions', 'today'] })
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transactions'] })
      qc.invalidateQueries({ queryKey: ['daily-allowance'] })
      qc.invalidateQueries({ queryKey: ['wallet-balances'] })
      toast({
        title: 'Transaksi dicatat',
        description: 'Riwayat keuangan berhasil diperbarui.',
        variant: 'success',
      })
    },
    onError: (err) => {
      qc.invalidateQueries({ queryKey: ['transactions', 'today'] })
      qc.invalidateQueries({ queryKey: ['daily-allowance'] })
      toast({
        title: 'Gagal mencatat transaksi',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}

export function useSoftDeleteTransaction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => softDeleteTransaction(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transactions'] })
      qc.invalidateQueries({ queryKey: ['daily-allowance'] })
      qc.invalidateQueries({ queryKey: ['wallet-balances'] })
      toast({
        title: 'Transaksi dihapus',
        description: 'Catatan transaksi berhasil dipindahkan.',
        variant: 'default',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal menghapus transaksi',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}

export function useUndoDeleteTransaction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => undoDeleteTransaction(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transactions'] })
      qc.invalidateQueries({ queryKey: ['daily-allowance'] })
      qc.invalidateQueries({ queryKey: ['wallet-balances'] })
      toast({
        title: 'Transaksi dipulihkan',
        description: 'Catatan transaksi dikembalikan ke daftar.',
        variant: 'success',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal memulihkan transaksi',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}

export function useUpdateTransaction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Omit<TransactionInsert, 'user_id'>> }) =>
      updateTransaction(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transactions'] })
      qc.invalidateQueries({ queryKey: ['daily-allowance'] })
      qc.invalidateQueries({ queryKey: ['wallet-balances'] })
      toast({
        title: 'Transaksi diperbarui',
        description: 'Perubahan transaksi berhasil disimpan.',
        variant: 'success',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal memperbarui transaksi',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}
