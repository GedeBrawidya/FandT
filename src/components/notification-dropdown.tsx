import { useMemo, useRef, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { X, BellOff, ArrowRight } from 'lucide-react'
import { useAuth } from '@/app/auth'
import { useDailyAllowance, useBudgetPeriod } from '@/features/finance/hooks/use-allowance'
import { useBills, useBillPayments } from '@/features/finance/hooks/use-bills'
import { useTasks } from '@/features/tasks/hooks/use-tasks'
import { formatRupiah } from '@/lib/format'
import { isToday, isPast } from 'date-fns'

export interface LiveNotificationItem {
  id: string
  title: string
  message: string
  meta: string
  category: 'Keuangan' | 'Tagihan' | 'Tugas' | 'Info'
  categoryStyle: string
  route: string
}

export function useLiveNotifications() {
  const { session } = useAuth()
  const userId = session?.user?.id ?? 'anon'
  const storageKey = `fandt_read_notifs_${userId}`

  const { data: allowance } = useDailyAllowance()
  const { data: period } = useBudgetPeriod()
  const { data: bills = [] } = useBills()
  const { data: payments = [] } = useBillPayments()
  const { data: tasks = [] } = useTasks()

  const [readIds, setReadIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      return saved ? (JSON.parse(saved) as string[]) : []
    } catch {
      return []
    }
  })

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      setReadIds(saved ? (JSON.parse(saved) as string[]) : [])
    } catch {
      setReadIds([])
    }
  }, [storageKey])

  const notifications = useMemo<LiveNotificationItem[]>(() => {
    const items: LiveNotificationItem[] = []
    const paidBillIds = new Set(payments.map((p) => p.bill_id))
    const todayDate = new Date().getDate()

    if (allowance && allowance.sisa_hari_ini < 0) {
      items.push({
        id: `over-budget-${new Date().toISOString().slice(0, 10)}`,
        title: 'Pengeluaran Melebihi Jatah Harian',
        message: `Pengeluaran hari ini melewati batas sebesar ${formatRupiah(Math.abs(allowance.sisa_hari_ini))}.`,
        meta: 'Hari ini',
        category: 'Keuangan',
        categoryStyle: 'lisso-pill-red',
        route: '/finance',
      })
    } else if (!period) {
      items.push({
        id: 'setup-period-tip',
        title: 'Atur Periode Budget',
        message: 'Atur tanggal gajian & target tabungan agar jatah harian terhitung otomatis.',
        meta: 'Pengaturan',
        category: 'Info',
        categoryStyle: 'lisso-pill-amber',
        route: '/finance/settings',
      })
    }

    const unpaidDueSoon = bills.filter((bill) => {
      if (!bill.is_active || paidBillIds.has(bill.id) || !bill.due_day) return false
      const diff = bill.due_day - todayDate
      return diff <= 5
    })

    if (unpaidDueSoon.length > 0) {
      const first = unpaidDueSoon[0]
      items.push({
        id: `bills-due-${unpaidDueSoon.map((b) => b.id).join('-')}`,
        title: `${unpaidDueSoon.length} Tagihan Segera Jatuh Tempo`,
        message: `${first.name} (${formatRupiah(first.amount)}) jatuh tempo tiap tanggal ${first.due_day}.`,
        meta: 'Bulan ini',
        category: 'Tagihan',
        categoryStyle: 'lisso-pill-amber',
        route: '/finance/bills',
      })
    }

    const urgentTasks = tasks.filter((t) => {
      if (t.status === 'done' || !t.due_at) return false
      const d = new Date(t.due_at)
      return !Number.isNaN(d.getTime()) && (isToday(d) || isPast(d))
    })

    if (urgentTasks.length > 0) {
      items.push({
        id: `urgent-tasks-${urgentTasks.length}-${urgentTasks[0].id}`,
        title: `${urgentTasks.length} Tugas Jatuh Tempo / Hari Ini`,
        message: `"${urgentTasks[0].title}" perlu diselesaikan segera.`,
        meta: 'Tugas',
        category: 'Tugas',
        categoryStyle: 'lisso-pill-blue',
        route: '/tasks',
      })
    }

    return items
  }, [allowance, period, bills, payments, tasks])

  const unreadCount = useMemo(
    () => notifications.filter((item) => !readIds.includes(item.id)).length,
    [notifications, readIds],
  )

  const markAllAsRead = () => {
    const allIds = notifications.map((n) => n.id)
    setReadIds(allIds)
    try {
      localStorage.setItem(storageKey, JSON.stringify(allIds))
    } catch {
      // ignore
    }
  }

  const markAsRead = (id: string) => {
    if (readIds.includes(id)) return
    const next = [...readIds, id]
    setReadIds(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      // ignore
    }
  }

  return { notifications, readIds, unreadCount, markAllAsRead, markAsRead }
}

