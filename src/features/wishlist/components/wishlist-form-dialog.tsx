import { useState, useEffect } from 'react'
import { useWishlist } from '@/features/wishlist/hooks/use-wishlist'
import type { WishlistItem } from '@/types/database'
import { confirmDialog } from '@/components/ui/confirm-dialog'
import { CurrencyInput } from '@/components/ui/currency-input'
import { X } from 'lucide-react'

interface WishlistFormDialogProps {
  open: boolean
  onClose: () => void
  initialItem?: WishlistItem | null
}

export function WishlistFormDialog({ open, onClose, initialItem }: WishlistFormDialogProps) {
  const [name, setName] = useState('')
  const [targetPrice, setTargetPrice] = useState('')
  const [imagePath, setImagePath] = useState('')
  const [url, setUrl] = useState('')
  const [priority, setPriority] = useState('3')
  const [note, setNote] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const { createItem, updateItem, deleteItem } = useWishlist()

  useEffect(() => {
    if (initialItem) {
      setName(initialItem.name)
      setTargetPrice(initialItem.target_price.toString())
      setImagePath(initialItem.image_path ?? '')
      setUrl(initialItem.url ?? '')
      setPriority(initialItem.priority.toString())
      setNote(initialItem.note ?? '')
    } else {
      setName('')
      setTargetPrice('')
      setImagePath('')
      setUrl('')
      setPriority('3')
      setNote('')
    }
    setFormError(null)
  }, [initialItem, open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  const handleDelete = async () => {
    if (!initialItem) return
    const ok = await confirmDialog({
      title: 'Hapus Target Impian',
      description: `Yakin ingin menghapus "${initialItem.name}"?`,
      confirmText: 'Hapus Target',
      cancelText: 'Batal',
      variant: 'destructive',
    })
    if (!ok) return
    try {
      await deleteItem.mutateAsync(initialItem.id)
      onClose()
    } catch {
      // handled by hook toast
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    const priceNum = parseInt(targetPrice, 10)
    if (!name.trim()) {
      setFormError('Nama target impian wajib diisi.')
      return
    }
    if (Number.isNaN(priceNum) || priceNum < 1000) {
      setFormError('Harga target minimal Rp 1.000.')
      return
    }

    try {
      if (initialItem) {
        const ok = await confirmDialog({
          title: 'Simpan Perubahan Impian',
          description: `Simpan pembaruan untuk "${name.trim()}"?`,
          confirmText: 'Simpan',
          variant: 'default',
        })
        if (!ok) return
        await updateItem.mutateAsync({
          id: initialItem.id,
          data: {
            name: name.trim(),
            target_price: priceNum,
            image_path: imagePath.trim() || null,
            url: url.trim() || null,
            priority: parseInt(priority, 10) || 3,
            note: note.trim() || null,
          },
        })
      } else {
        await createItem.mutateAsync({
          name: name.trim(),
          target_price: priceNum,
          image_path: imagePath.trim() || null,
          url: url.trim() || null,
          priority: parseInt(priority, 10) || 3,
          status: 'menabung',
          note: note.trim() || null,
        })
      }
      onClose()
    } catch {
      // handled by hook toast
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-950/45 backdrop-blur-md animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="lisso-card w-full max-w-md max-h-[90dvh] overflow-y-auto no-scrollbar p-5 sm:p-6 flex flex-col gap-5 shadow-2xl relative">
        <div className="flex items-center justify-between border-b border-stone-100 dark:border-white/[0.08] pb-3">
          <h3 className="text-base font-extrabold text-stone-900 dark:text-stone-100">
            {initialItem ? 'Ubah Target Impian' : 'Tambah Target Impian'}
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
              Nama Barang / Impian
            </label>
            <input
              type="text"
              required
              placeholder="Contoh: MacBook Pro, Liburan Bali"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full text-base sm:text-xs font-semibold h-11 px-3.5 rounded-2xl bg-stone-100 dark:bg-[#141414] text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="wishlist-target-price" className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
              Harga Target (Rp)
            </label>
            <CurrencyInput
              id="wishlist-target-price"
              placeholder="15.000.000"
              value={Number(targetPrice) || 0}
              onValueChange={(val) => setTargetPrice(val > 0 ? String(val) : '')}
              className="text-base sm:text-xs font-semibold h-11 rounded-2xl bg-stone-100 dark:bg-[#141414] border-stone-200/80 dark:border-white/[0.08]"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
              URL Gambar (Opsional)
            </label>
            <input
              type="url"
              placeholder="https://images.unsplash.com/..."
              value={imagePath}
              onChange={(e) => setImagePath(e.target.value)}
              className="w-full text-base sm:text-xs font-medium h-11 px-3.5 rounded-2xl bg-stone-100 dark:bg-[#141414] text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
                Tautan Produk (Opsional)
              </label>
              <input
                type="url"
                placeholder="https://tokopedia.com/..."
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="w-full text-base sm:text-xs font-medium h-11 px-3.5 rounded-2xl bg-stone-100 dark:bg-[#141414] text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
                Tingkat Prioritas (1–5)
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full text-base sm:text-xs font-semibold h-11 px-3.5 rounded-2xl bg-stone-100 dark:bg-[#141414] text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none"
              >
                <option value="5">Tertinggi (5)</option>
                <option value="4">Tinggi (4)</option>
                <option value="3">Normal (3)</option>
                <option value="2">Rendah (2)</option>
                <option value="1">Koleksi (1)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
              Catatan / Motivasi
            </label>
            <textarea
              rows={2}
              placeholder="Kenapa target ini penting buatmu..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full text-base sm:text-xs font-medium p-3 rounded-2xl bg-stone-100 dark:bg-[#141414] text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none resize-none"
            />
          </div>

          {formError && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{formError}</p>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 dark:border-white/[0.08]">
            {initialItem ? (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleteItem.isPending}
                className="min-h-[40px] px-3.5 py-2 rounded-full text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30 transition-colors"
              >
                {deleteItem.isPending ? 'Menghapus...' : 'Hapus'}
              </button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="lisso-btn-secondary text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={createItem.isPending || updateItem.isPending}
                className="lisso-btn-black text-xs"
              >
                {createItem.isPending || updateItem.isPending ? 'Menyimpan...' : 'Simpan Target'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
