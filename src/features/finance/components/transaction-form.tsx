import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Dialog, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CurrencyInput } from '@/components/ui/currency-input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { useCategories } from '@/features/finance/hooks/use-categories'
import { useWallets } from '@/features/finance/hooks/use-wallets'
import { useCreateTransaction, useUpdateTransaction } from '@/features/finance/hooks/use-transactions'
import { getJakartaDateStr } from '@/lib/format'
import { isSavingsWallet } from '@/features/finance/utils/savings-wallet'
import type { Transaction } from '@/types/database'
import { confirmDialog } from '@/components/ui/confirm-dialog'
import { sharedElementStyle } from '@/lib/view-transition'

const transactionSchema = z
  .object({
    type: z.enum(['expense', 'income', 'transfer']),
    amount: z.coerce.number().positive('Jumlah harus lebih dari Rp 0'),
    occurred_on: z.string().min(1, 'Tanggal wajib diisi'),
    category_id: z.string().optional().nullable(),
    wallet_id: z.string().optional().nullable(),
    to_wallet_id: z.string().optional().nullable(),
    note: z.string().optional().nullable(),
  })
  .refine(
    (data) => {
      if (data.type === 'transfer') {
        return Boolean(data.wallet_id && data.to_wallet_id && data.wallet_id !== data.to_wallet_id)
      }
      return Boolean(data.wallet_id)
    },
    {
      message: 'Pilih dompet yang valid (dompet asal dan tujuan harus berbeda untuk transfer)',
      path: ['wallet_id'],
    },
  )

type TransactionFormData = z.infer<typeof transactionSchema>

interface TransactionFormProps {
  open: boolean
  onClose: () => void
  transaction?: Transaction | null
}

