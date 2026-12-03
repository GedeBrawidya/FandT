import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Dialog, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CurrencyInput } from '@/components/ui/currency-input'
import { Label } from '@/components/ui/label'
import { useCreateWallet, useUpdateWallet } from '@/features/finance/hooks/use-wallets'
import type { Wallet } from '@/types/database'
import { confirmDialog } from '@/components/ui/confirm-dialog'

const walletSchema = z.object({
  name: z.string().trim().min(1, 'Nama dompet wajib diisi').max(50, 'Nama maksimal 50 karakter'),
  type: z.enum(['cash', 'bank', 'ewallet'], {
    required_error: 'Pilih jenis dompet',
  }),
  initial_balance: z.coerce.number().min(0, 'Saldo awal tidak boleh negatif'),
})

type WalletFormData = z.infer<typeof walletSchema>

interface WalletFormProps {
  open: boolean
  onClose: () => void
  wallet?: (Wallet & { balance?: number }) | null
}

export function WalletForm({ open, onClose, wallet }: WalletFormProps) {
  const createWalletMutation = useCreateWallet()
  const updateWalletMutation = useUpdateWallet()

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<WalletFormData>({
    resolver: zodResolver(walletSchema),
    defaultValues: {
      name: '',
      type: 'cash',
      initial_balance: 0,
    },
  })

  const selectedType = watch('type')

  useEffect(() => {
    if (!open) return
    if (wallet) {
      reset({
        name: wallet.name,
        type: wallet.type,
        // Always edit initial_balance so existing transactions aren't double-counted
        initial_balance: wallet.initial_balance ?? 0,
      })
    } else {
      reset({
        name: '',
        type: 'cash',
        initial_balance: 0,
      })
    }
  }, [wallet, reset, open])

  const onSubmit = async (values: WalletFormData) => {
    try {
      if (wallet) {
        const ok = await confirmDialog({
          title: 'Simpan Perubahan Dompet',
          description: `Simpan pembaruan untuk dompet "${values.name}"?`,
          confirmText: 'Simpan',
          variant: 'default',
        })
        if (!ok) return
        await updateWalletMutation.mutateAsync({
          id: wallet.id,
          data: {
            name: values.name.trim(),
            type: values.type,
            initial_balance: Number(values.initial_balance) || 0,
          },
        })
      } else {
        await createWalletMutation.mutateAsync({
          name: values.name.trim(),
          type: values.type,
          initial_balance: Number(values.initial_balance) || 0,
          is_archived: false,
        })
      }
      onClose()
    } catch {
      // handled by hook toast
    }
  }

  const types = [
    { id: 'cash', label: 'Tunai', icon: '💵' },
    { id: 'bank', label: 'Bank', icon: '🏦' },
    { id: 'ewallet', label: 'E-Wallet', icon: '📱' },
  ] as const

  return (
    <Dialog open={open} onClose={onClose}>
      <DialogHeader>
        <DialogTitle>{wallet ? 'Ubah Dompet' : 'Tambah Dompet Baru'}</DialogTitle>
      </DialogHeader>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="wallet-name">Nama Dompet</Label>
          <Input
            id="wallet-name"
            placeholder="Contoh: Kas Harian, Rekening BCA, GoPay"
            {...register('name')}
          />
          {errors.name && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {errors.name.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label>Jenis Dompet</Label>
          <div className="grid grid-cols-3 gap-2">
            {types.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setValue('type', t.id)}
                className={`flex flex-col items-center justify-center p-3 rounded-2xl border text-xs font-bold transition-all ${
                  selectedType === t.id
                    ? 'border-stone-900 bg-stone-900 text-white dark:border-white dark:bg-white dark:text-stone-900 shadow-sm'
                    : 'border-stone-200/80 bg-stone-50 text-stone-700 hover:bg-stone-100 dark:border-white/[0.08] dark:bg-stone-800/60 dark:text-stone-300 dark:hover:bg-stone-800'
                }`}
              >
                <span className="text-xl mb-1">{t.icon}</span>
                <span>{t.label}</span>
              </button>
            ))}
          </div>
          {errors.type && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {errors.type.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="initial-balance">Saldo Awal (Rp)</Label>
          <CurrencyInput
            id="initial-balance"
            placeholder="0"
            value={watch('initial_balance')}
            onValueChange={(val) => setValue('initial_balance', val, { shouldValidate: true, shouldDirty: true })}
          />
          <p className="text-[11px] text-stone-500 dark:text-stone-400">
            Saldo saat ini dihitung otomatis dari Saldo Awal ditambah riwayat transaksi.
          </p>
          {errors.initial_balance && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {errors.initial_balance.message}
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting || createWalletMutation.isPending || updateWalletMutation.isPending}
          >
            {wallet ? 'Simpan Perubahan' : 'Tambah Dompet'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
