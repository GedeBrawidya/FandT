import { useState, useEffect } from 'react'
import { Dialog, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { CurrencyInput } from '@/components/ui/currency-input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { useWallets } from '@/features/finance/hooks/use-wallets'
import { useCreateTransaction } from '@/features/finance/hooks/use-transactions'
import { isSavingsWallet } from '@/features/finance/utils/savings-wallet'
import { formatRupiah, getJakartaDateStr } from '@/lib/format'
import type { Wallet } from '@/types/database'

interface SavingsTransferDialogProps {
  open: boolean
  onClose: () => void
  savingsWallet: Wallet | null
  availableBalance: number
}

export function SavingsTransferDialog({
  open,
  onClose,
  savingsWallet,
  availableBalance,
}: SavingsTransferDialogProps) {
  const { data: wallets = [] } = useWallets()
  const createTx = useCreateTransaction()

  const regularWallets = wallets.filter((w) => !w.is_archived && !isSavingsWallet(w))
  const [targetWalletId, setTargetWalletId] = useState('')
  const [amount, setAmount] = useState(0)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setTargetWalletId(regularWallets[0]?.id ?? '')
      setAmount(0)
      setNote('')
      setError(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  if (!open || !savingsWallet) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!targetWalletId) {
      setError('Pilih dompet tujuan terlebih dahulu.')
      return
    }
    if (amount <= 0) {
      setError('Nominal pemindahan harus lebih dari Rp 0.')
      return
    }
    if (amount > availableBalance) {
      setError(`Saldo Tabungan tidak mencukupi (tersedia ${formatRupiah(availableBalance)}).`)
      return
    }

    try {
      await createTx.mutateAsync({
        type: 'transfer',
        amount,
        wallet_id: savingsWallet.id,
        to_wallet_id: targetWalletId,
        category_id: null,
        bill_id: null,
        occurred_on: getJakartaDateStr(new Date()),
        note: note.trim() || 'Pindah dana dari Tabungan',
        deleted_at: null,
      })
      onClose()
    } catch {
      // handled by hook toast
    }
  }

  return (
    <Dialog open={open} onClose={onClose} className="max-w-md">
      <DialogHeader>
        <DialogTitle>Pindah Dana Tabungan</DialogTitle>
      </DialogHeader>

      <div className="mb-4 p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/70 dark:border-white/[0.08] flex items-center justify-between">
        <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
          Saldo Tabungan Tersedia
        </span>
        <span className="text-base font-extrabold text-stone-900 dark:text-stone-100 tabular-nums">
          {formatRupiah(availableBalance)}
        </span>
      </div>

      {regularWallets.length === 0 ? (
        <p className="text-xs text-stone-500 dark:text-stone-400 py-4 text-center">
          Belum ada dompet tujuan (Cash, Bank, atau E-Wallet). Buat dompet terlebih dahulu untuk memindahkan dana.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="savings-target-wallet">Pindahkan ke Dompet</Label>
            <Select
              id="savings-target-wallet"
              value={targetWalletId}
              onChange={(e) => setTargetWalletId(e.target.value)}
            >
              {regularWallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.type === 'cash' ? 'Tunai' : w.type === 'bank' ? 'Bank' : 'E-Wallet'})
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="savings-transfer-amount">Nominal (Rp)</Label>
            <CurrencyInput
              id="savings-transfer-amount"
              placeholder="0"
              value={amount}
              onValueChange={setAmount}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="savings-transfer-note">Catatan (opsional)</Label>
            <Input
              id="savings-transfer-note"
              placeholder="Keperluan mendadak, dana darurat, dll..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {error && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" disabled={createTx.isPending || availableBalance <= 0}>
              {createTx.isPending ? 'Memindahkan...' : 'Pindahkan Dana'}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  )
}
