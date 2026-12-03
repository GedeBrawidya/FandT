import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getBills,
  createBill,
  updateBill,
  deleteBill,
  payBill,
  getBillPaymentsForPeriod,
} from '@/features/finance/api/bills'
import { useBudgetPeriod } from '@/features/finance/hooks/use-allowance'
import type { InsertBill, Bill } from '@/types/database'
import { format } from 'date-fns'
import { toast } from '@/components/ui/use-toast'
import { getFriendlyErrorMessage } from '@/lib/errors'

export function useBills() {
  return useQuery({
    queryKey: ['bills'],
    queryFn: getBills,
  })
}

export function useBillPayments(explicitPeriodStart?: string) {
  const { data: activePeriod } = useBudgetPeriod()
  const periodStart =
    explicitPeriodStart || activePeriod?.start_date || format(new Date(), 'yyyy-MM-01')

  return useQuery({
    queryKey: ['bill-payments', periodStart],
    queryFn: () => getBillPaymentsForPeriod(periodStart),
  })
}

export function useCreateBill() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: Omit<InsertBill, 'user_id'>) => createBill(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bills'] })
      qc.invalidateQueries({ queryKey: ['daily-allowance'] })
      toast({
        title: 'Tagihan ditambahkan',
        description: 'Tagihan rutin berhasil disimpan.',
        variant: 'success',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal menambahkan tagihan',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}

export function useUpdateBill() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Bill> }) => updateBill(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bills'] })
      qc.invalidateQueries({ queryKey: ['daily-allowance'] })
      toast({
        title: 'Tagihan diperbarui',
        description: 'Perubahan tagihan berhasil disimpan.',
        variant: 'success',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal memperbarui tagihan',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}

export function useDeleteBill() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteBill(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bills'] })
      qc.invalidateQueries({ queryKey: ['daily-allowance'] })
      toast({
        title: 'Tagihan dihapus',
        variant: 'default',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal menghapus tagihan',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}

export function usePayBill() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: {
      billId: string
      walletId: string
      amount: number
      periodStart?: string
    }) => payBill(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bills'] })
      qc.invalidateQueries({ queryKey: ['bill-payments'] })
      qc.invalidateQueries({ queryKey: ['transactions'] })
      qc.invalidateQueries({ queryKey: ['wallet-balances'] })
      qc.invalidateQueries({ queryKey: ['daily-allowance'] })
      toast({
        title: 'Tagihan dibayar',
        description: 'Pembayaran tercatat dan saldo dompet telah diperbarui.',
        variant: 'success',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal membayar tagihan',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}
