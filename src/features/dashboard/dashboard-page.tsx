import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { id as idLocale } from 'date-fns/locale'
import { useAuth } from '@/app/auth'
import { useDailyAllowance } from '@/features/finance/hooks/use-allowance'
import { useWalletBalances } from '@/features/finance/hooks/use-wallets'
import { useBills } from '@/features/finance/hooks/use-bills'
import { useTasks, useToggleTaskStatus } from '@/features/tasks/hooks/use-tasks'
import { useWishlist } from '@/features/wishlist/hooks/use-wishlist'
import { useNotes } from '@/features/notes/hooks/use-notes'
import { formatRupiah } from '@/lib/format'
import { QuickAddSheet } from '@/features/finance/components/quick-add-sheet'
import { TaskFormDialog } from '@/features/tasks/components/task-form-dialog'
import { WishlistFormDialog } from '@/features/wishlist/components/wishlist-form-dialog'
import { NoteModal } from '@/features/notes/components/note-modal'
import { EventFormModal } from '@/features/calendar/components/event-form-modal'
import { Skeleton } from '@/components/ui/skeleton'
import type { NoteDoc } from '@/lib/mock-storage'
import {
  ArrowRight,
  Circle,
  CheckSquare,
  Calendar,
  Target,
  StickyNote,
  ChevronRight,
} from 'lucide-react'

const priorityLabel = { high: 'Tinggi', med: 'Sedang', low: 'Rendah' } as const

function dateLabel(value: string | null) {
  if (!value) return 'Tanpa tenggat'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Tanpa tenggat'
    : new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Jakarta',
      }).format(date)
}