interface NotificationDropdownProps {
  open: boolean
  onClose: () => void
  notifications: LiveNotificationItem[]
  readIds: string[]
  unreadCount: number
  onMarkAllRead: () => void
  onMarkRead: (id: string) => void
}

export function NotificationDropdown({
  open,
  onClose,
  notifications,
  readIds,
  unreadCount,
  onMarkAllRead,
  onMarkRead,
}: NotificationDropdownProps) {
  const dropdownRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        onClose()
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('keydown', handleEscape)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      ref={dropdownRef}
      className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+4.25rem)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 z-50 sm:w-96 rounded-[28px] bg-white/90 dark:bg-[#15161A]/90 backdrop-blur-2xl backdrop-saturate-150 shadow-[0_24px_60px_-10px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.7)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.08)] p-4 sm:p-5 border border-white/80 dark:border-white/[0.12] animate-in fade-in slide-in-from-top-2 duration-200"
    >
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-stone-200/70 dark:border-white/[0.08]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm font-extrabold text-stone-900 dark:text-stone-100 truncate">
            Notifikasi
          </span>
          {unreadCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold shrink-0">
              {unreadCount} baru
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="px-2.5 py-1.5 rounded-full text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10 transition-colors"
            >
              Tandai dibaca
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup notifikasi"
            className="h-9 w-9 rounded-full hover:bg-stone-100 dark:hover:bg-white/10 flex items-center justify-center text-stone-500 dark:text-stone-400 transition-colors"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      <div className="max-h-[60vh] overflow-y-auto space-y-2.5 py-3 pr-0.5 no-scrollbar">
        {notifications.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <div className="h-10 w-10 mx-auto rounded-2xl bg-stone-100 dark:bg-white/[0.06] flex items-center justify-center text-stone-400">
              <BellOff size={18} />
            </div>
            <p className="text-xs font-semibold text-stone-600 dark:text-stone-300">
              Semua aman terkendali
            </p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400">
              Belum ada pengingat mendesak saat ini.
            </p>
          </div>
        ) : (
          notifications.map((item) => {
            const isRead = readIds.includes(item.id)
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onMarkRead(item.id)
                  onClose()
                  navigate(item.route)
                }}
                className={`w-full text-left p-3.5 rounded-2xl transition-all border ${
                  isRead
                    ? 'bg-stone-100/70 dark:bg-white/[0.03] border-transparent text-stone-600 dark:text-stone-400'
                    : 'bg-white/95 dark:bg-white/[0.07] border-stone-200/80 dark:border-white/[0.12] shadow-xs text-stone-900 dark:text-stone-100 hover:border-stone-300 dark:hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className={item.categoryStyle}>{item.category}</span>
                  <span className="text-[10px] font-medium text-stone-500 dark:text-stone-400">
                    {item.meta}
                  </span>
                </div>
                <h4 className="text-xs font-bold leading-snug">{item.title}</h4>
                <p className="text-[11px] text-stone-600 dark:text-stone-300 mt-1 leading-relaxed">
                  {item.message}
                </p>
                <div className="mt-2 flex items-center gap-1 text-[11px] font-bold text-stone-700 dark:text-stone-200">
                  <span>Buka halaman</span>
                  <ArrowRight size={12} />
                </div>
              </button>
            )
          })
        )}
      </div>
    </div>
  )
}
