import { useState, useMemo, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sheet } from '@/components/ui/sheet'
import { Input } from '@/components/ui/input'
import { useCategories } from '@/features/finance/hooks/use-categories'
import { useWallets } from '@/features/finance/hooks/use-wallets'
import { useCreateTransaction } from '@/features/finance/hooks/use-transactions'
import { formatRupiah, getJakartaDateStr } from '@/lib/format'
import { isSavingsWallet } from '@/features/finance/utils/savings-wallet'
import { cn } from '@/lib/utils'
import { Delete, ArrowRight } from 'lucide-react'

interface QuickAddSheetProps {
  open: boolean
  onClose: () => void
}

export function QuickAddSheet({ open, onClose }: QuickAddSheetProps) {
  const navigate = useNavigate()
  const [amountStr, setAmountStr] = useState('0')
  const [transactionType, setTransactionType] = useState<'expense' | 'income'>('expense')
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('')
  const [selectedWalletId, setSelectedWalletId] = useState<string>('')
  const [note, setNote] = useState('')
  const [occurredOn, setOccurredOn] = useState(() => getJakartaDateStr(new Date()))

  const { data: categories = [] } = useCategories(transactionType)
  const { data: wallets = [] } = useWallets()
  const createTx = useCreateTransaction()

  useEffect(() => {
    if (open) {
      setAmountStr('0')
      setTransactionType('expense')
      setSelectedCategoryId('')
      setSelectedWalletId('')
      setNote('')
      setOccurredOn(getJakartaDateStr(new Date()))
    }
  }, [open])

  const activeWallets = useMemo(
    () => wallets.filter((w) => !w.is_archived && !isSavingsWallet(w)),
    [wallets],
  )
  const activeCategories = useMemo(() => categories.filter((c) => !c.is_archived), [categories])

  const currentWalletId = selectedWalletId || activeWallets[0]?.id || ''
  const currentCategoryId = selectedCategoryId || activeCategories[0]?.id || ''

  const amount = parseInt(amountStr, 10) || 0

  const handleNumpadPress = (digit: string) => {
    if (digit === 'del') {
      setAmountStr((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)))
    } else if (digit === '000') {
      if (amountStr === '0') return
      setAmountStr((prev) => (prev.length + 3 > 12 ? prev : prev + '000'))
    } else {
      setAmountStr((prev) => (prev === '0' ? digit : prev.length >= 12 ? prev : prev + digit))
    }
  }

  const handleSave = async () => {
    if (amount <= 0 || !currentWalletId) return
    try {
      await createTx.mutateAsync({
        type: transactionType,
        amount,
        wallet_id: currentWalletId,
        to_wallet_id: null,
        category_id: currentCategoryId || null,
        bill_id: null,
        occurred_on: occurredOn || getJakartaDateStr(new Date()),
        note: note.trim() || null,
        deleted_at: null,
      })
      onClose()
    } catch {
      // handled by hook toast
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={transactionType === 'income' ? 'Catat Pemasukan Cepat' : 'Catat Pengeluaran Cepat'}
      className="max-w-lg mx-auto"
    >
      <div className="flex flex-col gap-2 text-stone-900 dark:text-stone-100">
        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-stone-100 p-1 dark:bg-stone-800">
          {(['expense', 'income'] as const).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => {
                setTransactionType(type)
                setSelectedCategoryId('')
              }}
              className={cn(
                'min-h-[34px] rounded-xl py-1.5 text-xs font-bold transition-colors',
                transactionType === type
                  ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                  : 'text-stone-500 hover:bg-stone-200 dark:hover:bg-stone-700',
              )}
            >
              {type === 'expense' ? 'Pengeluaran' : 'Pemasukan'}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-center py-2 px-4 bg-stone-50 dark:bg-stone-800/60 rounded-2xl border border-stone-200/80 dark:border-white/[0.08]">
          <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100 tabular-nums">
            {formatRupiah(amount)}
          </span>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {activeCategories.map((c) => {
            const isSelected = c.id === currentCategoryId
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCategoryId(c.id)}
                className={cn(
                  'shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold transition-all',
                  isSelected
                    ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 shadow-xs'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700',
                )}
              >
                <span
                  className="w-2 h-2 rounded-full inline-block"
                  style={{ backgroundColor: c.color || '#15803d' }}
                />
                <span>{c.name}</span>
              </button>
            )
          })}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            {activeWallets.length === 0 ? (
              <button
                type="button"
                onClick={() => {
                  onClose()
                  navigate('/finance/wallets')
                }}
                className="w-full h-9 px-2.5 rounded-xl text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 text-left truncate"
              >
                + Tambah Dompet
              </button>
            ) : (
              <select
                aria-label="Sumber Dompet"
                value={currentWalletId}
                onChange={(e) => setSelectedWalletId(e.target.value)}
                className="w-full text-xs font-medium h-9 px-2.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none"
              >
                {activeWallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="relative">
            <Input
              aria-label="Tanggal"
              type="date"
              value={occurredOn}
              onChange={(e) => setOccurredOn(e.target.value)}
              className="h-9 rounded-xl bg-stone-100 dark:bg-stone-800 border-stone-200/80 dark:border-white/[0.08] text-xs px-2.5"
            />
          </div>
        </div>

        <Input
          placeholder="Catatan tambahan (opsional)..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="h-9 rounded-xl bg-stone-100 dark:bg-stone-800 border-stone-200/80 dark:border-white/[0.08] text-xs"
        />

        <div className="grid grid-cols-3 gap-1.5 pt-0.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'del'].map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => handleNumpadPress(key)}
              aria-label={key === 'del' ? 'Hapus digit' : key}
              className={cn(
                'h-9 sm:h-11 flex items-center justify-center rounded-xl text-base font-bold transition active:scale-95',
                key === 'del'
                  ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/50'
                  : 'bg-stone-100 text-stone-800 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700',
              )}
            >
              {key === 'del' ? <Delete size={18} /> : key}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={amount <= 0 || !currentWalletId || createTx.isPending}
          className="w-full rounded-full bg-stone-900 text-white hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-white font-bold h-10 sm:h-11 text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.98] disabled:opacity-40"
        >
          <span>
            {createTx.isPending
              ? 'Menyimpan...'
              : transactionType === 'income'
              ? 'Simpan Pemasukan'
              : 'Simpan Pengeluaran'}
          </span>
          <ArrowRight size={16} />
        </button>
      </div>
    </Sheet>
  )
}