export function TransactionForm({ open, onClose, transaction }: TransactionFormProps) {
  const createTx = useCreateTransaction()
  const updateTx = useUpdateTransaction()

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TransactionFormData>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      type: 'expense',
      amount: 0,
      occurred_on: getJakartaDateStr(new Date()),
      category_id: null,
      wallet_id: null,
      to_wallet_id: null,
      note: '',
    },
  })

  const currentType = watch('type')
  const currentWalletId = watch('wallet_id')
  const currentCategoryId = watch('category_id')
  const { data: categories = [] } = useCategories(currentType === 'transfer' ? undefined : currentType)
  const { data: wallets = [] } = useWallets()

  const activeWallets = wallets.filter((w) => !w.is_archived && !isSavingsWallet(w))

  useEffect(() => {
    if (!open) return
    if (transaction) {
      reset({
        type: transaction.type,
        amount: transaction.amount,
        occurred_on: transaction.occurred_on,
        category_id: transaction.category_id,
        wallet_id: transaction.wallet_id,
        to_wallet_id: transaction.to_wallet_id,
        note: transaction.note || '',
      })
    } else {
      reset({
        type: 'expense',
        amount: 0,
        occurred_on: getJakartaDateStr(new Date()),
        category_id: '',
        wallet_id: '',
        to_wallet_id: '',
        note: '',
      })
    }
  }, [transaction, reset, open])

  // Populate default wallet & category when lists load without wiping user changes
  useEffect(() => {
    if (!open || transaction) return
    if (!currentWalletId && activeWallets.length > 0) {
      setValue('wallet_id', activeWallets[0].id)
    }
    if (currentType !== 'transfer' && !currentCategoryId && categories.length > 0) {
      setValue('category_id', categories[0].id)
    }
  }, [open, transaction, currentType, currentWalletId, currentCategoryId, activeWallets, categories, setValue])

  const onSubmit = async (values: TransactionFormData) => {
    try {
      if (transaction) {
        const ok = await confirmDialog({
          title: 'Simpan Perubahan Transaksi',
          description: 'Simpan pembaruan pada catatan transaksi ini?',
          confirmText: 'Simpan',
          variant: 'default',
        })
        if (!ok) return
        await updateTx.mutateAsync({
          id: transaction.id,
          data: {
            type: values.type,
            amount: values.amount,
            occurred_on: values.occurred_on,
            category_id: values.type === 'transfer' ? null : values.category_id || null,
            wallet_id: values.wallet_id || null,
            to_wallet_id: values.type === 'transfer' ? values.to_wallet_id || null : null,
            note: values.note?.trim() || null,
          },
        })
      } else {
        await createTx.mutateAsync({
          type: values.type,
          amount: values.amount,
          occurred_on: values.occurred_on,
          category_id: values.type === 'transfer' ? null : values.category_id || null,
          wallet_id: values.wallet_id || null,
          to_wallet_id: values.type === 'transfer' ? values.to_wallet_id || null : null,
          bill_id: null,
          note: values.note?.trim() || null,
          deleted_at: null,
        })
      }
      onClose()
    } catch {
      // handled by hook toast
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      className="max-w-md"
      contentStyle={transaction ? sharedElementStyle(`tx-card-${transaction.id}`) : undefined}
    >
      <DialogHeader>
        <DialogTitle>{transaction ? 'Ubah Transaksi' : 'Tambah Transaksi'}</DialogTitle>
      </DialogHeader>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Type Toggle */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-stone-100 dark:bg-stone-800/80 rounded-2xl border border-stone-200/70 dark:border-white/[0.08]">
          {(['expense', 'income', 'transfer'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setValue('type', t)
                setValue('category_id', '')
                if (t !== 'transfer') setValue('to_wallet_id', '')
              }}
              className={`min-h-[38px] py-2 rounded-xl text-xs font-bold transition-all ${
                currentType === t
                  ? t === 'expense'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : t === 'income'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-sky-600 text-white shadow-xs'
                  : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              {t === 'expense' ? 'Pengeluaran' : t === 'income' ? 'Pemasukan' : 'Transfer'}
            </button>
          ))}
        </div>

        {/* Amount */}
        <div className="space-y-1.5">
          <Label htmlFor="tx-amount">Nominal (Rp)</Label>
          <CurrencyInput
            id="tx-amount"
            placeholder="0"
            className="text-lg font-bold"
            value={watch('amount')}
            onValueChange={(val) => setValue('amount', val, { shouldValidate: true, shouldDirty: true })}
          />
          {errors.amount && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {errors.amount.message}
            </p>
          )}
        </div>

        {/* Category */}
        {currentType !== 'transfer' && (
          <div className="space-y-1.5">
            <Label htmlFor="tx-category">Kategori</Label>
            <Select id="tx-category" {...register('category_id')}>
              <option value="">Pilih Kategori...</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            {errors.category_id && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {errors.category_id.message}
              </p>
            )}
          </div>
        )}

        {/* Wallets */}
        {currentType === 'transfer' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="tx-from-wallet">Dari Dompet</Label>
              <Select id="tx-from-wallet" {...register('wallet_id')}>
                <option value="">Pilih...</option>
                {activeWallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tx-to-wallet">Ke Dompet</Label>
              <Select id="tx-to-wallet" {...register('to_wallet_id')}>
                <option value="">Pilih...</option>
                {activeWallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor="tx-wallet">Dompet</Label>
            <Select id="tx-wallet" {...register('wallet_id')}>
              <option value="">Pilih Dompet...</option>
              {activeWallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.type === 'cash' ? 'Tunai' : w.type === 'bank' ? 'Bank' : 'E-Wallet'})
                </option>
              ))}
            </Select>
          </div>
        )}
        {(errors.wallet_id || errors.to_wallet_id) && (
          <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
            {errors.wallet_id?.message || errors.to_wallet_id?.message}
          </p>
        )}

        {/* Date */}
        <div className="space-y-1.5">
          <Label htmlFor="tx-date">Tanggal</Label>
          <Input id="tx-date" type="date" {...register('occurred_on')} />
          {errors.occurred_on && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {errors.occurred_on.message}
            </p>
          )}
        </div>

        {/* Note */}
        <div className="space-y-1.5">
          <Label htmlFor="tx-note">Catatan (opsional)</Label>
          <Input id="tx-note" placeholder="Keterangan transaksi..." {...register('note')} />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting || createTx.isPending || updateTx.isPending}
          >
            {transaction ? 'Simpan Perubahan' : 'Simpan Transaksi'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
