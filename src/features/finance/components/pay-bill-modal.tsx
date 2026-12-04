import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useWallets } from '@/features/finance/hooks/use-wallets'
import { usePayBill } from '@/features/finance/hooks/use-bills'
import { formatRupiah } from '@/lib/format'
import { isSavingsWallet } from '@/features/finance/utils/savings-wallet'
import type { Bill } from '@/types/database'
import { X, Check, AlertCircle } from 'lucide-react'

interface PayBillModalProps {
  open: boolean
  onClose: () => void
  bill: Bill | null
}

export function PayBillModal({ open, onClose, bill }: PayBillModalProps) {
  const navigate = useNavigate()
  const { data: wallets = [] } = useWallets()
  const payBill = usePayBill()
  const [selectedWalletId, setSelectedWalletId] = useState('')

  useEffect(() => {
    if (open) {
      setSelectedWalletId('')
    }
  }, [open, bill?.id])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open || !bill) return null

  const activeWallets = wallets.filter((w) => !w.is_archived && !isSavingsWallet(w))
  const currentWalletId = selectedWalletId || activeWallets[0]?.id || ''

  const handleConfirmPay = async () => {
    if (!currentWalletId) return
    try {
      await payBill.mutateAsync({
        billId: bill.id,
        walletId: currentWalletId,
        amount: bill.amount,
      })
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
        <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3">
          <h3 className="text-base font-extrabold text-stone-900 dark:text-stone-100">
            Bayar Tagihan
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="h-9 w-9 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center justify-center text-stone-400"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4 rounded-2xl bg-stone-50 dark:bg-stone-800/50 space-y-1 text-center">
          <p className="text-xs text-stone-500 dark:text-stone-400 font-medium">{bill.name}</p>
          <p className="text-2xl font-extrabold text-stone-900 dark:text-stone-100 tabular-nums">
            {formatRupiah(bill.amount)}
          </p>
          <p className="text-[11px] text-stone-400">
            Jatuh tempo setiap tanggal {bill.due_day ?? '-'}
          </p>
        </div>

        {activeWallets.length === 0 ? (
          <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 text-xs text-amber-800 dark:text-amber-300 space-y-2">
            <div className="flex items-center gap-2 font-bold">
              <AlertCircle size={15} />
              <span>Belum ada dompet aktif</span>
            </div>
            <p>Buat dompet terlebih dahulu sebelum mencatat pembayaran tagihan.</p>
            <button
              type="button"
              onClick={() => {
                onClose()
                navigate('/finance/wallets')
              }}
              className="font-bold underline"
            >
              Kelola Dompet →
            </button>
          </div>
        ) : (
          <div>
            <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
              Bayar Dari Dompet
            </label>
            <select
              value={currentWalletId}
              onChange={(e) => setSelectedWalletId(e.target.value)}
              className="w-full text-base sm:text-xs font-semibold h-11 px-3.5 rounded-2xl bg-stone-100 dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none"
            >
              {activeWallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.type === 'cash' ? 'Tunai' : w.type === 'bank' ? 'Bank' : 'E-Wallet'})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="pt-2 flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="lisso-btn-secondary text-xs">
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirmPay}
            disabled={!currentWalletId || payBill.isPending}
            className="lisso-btn-black text-xs gap-1.5"
          >
            <Check size={14} />
            <span>{payBill.isPending ? 'Memproses...' : 'Konfirmasi Bayar'}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
