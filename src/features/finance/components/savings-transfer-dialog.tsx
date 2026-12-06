import { useState, useEffect, useMemo } from 'react'
import { Dialog, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { CurrencyInput } from '@/components/ui/currency-input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { useWallets, useWalletBalances } from '@/features/finance/hooks/use-wallets'
import { useDailyAllowance, useBudgetPeriod } from '@/features/finance/hooks/use-allowance'
import { useCreateTransaction } from '@/features/finance/hooks/use-transactions'
import { isSavingsWallet } from '@/features/finance/utils/savings-wallet'
import { formatRupiah, getJakartaDateStr } from '@/lib/format'
import type { Wallet } from '@/types/database'
import { ArrowDownToLine, ArrowUpFromLine } from 'lucide-react'

export type SavingsTransferMode = 'deposit' | 'withdraw'

interface SavingsTransferDialogProps {
  open: boolean
  onClose: () => void
  savingsWallet?: Wallet | null
  availableBalance?: number
  initialMode?: SavingsTransferMode
}

export function SavingsTransferDialog({
  open,
  onClose,
  savingsWallet: propSavingsWallet,
  availableBalance: propAvailableBalance,
  initialMode = 'deposit',
}: SavingsTransferDialogProps) {
  const { data: wallets = [] } = useWallets()
  const { data: balances = [] } = useWalletBalances()
  const { data: allowance } = useDailyAllowance()
  const { data: period } = useBudgetPeriod()
  const createTx = useCreateTransaction()

  const balanceMap = useMemo(() => {
    const map = new Map<string, number>()
    for (const b of balances) {
      const key = b.wallet_id || b.id || ''
      if (key) map.set(key, Number(b.balance) || 0)
    }
    return map
  }, [balances])

  const savingsWallet = useMemo(
    () => propSavingsWallet ?? wallets.find((w) => isSavingsWallet(w)) ?? null,
    [propSavingsWallet, wallets],
  )

  const availableSavings =
    propAvailableBalance ??
    (savingsWallet ? balanceMap.get(savingsWallet.id) ?? savingsWallet.initial_balance ?? 0 : 0)

  const regularWallets = useMemo(
    () => wallets.filter((w) => !w.is_archived && !isSavingsWallet(w)),
    [wallets],
  )

  const savingsTarget = period?.savings_target ?? allowance?.savings_target ?? 0
  const realizedSavings = allowance?.realized_savings ?? 0
  const remainingPlan = Math.max(0, savingsTarget - realizedSavings)

  const [mode, setMode] = useState<SavingsTransferMode>(initialMode)
  const [selectedWalletId, setSelectedWalletId] = useState('')
  const [amount, setAmount] = useState(0)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setMode(initialMode)
      setSelectedWalletId(regularWallets[0]?.id ?? '')
      setAmount(initialMode === 'deposit' && remainingPlan > 0 ? remainingPlan : 0)
      setNote('')
      setError(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMode])

  if (!open || !savingsWallet) return null

  const selectedWallet = regularWallets.find((w) => w.id === selectedWalletId)
  const selectedWalletBalance = selectedWallet
    ? balanceMap.get(selectedWallet.id) ?? selectedWallet.initial_balance ?? 0
    : 0

  const handleModeChange = (nextMode: SavingsTransferMode) => {
    setMode(nextMode)
    setError(null)
    setAmount(nextMode === 'deposit' && remainingPlan > 0 ? remainingPlan : 0)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!selectedWalletId) {
      setError(
        mode === 'deposit'
          ? 'Pilih rekening/dompet sumber terlebih dahulu.'
          : 'Pilih dompet tujuan terlebih dahulu.',
      )
      return
    }
    if (amount <= 0) {
      setError('Nominal transfer harus lebih dari Rp 0.')
      return
    }
    if (mode === 'deposit' && amount > selectedWalletBalance) {
      setError(
        `Saldo ${selectedWallet?.name ?? 'dompet'} tidak mencukupi (tersedia ${formatRupiah(selectedWalletBalance)}).`,
      )
      return
    }
    if (mode === 'withdraw' && amount > availableSavings) {
      setError(`Saldo Tabungan Fix tidak mencukupi (tersedia ${formatRupiah(availableSavings)}).`)
      return
    }

    try {
      await createTx.mutateAsync({
        type: 'transfer',
        amount,
        wallet_id: mode === 'deposit' ? selectedWalletId : savingsWallet.id,
        to_wallet_id: mode === 'deposit' ? savingsWallet.id : selectedWalletId,
        category_id: null,
        bill_id: null,
        occurred_on: getJakartaDateStr(new Date()),
        note:
          note.trim() ||
          (mode === 'deposit' ? 'Realisasi rencana tabungan' : 'Pindah dana dari Tabungan Fix'),
        deleted_at: null,
      })
      onClose()
    } catch {
      // handled by hook toast
    }
  }

  const walletTypeLabel = (type: string) =>
    type === 'cash' ? 'Tunai' : type === 'bank' ? 'Bank' : 'E-Wallet'

  return (
    <Dialog open={open} onClose={onClose} className="max-w-md">
      <DialogHeader>
        <DialogTitle>Transfer Tabungan</DialogTitle>
      </DialogHeader>

      <div className="grid grid-cols-2 gap-1 p-1 mb-4 bg-stone-100 dark:bg-stone-800/80 rounded-2xl border border-stone-200/70 dark:border-white/[0.08]">
        <button
          type="button"
          onClick={() => handleModeChange('deposit')}
          className={`min-h-[38px] py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            mode === 'deposit'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
          }`}
        >
          <ArrowDownToLine size={14} />
          <span>Sisihkan Rencana</span>
        </button>
        <button
          type="button"
          onClick={() => handleModeChange('withdraw')}
          className={`min-h-[38px] py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            mode === 'withdraw'
              ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 shadow-xs'
              : 'text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
          }`}
        >
          <ArrowUpFromLine size={14} />
          <span>Tarik Tabungan Fix</span>
        </button>
      </div>

      {mode === 'deposit' ? (
        <div className="mb-4 p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-500/20 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-stone-600 dark:text-stone-300">
              Rencana Tabungan Periode
            </span>
            <span className="font-bold text-stone-900 dark:text-stone-100 tabular-nums">
              {formatRupiah(savingsTarget)}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-stone-500 dark:text-stone-400">Sudah Disisihkan</span>
            <span className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {formatRupiah(realizedSavings)}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs pt-1 border-t border-amber-200/60 dark:border-amber-500/20">
            <span className="font-semibold text-stone-600 dark:text-stone-300">
              Sisa Rencana
            </span>
            <span className="font-extrabold text-amber-700 dark:text-amber-300 tabular-nums">
              {formatRupiah(remainingPlan)}
            </span>
          </div>
        </div>
      ) : (
        <div className="mb-4 p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/70 dark:border-white/[0.08] flex items-center justify-between">
          <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
            Saldo Tabungan Fix Tersedia
          </span>
          <span className="text-base font-extrabold text-stone-900 dark:text-stone-100 tabular-nums">
            {formatRupiah(availableSavings)}
          </span>
        </div>
      )}

      {regularWallets.length === 0 ? (
        <p className="text-xs text-stone-500 dark:text-stone-400 py-4 text-center">
          Belum ada dompet reguler (Tunai, Bank, atau E-Wallet). Buat dompet terlebih dahulu untuk melakukan transfer tabungan.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="savings-wallet-select">
              {mode === 'deposit' ? 'Ambil dari Rekening / Dompet' : 'Pindahkan ke Dompet'}
            </Label>
            <Select
              id="savings-wallet-select"
              value={selectedWalletId}
              onChange={(e) => setSelectedWalletId(e.target.value)}
            >
              {regularWallets.map((w) => {
                const bal = balanceMap.get(w.id) ?? w.initial_balance ?? 0
                return (
                  <option key={w.id} value={w.id}>
                    {w.name} ({walletTypeLabel(w.type)}) — {formatRupiah(bal)}
                  </option>
                )
              })}
            </Select>
            {mode === 'deposit' && (
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                Saldo {selectedWallet?.name ?? 'dompet'} akan dipotong dan dipindahkan ke Tabungan Fix.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="savings-transfer-amount">Nominal (Rp)</Label>
              {mode === 'deposit' && remainingPlan > 0 && (
                <button
                  type="button"
                  onClick={() => setAmount(remainingPlan)}
                  className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  Pakai Sisa Rencana ({formatRupiah(remainingPlan)})
                </button>
              )}
            </div>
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
              placeholder={
                mode === 'deposit'
                  ? 'Sisihkan tabungan bulan ini...'
                  : 'Keperluan mendadak, dana darurat, dll...'
              }
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          {error && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Batal
            </Button>
            <Button
              type="submit"
              disabled={createTx.isPending || (mode === 'withdraw' && availableSavings <= 0)}
            >
              {createTx.isPending
                ? 'Memproses...'
                : mode === 'deposit'
                  ? 'Sisihkan ke Tabungan'
                  : 'Pindahkan Dana'}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  )
}
