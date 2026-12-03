import { useEffect, useState } from 'react'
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
import { formatRupiah } from '@/lib/format'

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
  const watchedInitial = Number(watch('initial_balance')) || 0

  const [balanceMode, setBalanceMode] = useState<'initial' | 'current'>('initial')
  const [targetCurrentBalance, setTargetCurrentBalance] = useState<number>(0)
  const [balanceError, setBalanceError] = useState<string | null>(null)

  const savedInitial = wallet?.initial_balance ?? 0
  const savedCurrent = wallet?.balance ?? savedInitial
  const txDelta = wallet ? savedCurrent - savedInitial : 0

  const computedInitial =
    wallet && balanceMode === 'current' ? targetCurrentBalance - txDelta : watchedInitial
  const computedCurrent =
    wallet && balanceMode === 'current' ? targetCurrentBalance : watchedInitial + txDelta

  useEffect(() => {
    if (!open) return
    setBalanceMode('initial')
    setBalanceError(null)
    if (wallet) {
      const initial = wallet.initial_balance ?? 0
      const current = wallet.balance ?? initial
      setTargetCurrentBalance(current)
      reset({
        name: wallet.name,
        type: wallet.type,
        // Always edit initial_balance so existing transactions aren't double-counted
        initial_balance: initial,
      })
    } else {
      setTargetCurrentBalance(0)
      reset({
        name: '',
        type: 'cash',
        initial_balance: 0,
      })
    }
  }, [wallet, reset, open])

  const handleSwitchMode = (nextMode: 'initial' | 'current') => {
    if (nextMode === balanceMode) return
    setBalanceError(null)
    if (nextMode === 'current') {
      setTargetCurrentBalance(Math.max(0, watchedInitial + txDelta))
    } else {
      setValue('initial_balance', Math.max(0, targetCurrentBalance - txDelta), {
        shouldValidate: true,
      })
    }
    setBalanceMode(nextMode)
  }

  const onSubmit = async (values: WalletFormData) => {
    setBalanceError(null)
    const finalInitial =
      wallet && balanceMode === 'current'
        ? targetCurrentBalance - txDelta
        : Number(values.initial_balance) || 0

    if (finalInitial < 0) {
      setBalanceError(
        `Karena sudah ada selisih transaksi masuk bersih ${formatRupiah(txDelta)}, saldo minimal adalah ${formatRupiah(txDelta)}. Untuk menurunkan saldo di bawah angka ini, catat sebagai Transaksi Pengeluaran.`,
      )
      return
    }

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
            initial_balance: finalInitial,
          },
        })
      } else {
        await createWalletMutation.mutateAsync({
          name: values.name.trim(),
          type: values.type,
          initial_balance: finalInitial,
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

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor="initial-balance">
              {wallet && balanceMode === 'current' ? 'Saldo Saat Ini (Rp)' : 'Saldo Awal (Rp)'}
            </Label>
            {wallet && (
              <div className="inline-flex rounded-xl bg-stone-100 dark:bg-stone-800 p-0.5 border border-stone-200/80 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => handleSwitchMode('initial')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                    balanceMode === 'initial'
                      ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-stone-100 shadow-xs'
                      : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                  }`}
                >
                  Saldo Awal
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchMode('current')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                    balanceMode === 'current'
                      ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-stone-100 shadow-xs'
                      : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                  }`}
                >
                  Saldo Saat Ini
                </button>
              </div>
            )}
          </div>

          <CurrencyInput
            id="initial-balance"
            placeholder="0"
            value={wallet && balanceMode === 'current' ? targetCurrentBalance : watchedInitial}
            onValueChange={(val) => {
              setBalanceError(null)
              if (wallet && balanceMode === 'current') {
                setTargetCurrentBalance(val)
              } else {
                setValue('initial_balance', val, { shouldValidate: true, shouldDirty: true })
              }
            }}
          />

          {wallet ? (
            <div className="rounded-2xl bg-stone-50 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/[0.08] p-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-stone-500 dark:text-stone-400">Saldo Awal Dompet</span>
                <span
                  className={`font-semibold tabular-nums ${
                    computedInitial < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-stone-900 dark:text-stone-100'
                  }`}
                >
                  {formatRupiah(computedInitial)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-stone-500 dark:text-stone-400">Total Riwayat Transaksi</span>
                <span
                  className={`font-semibold tabular-nums ${
                    txDelta > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : txDelta < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-stone-600 dark:text-stone-300'
                  }`}
                >
                  {txDelta > 0 ? `+${formatRupiah(txDelta)}` : formatRupiah(txDelta)}
                </span>
              </div>
              <div className="pt-1.5 border-t border-stone-200/80 dark:border-white/[0.08] flex items-center justify-between gap-2 font-bold">
                <span className="text-stone-700 dark:text-stone-200">Saldo Akhir Tercatat</span>
                <span className="text-stone-900 dark:text-stone-100 tabular-nums">
                  {formatRupiah(computedCurrent)}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-stone-500 dark:text-stone-400">
              Saldo dompet akan otomatis bertambah atau berkurang setiap kali ada transaksi.
            </p>
          )}

          {balanceError && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{balanceError}</p>
          )}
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