export function DashboardPage() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const [taskDialogOpen, setTaskDialogOpen] = useState(false)
  const [eventModalOpen, setEventModalOpen] = useState(false)
  const [wishlistDialogOpen, setWishlistDialogOpen] = useState(false)
  const [noteModalOpen, setNoteModalOpen] = useState(false)

  const { data: allowance, isLoading: loadingAllowance } = useDailyAllowance()
  const { data: walletBalances = [], isLoading: loadingWallets } = useWalletBalances()
  const { data: bills = [], isLoading: loadingBills } = useBills()
  const { data: tasks = [], isLoading: loadingTasks } = useTasks()
  const { items: wishlist, isLoading: loadingWishlist } = useWishlist()
  const { notes = [], isLoading: loadingNotes, saveNote } = useNotes()
  const toggleTask = useToggleTaskStatus()

  const userName =
    session?.user?.user_metadata?.full_name?.split(' ')[0] ??
    session?.user?.email?.split('@')[0] ??
    'Pengguna'
  const totalBalance = walletBalances.reduce((sum, wallet) => sum + (wallet.balance || 0), 0)
  const todayTasks = tasks.filter((task) => task.status !== 'done').slice(0, 3)
  const upcomingBills = bills.filter((bill) => bill.is_active).slice(0, 2)
  const activeWish = wishlist.find((item) => item.status !== 'tercapai')
  const savedWish =
    activeWish?.contributions?.reduce((sum, contribution) => sum + contribution.amount, 0) ?? 0
  const wishProgress = activeWish
    ? Math.min(100, Math.round((savedWish / Math.max(activeWish.target_price, 1)) * 100))
    : 0
  const budgetLeft = allowance?.sisa_hari_ini ?? 0
  const budgetCap = allowance?.jatah_harian ?? 0
  const budgetUsed = allowance?.terpakai_hari_ini ?? 0
  const budgetProgress =
    budgetCap > 0 ? Math.min(100, Math.max(0, (budgetLeft / budgetCap) * 100)) : 0

  const activeMonthYear = format(new Date(), 'MMMM yyyy', { locale: idLocale })

  useEffect(() => {
    const lockScroll = () => {
      if (window.innerWidth >= 1024 && window.innerHeight >= 740) {
        document.documentElement.style.overflow = 'hidden'
        document.documentElement.style.height = '100%'
        document.body.style.overflow = 'hidden'
        document.body.style.height = '100%'
      } else {
        document.documentElement.style.overflow = ''
        document.documentElement.style.height = ''
        document.body.style.overflow = ''
        document.body.style.height = ''
      }
    }
    lockScroll()
    window.addEventListener('resize', lockScroll)
    return () => {
      window.removeEventListener('resize', lockScroll)
      document.documentElement.style.overflow = ''
      document.documentElement.style.height = ''
      document.body.style.overflow = ''
      document.body.style.height = ''
    }
  }, [])

  const handleSaveNote = async (data: Partial<NoteDoc> & { title: string; content: string }) => {
    try {
      await saveNote(data)
      setNoteModalOpen(false)
    } catch {
      // handled by mutation toast
    }
  }

  return (
    <div className="dashboard-screen flex-1 min-h-0 flex flex-col animate-in fade-in duration-300">
      <section className="dashboard-intro">
        <div className="min-w-0 flex-1">
          <p className="eyebrow">Ringkasan hari ini</p>
          <h1 className="truncate">Halo, {userName}</h1>
        </div>
        <div className="dashboard-actions">
          <button
            type="button"
            onClick={() => navigate('/finance/settings')}
            className="dashboard-period capitalize"
            title="Pengaturan periode budget"
          >
            {activeMonthYear}
          </button>
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className="lisso-btn-black dashboard-add"
          >
            Catat transaksi
          </button>
        </div>
      </section>

      <section className="dashboard-grid" aria-label="Ringkasan dashboard">
        <aside className="dashboard-rail dashboard-left-rail">
          {/* Jatah Harian */}
          <article className="dashboard-card dashboard-budget">
            <div className="card-kicker">
              <span>Jatah harian</span>
              {allowance ? (
                <span className={budgetLeft >= 0 ? 'status-good' : 'status-danger'}>
                  {budgetLeft >= 0 ? 'Aman' : 'Melebihi batas'}
                </span>
              ) : (
                <button type="button" onClick={() => navigate('/finance/settings')}>
                  Atur periode
                </button>
              )}
            </div>
            {loadingAllowance ? (
              <div className="mt-2 space-y-2">
                <Skeleton className="h-7 w-32" />
                <Skeleton className="h-3 w-40" />
              </div>
            ) : (
              <>
                <p
                  className={`dashboard-amount ${
                    budgetLeft < 0 ? 'text-rose-600 dark:text-rose-400' : ''
                  }`}
                >
                  {formatRupiah(budgetLeft)}
                </p>
                <p className="card-copy">
                  {allowance
                    ? `Terpakai ${formatRupiah(budgetUsed)} dari ${formatRupiah(budgetCap)}`
                    : 'Aktifkan periode budget agar jatah harian terhitung.'}
                </p>
                <div className="dashboard-meter">
                  <i style={{ width: `${budgetProgress}%` }} />
                </div>
                <button
                  type="button"
                  onClick={() => (allowance ? setQuickAddOpen(true) : navigate('/finance/settings'))}
                  className="dashboard-link"
                >
                  {allowance ? 'Catat pengeluaran' : 'Mulai atur periode'} <ArrowRight size={14} />
                </button>
              </>
            )}
          </article>

          {/* Total Saldo */}
          <article className="dashboard-card dashboard-balance">
            <div className="card-kicker">
              <span>Total saldo</span>
              <button type="button" onClick={() => navigate('/finance/wallets')}>
                Kelola dompet
              </button>
            </div>
            {loadingWallets ? (
              <div className="mt-2 space-y-2">
                <Skeleton className="h-7 w-32" />
                <Skeleton className="h-3 w-44" />
              </div>
            ) : (
              <>
                <p className="dashboard-amount">{formatRupiah(totalBalance)}</p>
                <p className="card-copy">
                  {walletBalances.length} dompet aktif · sisa budget{' '}
                  {formatRupiah(allowance?.sisa_budget ?? 0)}
                </p>
                <div className="wallet-list-mini">
                  {walletBalances.slice(0, 3).map((wallet) => (
                    <span key={wallet.wallet_id}>
                      <span className="truncate">{wallet.name}</span>
                      <b>{formatRupiah(wallet.balance)}</b>
                    </span>
                  ))}
                </div>
              </>
            )}
          </article>

          {/* Target Impian */}
          <article className="dashboard-card dashboard-wishlist">
            <div className="card-kicker">
              <span>Target impian</span>
              <button type="button" onClick={() => navigate('/wishlist')}>
                Lihat wishlist
              </button>
            </div>
            {loadingWishlist ? (
              <div className="mt-2 space-y-2">
                <Skeleton className="h-5 w-36" />
                <Skeleton className="h-3 w-28" />
              </div>
            ) : activeWish ? (
              <>
                <h2>{activeWish.name}</h2>
                <p className="card-copy">
                  {formatRupiah(savedWish)} dari {formatRupiah(activeWish.target_price)}
                </p>
                <div className="dashboard-meter">
                  <i style={{ width: `${wishProgress}%` }} />
                </div>
                <p className="progress-copy">{wishProgress}% terkumpul</p>
              </>
            ) : (
              <div className="empty-mini">
                <p>Belum ada target impian aktif.</p>
                <button type="button" onClick={() => navigate('/wishlist')}>
                  Tambah target
                </button>
              </div>
            )}
          </article>
        </aside>

        <section className="dashboard-middle-rail" aria-label="Agenda dan tugas">
          <div className="dashboard-column-title">
            <span>Agenda hari ini</span>
            <button type="button" onClick={() => navigate('/calendar')}>
              Lihat kalender <ArrowRight size={13} />
            </button>
          </div>

          {/* Tugas Berikutnya */}
          <article className="dashboard-card dashboard-tasks">
            <div className="card-kicker">
              <span>Tugas berikutnya</span>
              <button type="button" onClick={() => navigate('/tasks')}>
                Lihat semua
              </button>
            </div>
            <div className="dashboard-list">
              {loadingTasks ? (
                <div className="space-y-2 mt-1">
                  <Skeleton className="h-10 w-full rounded-xl" />
                  <Skeleton className="h-10 w-full rounded-xl" />
                </div>
              ) : todayTasks.length ? (
                todayTasks.map((task) => (
                  <div key={task.id} className="task-row">
                    <button
                      type="button"
                      aria-label={`Tandai ${task.title} selesai`}
                      onClick={() => toggleTask.mutate({ id: task.id, status: 'done' })}
                    >
                      <Circle size={17} />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/tasks/${task.id}`)}
                      className="task-title"
                    >
                      <b>{task.title}</b>
                      <small>{dateLabel(task.due_at)}</small>
                    </button>
                    <span className={`priority priority-${task.priority}`}>
                      {priorityLabel[task.priority]}
                    </span>
                  </div>
                ))
              ) : (
                <div className="empty-mini">
                  <p>Belum ada tugas aktif.</p>
                  <button type="button" onClick={() => setTaskDialogOpen(true)}>
                    Tambah tugas
                  </button>
                </div>
              )}
            </div>
          </article>

          {/* Tagihan Aktif */}
          <article className="dashboard-card dashboard-bills">
            <div className="card-kicker">
              <span>Tagihan aktif</span>
              <button type="button" onClick={() => navigate('/finance/bills')}>
                Kelola tagihan
              </button>
            </div>
            <div className="dashboard-list">
              {loadingBills ? (
                <div className="space-y-2 mt-1">
                  <Skeleton className="h-10 w-full rounded-xl" />
                  <Skeleton className="h-10 w-full rounded-xl" />
                </div>
              ) : upcomingBills.length ? (
                upcomingBills.map((bill) => (
                  <button
                    key={bill.id}
                    type="button"
                    onClick={() => navigate('/finance/bills')}
                    className="bill-row"
                  >
                    <span>
                      <b>{bill.name}</b>
                      <small>Jatuh tempo: {bill.due_date ?? `Tanggal ${bill.due_day}`}</small>
                    </span>
                    <strong>{formatRupiah(bill.amount)}</strong>
                  </button>
                ))
              ) : (
                <div className="empty-mini">
                  <p>Belum ada tagihan rutin aktif.</p>
                  <button type="button" onClick={() => navigate('/finance/bills')}>
                    Tambah tagihan
                  </button>
                </div>
              )}
            </div>
          </article>
        </section>

        <aside className="dashboard-rail dashboard-right-rail">
          {/* Catatan Terbaru */}
          <article className="dashboard-card dashboard-note">
            <div className="card-kicker">
              <span>Catatan terbaru</span>
              <button type="button" onClick={() => navigate('/productivity?panel=noted')}>
                Lihat catatan
              </button>
            </div>
            {loadingNotes ? (
              <div className="mt-2 space-y-2">
                <Skeleton className="h-5 w-36" />
                <Skeleton className="h-3 w-full" />
              </div>
            ) : notes[0] ? (
              <button
                type="button"
                onClick={() => navigate('/productivity?panel=noted')}
                className="note-preview"
              >
                <span>{notes[0].icon}</span>
                <div className="min-w-0 flex-1">
                  <h2>{notes[0].title}</h2>
                  <p>{notes[0].content.replace(/\n/g, ' ').slice(0, 128)}</p>
                </div>
              </button>
            ) : (
              <div className="empty-mini">
                <p>Belum ada catatan tersimpan.</p>
                <button type="button" onClick={() => setNoteModalOpen(true)}>
                  Buat catatan
                </button>
              </div>
            )}
          </article>

          {/* Aksi Cepat */}
          <article className="dashboard-card dashboard-shortcuts">
            <div className="card-kicker">
              <span>Aksi cepat</span>
              <span className="text-[10px] font-semibold text-stone-400">Pintasan</span>
            </div>
            <div className="flex flex-col gap-1.5 xl:gap-2 mt-2">
              <button
                type="button"
                onClick={() => setTaskDialogOpen(true)}
                className="shortcut-tile group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="shortcut-icon bg-amber-500/12 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300 border border-amber-500/20 dark:border-amber-400/20">
                    <CheckSquare size={16} />
                  </div>
                  <div className="shortcut-text">
                    <span className="shortcut-title">Tugas Baru</span>
                    <span className="shortcut-sub">Tambah prioritas</span>
                  </div>
                </div>
                <ChevronRight
                  size={14}
                  className="text-stone-400 shrink-0 group-hover:translate-x-0.5 group-hover:text-stone-700 dark:group-hover:text-stone-200 transition-all"
                />
              </button>

              <button
                type="button"
                onClick={() => setEventModalOpen(true)}
                className="shortcut-tile group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="shortcut-icon bg-amber-500/12 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300 border border-amber-500/20 dark:border-amber-400/20">
                    <Calendar size={16} />
                  </div>
                  <div className="shortcut-text">
                    <span className="shortcut-title">Kalender</span>
                    <span className="shortcut-sub">Jadwalkan acara</span>
                  </div>
                </div>
                <ChevronRight
                  size={14}
                  className="text-stone-400 shrink-0 group-hover:translate-x-0.5 group-hover:text-stone-700 dark:group-hover:text-stone-200 transition-all"
                />
              </button>

              <button
                type="button"
                onClick={() => setWishlistDialogOpen(true)}
                className="shortcut-tile group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="shortcut-icon bg-amber-500/12 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300 border border-amber-500/20 dark:border-amber-400/20">
                    <Target size={16} />
                  </div>
                  <div className="shortcut-text">
                    <span className="shortcut-title">Target Tabungan</span>
                    <span className="shortcut-sub">Tambah wishlist</span>
                  </div>
                </div>
                <ChevronRight
                  size={14}
                  className="text-stone-400 shrink-0 group-hover:translate-x-0.5 group-hover:text-stone-700 dark:group-hover:text-stone-200 transition-all"
                />
              </button>

              <button
                type="button"
                onClick={() => setNoteModalOpen(true)}
                className="shortcut-tile group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="shortcut-icon bg-amber-500/12 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300 border border-amber-500/20 dark:border-amber-400/20">
                    <StickyNote size={16} />
                  </div>
                  <div className="shortcut-text">
                    <span className="shortcut-title">Catatan</span>
                    <span className="shortcut-sub">Tulis memo cepat</span>
                  </div>
                </div>
                <ChevronRight
                  size={14}
                  className="text-stone-400 shrink-0 group-hover:translate-x-0.5 group-hover:text-stone-700 dark:group-hover:text-stone-200 transition-all"
                />
              </button>
            </div>
          </article>
        </aside>
      </section>

      <QuickAddSheet open={quickAddOpen} onClose={() => setQuickAddOpen(false)} />
      <TaskFormDialog open={taskDialogOpen} onClose={() => setTaskDialogOpen(false)} />
      <EventFormModal open={eventModalOpen} onClose={() => setEventModalOpen(false)} />
      <WishlistFormDialog open={wishlistDialogOpen} onClose={() => setWishlistDialogOpen(false)} />
      <NoteModal
        open={noteModalOpen}
        onClose={() => setNoteModalOpen(false)}
        onSave={handleSaveNote}
      />
    </div>
  )
}
