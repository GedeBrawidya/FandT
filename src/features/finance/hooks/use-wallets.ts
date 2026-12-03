import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getWallets, getWalletBalances, createWallet, updateWallet, deleteWallet } from '@/features/finance/api/wallets'
import type { WalletInsert } from '@/types/database'
import { toast } from '@/components/ui/use-toast'
import { getFriendlyErrorMessage } from '@/lib/errors'

export function useWallets() {
  return useQuery({
    queryKey: ['wallets'],
    queryFn: getWallets,
  })
}

export function useWalletBalances() {
  return useQuery({
    queryKey: ['wallet-balances'],
    queryFn: getWalletBalances,
  })
}

export function useCreateWallet() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: Omit<WalletInsert, 'user_id'>) => createWallet(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wallets'] })
      qc.invalidateQueries({ queryKey: ['wallet-balances'] })
      qc.invalidateQueries({ queryKey: ['daily-allowance'] })
      qc.invalidateQueries({ queryKey: ['transactions'] })
      toast({
        title: 'Dompet ditambahkan',
        description: 'Akun dompet baru berhasil dibuat.',
        variant: 'success',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal menambahkan dompet',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}

export function useUpdateWallet() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Omit<WalletInsert, 'user_id'>> }) =>
      updateWallet(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wallets'] })
      qc.invalidateQueries({ queryKey: ['wallet-balances'] })
      qc.invalidateQueries({ queryKey: ['daily-allowance'] })
      qc.invalidateQueries({ queryKey: ['transactions'] })
      toast({
        title: 'Dompet diperbarui',
        description: 'Perubahan detail dompet berhasil disimpan.',
        variant: 'success',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal memperbarui dompet',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}

export function useDeleteWallet() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteWallet(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wallets'] })
      qc.invalidateQueries({ queryKey: ['wallet-balances'] })
      qc.invalidateQueries({ queryKey: ['transactions'] })
      qc.invalidateQueries({ queryKey: ['daily-allowance'] })
      toast({
        title: 'Dompet dihapus',
        description: 'Dompet berhasil dihapus secara permanen.',
        variant: 'default',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal menghapus dompet',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}
