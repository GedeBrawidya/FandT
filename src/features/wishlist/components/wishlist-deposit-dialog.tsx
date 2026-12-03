import { useState, useEffect } from 'react'
import { useWishlist } from '@/features/wishlist/hooks/use-wishlist'
import { formatRupiah } from '@/lib/format'
import { CurrencyInput } from '@/components/ui/currency-input'
import type { WishlistItem } from '@/types/database'
import { X } from 'lucide-react'

interface WishlistDepositDialogProps {
  open: boolean
  onClose: () => void
  item: WishlistItem | null
}

export function WishlistDepositDialog({ open, onClose, item }: WishlistDepositDialogProps) {
  const [amount, setAmount] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const { addDeposit } = useWishlist()

  useEffect(() => {
    if (open) {
      setAmount('')
      setFormError(null)
    }
  }, [open, item?.id])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open || !item) return null

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    const num = parseInt(amount, 10)
    if (Number.isNaN(num) || num < 1000) {
      setFormError('Nominal setoran minimal Rp 1.000.')
      return
    }

    try {
      await addDeposit.mutateAsync({
        itemId: item.id,
        amount: num,
      })
      setAmount('')
      onClose()
    } catch {
      // handled by hook toast
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/45 backdrop-blur-md animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="lisso-card w-full max-w-sm max-h-[90dvh] overflow-y-auto no-scrollbar p-5 sm:p-6 flex flex-col gap-5 shadow-2xl relative">
        <div className="flex items-center justify-between border-b border-stone-100 dark:border-white/[0.08] pb-3">
          <h3 className="text-base font-extrabold text-stone-900 dark:text-stone-100">
            Catat Setoran Tabungan
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="h-9 w-9 rounded-full hover:bg-stone-100 dark:hover:bg-[#181818] flex items-center justify-center text-stone-400 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4 rounded-2xl bg-stone-50 dark:bg-[#181818] space-y-1 text-center">
          <p className="text-xs text-stone-500 dark:text-stone-400 font-medium">{item.name}</p>
          <p className="text-xl font-extrabold text-stone-900 dark:text-stone-100 tabular-nums">
            Target: {formatRupiah(item.target_price)}
          </p>
        </div>

        <form onSubmit={handleDeposit} className="space-y-4">
          <div>
            <label htmlFor="wishlist-deposit-amount" className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
              Nominal Setoran (Rp)
            </label>
            <CurrencyInput
              id="wishlist-deposit-amount"
              placeholder="500.000"
              value={Number(amount) || 0}
              onValueChange={(val) => setAmount(val > 0 ? String(val) : '')}
              className="text-base sm:text-xs font-semibold h-11 rounded-2xl bg-stone-100 dark:bg-[#141414] border-stone-200/80 dark:border-white/[0.08]"
            />
          </div>

          {formError && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{formError}</p>
          )}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="lisso-btn-secondary text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={addDeposit.isPending}
              className="lisso-btn-black text-xs gap-1"
            >
              <span>{addDeposit.isPending ? 'Menyimpan...' : 'Simpan Setoran'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
