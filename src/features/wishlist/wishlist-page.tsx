import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useWishlist } from '@/features/wishlist/hooks/use-wishlist'
import { WishlistFormDialog } from '@/features/wishlist/components/wishlist-form-dialog'
import { useUpdateSavingsTarget, useBudgetPeriod } from '@/features/finance/hooks/use-allowance'
import { useWalletBalances } from '@/features/finance/hooks/use-wallets'
import { isSavingsWallet } from '@/features/finance/utils/savings-wallet'
import { suggestMonthlySavingsTarget } from '@/features/wishlist/utils/wishlist'
import { confirmDialog } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/use-toast'
import { Skeleton } from '@/components/ui/skeleton'
import { formatRupiah } from '@/lib/format'
import type { WishlistItem } from '@/types/database'
import {
  LayoutGrid,
  List,
  CheckCircle2,
  ExternalLink,
  Pencil,
  Trash2,
  Target,
  Plus,
} from 'lucide-react'

function isSafeExternalUrl(raw?: string | null): boolean {
  if (!raw) return false
  try {
    const parsed = new URL(raw)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export function WishlistPage() {
  const navigate = useNavigate()
  const { items, isLoading, deleteItem, updateItem } = useWishlist()
  const { data: period } = useBudgetPeriod()
  const { data: walletBalances = [] } = useWalletBalances()
  const updateSavingsTarget = useUpdateSavingsTarget()

  const savingsWalletBalance =
    walletBalances.find((w) => isSavingsWallet(w))?.balance ?? 0

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [activeTab, setActiveTab] = useState<'active' | 'achieved'>('active')
  const [formOpen, setFormOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<WishlistItem | null>(null)
  const [targetSetSuccess, setTargetSetSuccess] = useState<string | null>(null)

  const filteredItems = useMemo(() => {
    if (activeTab === 'achieved') {
      return items.filter((it) => it.status === 'tercapai')
    }
    return items.filter((it) => it.status !== 'tercapai')
  }, [items, activeTab])

  const handleDeleteItem = async (item: WishlistItem) => {
    const ok = await confirmDialog({
      title: 'Hapus Target Impian',
      description: `Yakin ingin menghapus "${item.name}"?`,
      confirmText: 'Hapus Target',
      cancelText: 'Batal',
      variant: 'destructive',
    })
    if (!ok) return
    try {
      await deleteItem.mutateAsync(item.id)
    } catch {
      // handled by hook toast
    }
  }

  const handleToggleAchieved = async (item: WishlistItem) => {
    const markDone = item.status !== 'tercapai'
    try {
      await updateItem.mutateAsync({
        id: item.id,
        data: {
          status: markDone ? 'tercapai' : 'menabung',
          achieved_at: markDone ? new Date().toISOString() : null,
        },
      })
    } catch {
      // handled by hook toast
    }
  }

  const handleSetAsPeriodTarget = async (item: WishlistItem, savedAmount: number) => {
    if (!period) {
      toast({
        title: 'Periode budget belum diatur',
        description: 'Aktifkan periode budget terlebih dahulu di Pengaturan Keuangan.',
        variant: 'warning',
      })
      navigate('/finance/settings')
      return
    }
    const targetContribution = suggestMonthlySavingsTarget(item.target_price, savedAmount, 3)
    try {
      await updateSavingsTarget.mutateAsync({
        periodId: period.id,
        amount: targetContribution,
      })
      setTargetSetSuccess(item.id)
      setTimeout(() => setTargetSetSuccess(null), 3000)
    } catch {
      // handled by hook toast
    }
  }

  return (
    <div className="space-y-6 pb-8 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100">
            Wishlist & Vision Board
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-1">
            Simpan target impian, catat progres tabungan, dan hubungkan dengan target bulanan.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start flex-wrap">
          <div className="flex items-center p-1 rounded-full bg-stone-200/70 dark:bg-[#141414] border border-transparent dark:border-white/[0.08]">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-[#202020] text-stone-900 dark:text-stone-100 shadow-xs'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
              title="Tampilan Board"
            >
              <LayoutGrid size={15} />
              <span className="hidden sm:inline">Board</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-[#202020] text-stone-900 dark:text-stone-100 shadow-xs'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
              title="Tampilan Daftar"
            >
              <List size={15} />
              <span className="hidden sm:inline">Daftar</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingItem(null)
              setFormOpen(true)
            }}
            className="lisso-btn-black text-xs gap-1.5"
          >
            <Plus size={15} />
            <span>Tambah Impian</span>
          </button>
        </div>
      </div>

      {/* Tabs Filter & Auto Savings Info */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200/60 dark:border-white/[0.06] pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('active')}
            className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-extrabold transition-all ${
              activeTab === 'active'
                ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                : 'text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
            }`}
          >
            Sedang Ditabung
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('achieved')}
            className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-extrabold transition-all ${
              activeTab === 'achieved'
                ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                : 'text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
            }`}
          >
            Tercapai (Arsip)
          </button>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/50 text-xs">
          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
            Dompet Tabungan:
          </span>
          <span className="font-extrabold text-emerald-800 dark:text-emerald-300 tabular-nums">
            {formatRupiah(savingsWalletBalance)}
          </span>
          <span className="hidden md:inline text-[11px] text-emerald-700/80 dark:text-emerald-400/80">
            · Terisi otomatis tiap tgl 1
          </span>
        </div>
      </div>

      {/* Loading / Empty / Content */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Skeleton className="h-80 rounded-[24px]" />
          <Skeleton className="h-80 rounded-[24px]" />
          <Skeleton className="h-80 rounded-[24px]" />
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="lisso-card p-10 text-center flex flex-col items-center justify-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-stone-100 dark:bg-white/[0.06] flex items-center justify-center text-stone-400">
            <Target size={22} />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-extrabold text-stone-900 dark:text-stone-100">
              {activeTab === 'active'
                ? 'Belum ada target impian aktif'
                : 'Belum ada target yang tercapai'}
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400 max-w-sm mx-auto">
              {activeTab === 'active'
                ? 'Tambahkan barang atau tujuan impianmu untuk mulai melacak progres tabungan.'
                : 'Target yang sudah mencapai 100% atau ditandai selesai akan muncul di sini.'}
            </p>
          </div>
          {activeTab === 'active' && (
            <button
              type="button"
              onClick={() => {
                setEditingItem(null)
                setFormOpen(true)
              }}
              className="lisso-btn-black text-xs mt-1"
            >
              Tambah Target Pertama
            </button>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {filteredItems.map((item) => {
            const contributions = item.contributions ?? []
            const savedAmount = contributions.reduce((acc, c) => acc + (c.amount ?? 0), 0)
            const pct = Math.min(100, Math.round((savedAmount / (item.target_price || 1)) * 100))
            const isTargetSet = targetSetSuccess === item.id
            const safeUrl = isSafeExternalUrl(item.url) ? item.url : null

            return (
              <div
                key={item.id}
                className="lisso-card overflow-hidden flex flex-col justify-between group hover:border-stone-300 dark:hover:border-stone-700 transition-all"
              >
                <div className="h-44 sm:h-48 w-full bg-stone-100 dark:bg-[#181818] relative overflow-hidden">
                  {item.image_path ? (
                    <img
                      src={item.image_path}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex flex-col items-center justify-center gap-1.5 text-stone-400 text-xs font-bold">
                      <Target size={24} />
                      <span>Tanpa Gambar</span>
                    </div>
                  )}

                  <span className="absolute top-3 right-3 lisso-pill-green shadow-sm">
                    Prioritas {item.priority}
                  </span>
                </div>

                <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <h3 className="text-base font-extrabold text-stone-900 dark:text-stone-100 line-clamp-1">
                      {item.name}
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      Target:{' '}
                      <span className="font-bold text-stone-800 dark:text-stone-200">
                        {formatRupiah(item.target_price)}
                      </span>
                    </p>
                    {item.note && (
                      <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-2 mt-1">
                        {item.note}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <div className="w-full bg-stone-200/80 dark:bg-stone-800 rounded-full h-2.5 overflow-hidden">
                      <div
                        className="bg-[#59715A] h-2.5 rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap justify-between gap-1 text-xs font-semibold">
                      <span className="text-[#3F6244] dark:text-[#B5D8B8]">
                        {formatRupiah(savedAmount)} ({pct}%)
                      </span>
                      <span className="text-stone-500 dark:text-stone-400">
                        Kurang: {formatRupiah(Math.max(0, item.target_price - savedAmount))}
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-stone-100 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                    {item.status !== 'tercapai' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSetAsPeriodTarget(item, savedAmount)}
                          disabled={updateSavingsTarget.isPending}
                          className="lisso-btn-secondary text-xs px-3 py-1.5 min-h-[36px]"
                          title="Jadikan acuan target tabungan bulanan"
                        >
                          {isTargetSet ? '✓ Terhubung' : 'Jadikan Target'}
                        </button>
                      </div>
                    ) : (
                      <span className="lisso-pill-green text-xs">Target Tercapai!</span>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleAchieved(item)}
                        className="h-9 w-9 rounded-full hover:bg-emerald-50 dark:hover:bg-emerald-950/30 flex items-center justify-center text-stone-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                        title={
                          item.status === 'tercapai' ? 'Aktifkan kembali' : 'Tandai sudah tercapai'
                        }
                      >
                        <CheckCircle2 size={15} />
                      </button>
                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-9 w-9 rounded-full hover:bg-stone-100 dark:hover:bg-[#181818] flex items-center justify-center text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 transition-colors"
                          title="Buka tautan produk"
                        >
                          <ExternalLink size={14} />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingItem(item)
                          setFormOpen(true)
                        }}
                        className="h-9 w-9 rounded-full hover:bg-stone-100 dark:hover:bg-[#181818] flex items-center justify-center text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 transition-colors"
                        title="Ubah impian"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item)}
                        className="h-9 w-9 rounded-full hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                        title="Hapus target"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const contributions = item.contributions ?? []
            const savedAmount = contributions.reduce((acc, c) => acc + (c.amount ?? 0), 0)
            const pct = Math.min(100, Math.round((savedAmount / (item.target_price || 1)) * 100))

            return (
              <div
                key={item.id}
                className="lisso-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-stone-900 dark:text-stone-100 truncate">
                    {item.name}
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    Target: {formatRupiah(item.target_price)} • Terkumpul: {formatRupiah(savedAmount)} ({pct}%)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {item.status !== 'tercapai' && (
                    <button
                      type="button"
                      onClick={() => handleSetAsPeriodTarget(item, savedAmount)}
                      disabled={updateSavingsTarget.isPending}
                      className="lisso-btn-secondary text-xs px-3.5 py-1.5 min-h-[36px]"
                    >
                      {targetSetSuccess === item.id ? '✓ Terhubung' : 'Jadikan Target'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleToggleAchieved(item)}
                    className="h-9 w-9 rounded-full hover:bg-emerald-50 dark:hover:bg-emerald-950/30 flex items-center justify-center text-stone-400 hover:text-emerald-600 transition-colors"
                    title={item.status === 'tercapai' ? 'Aktifkan kembali' : 'Tandai tercapai'}
                  >
                    <CheckCircle2 size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingItem(item)
                      setFormOpen(true)
                    }}
                    className="h-9 w-9 rounded-full hover:bg-stone-100 dark:hover:bg-[#181818] flex items-center justify-center text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 transition-colors"
                    title="Ubah impian"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteItem(item)}
                    className="h-9 w-9 rounded-full hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                    title="Hapus target"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <WishlistFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        initialItem={editingItem}
      />
    </div>
  )
}
