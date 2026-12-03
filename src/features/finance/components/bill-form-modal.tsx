import { useState, useEffect } from 'react'
import { useCategories } from '@/features/finance/hooks/use-categories'
import { useCreateBill, useUpdateBill } from '@/features/finance/hooks/use-bills'
import type { Bill } from '@/types/database'
import { confirmDialog } from '@/components/ui/confirm-dialog'
import { CurrencyInput } from '@/components/ui/currency-input'
import { X } from 'lucide-react'

interface BillFormModalProps {
  open: boolean
  onClose: () => void
  initialData?: Bill | null
}

export function BillFormModal({ open, onClose, initialData }: BillFormModalProps) {
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [dueDay, setDueDay] = useState('1')
  const [categoryId, setCategoryId] = useState('')
  const [recurrence, setRecurrence] = useState<'monthly' | 'none'>('monthly')
  const [formError, setFormError] = useState<string | null>(null)

  const { data: categories = [] } = useCategories('expense')
  const createBill = useCreateBill()
  const updateBill = useUpdateBill()

  useEffect(() => {
    if (!open) return
    setFormError(null)
    if (initialData) {
      setName(initialData.name)
      setAmount(initialData.amount.toString())
      setDueDay(initialData.due_day?.toString() ?? '1')
      setCategoryId(initialData.category_id ?? '')
      setRecurrence(initialData.recurrence as 'monthly' | 'none')
    } else {
      setName('')
      setAmount('')
      setDueDay('1')
      setCategoryId('')
      setRecurrence('monthly')
    }
  }, [initialData, open])

  useEffect(() => {
    if (open && !initialData && !categoryId && categories.length > 0) {
      setCategoryId(categories[0].id)
    }
  }, [open, initialData, categoryId, categories])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    const trimmedName = name.trim()
    const numAmount = parseInt(amount, 10)
    const numDay = parseInt(dueDay, 10)

    if (!trimmedName) {
      setFormError('Nama tagihan wajib diisi.')
      return
    }
    if (Number.isNaN(numAmount) || numAmount < 1000) {
      setFormError('Nominal tagihan minimal Rp 1.000.')
      return
    }
    if (Number.isNaN(numDay) || numDay < 1 || numDay > 28) {
      setFormError('Tanggal jatuh tempo harus antara 1 sampai 28.')
      return
    }

    try {
      if (initialData) {
        const ok = await confirmDialog({
          title: 'Simpan Perubahan Tagihan',
          description: `Simpan pembaruan untuk tagihan "${trimmedName}"?`,
          confirmText: 'Simpan',
          variant: 'default',
        })
        if (!ok) return
        await updateBill.mutateAsync({
          id: initialData.id,
          data: {
            name: trimmedName,
            amount: numAmount,
            due_day: numDay,
            category_id: categoryId || null,
            recurrence,
          },
        })
      } else {
        await createBill.mutateAsync({
          name: trimmedName,
          amount: numAmount,
          due_day: numDay,
          category_id: categoryId || null,
          recurrence,
          is_active: true,
        })
      }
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
      <div className="lisso-card w-full max-w-md max-h-[90dvh] overflow-y-auto no-scrollbar p-5 sm:p-6 flex flex-col gap-5 shadow-2xl relative">
        <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3">
          <h3 className="text-base font-extrabold text-stone-900 dark:text-stone-100">
            {initialData ? 'Ubah Tagihan Tetap' : 'Tambah Tagihan Tetap'}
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
              Nama Tagihan
            </label>
            <input
              type="text"
              required
              placeholder="Contoh: WiFi Rumah, Listrik PLN, Sewa Kos"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full text-base sm:text-xs font-medium h-11 px-3.5 rounded-2xl bg-stone-100 dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="bill-amount" className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
              Nominal (Rp)
            </label>
            <CurrencyInput
              id="bill-amount"
              placeholder="350.000"
              value={Number(amount) || 0}
              onValueChange={(val) => setAmount(val > 0 ? String(val) : '')}
              className="text-base sm:text-xs font-medium h-11 rounded-2xl bg-stone-100 dark:bg-stone-800 border-stone-200/80 dark:border-white/[0.08]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
                Jatuh Tempo (Tgl 1–28)
              </label>
              <input
                type="number"
                required
                min={1}
                max={28}
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                className="w-full text-base sm:text-xs font-medium h-11 px-3.5 rounded-2xl bg-stone-100 dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
                Frekuensi
              </label>
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as 'monthly' | 'none')}
                className="w-full text-base sm:text-xs font-medium h-11 px-3.5 rounded-2xl bg-stone-100 dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none"
              >
                <option value="monthly">Bulanan</option>
                <option value="none">Sekali</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
              Kategori
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full text-base sm:text-xs font-medium h-11 px-3.5 rounded-2xl bg-stone-100 dark:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none"
            >
              <option value="">Pilih Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {formError && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{formError}</p>
          )}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button type="button" onClick={onClose} className="lisso-btn-secondary text-xs">
              Batal
            </button>
            <button
              type="submit"
              disabled={createBill.isPending || updateBill.isPending}
              className="lisso-btn-black text-xs"
            >
              {createBill.isPending || updateBill.isPending ? 'Menyimpan...' : 'Simpan Tagihan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
