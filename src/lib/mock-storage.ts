// =============================================================
// src/lib/mock-storage.ts  –  Full Local Storage Data Sync for Demo Mode ONLY
// =============================================================

import type {
  Task,
  Subtask,
  WishlistItem,
  WishlistContribution,
  BudgetPeriod,
  DailyAllowance,
  Wallet,
  Bill,
  BillPayment,
  Transaction,
  Category,
  WalletBalance,
  Event,
} from '@/types/database'
import { format, startOfMonth, endOfMonth, differenceInCalendarDays } from 'date-fns'
import { sortByDeadline } from '@/features/tasks/utils/task-groups'
import {
  calculateWalletAllowance,
  computeRealizedPeriodSavings,
  getWalletBalance,
  sumUnpaidActiveBills,
} from '@/features/finance/utils/allowance'
import {
  isSavingsWallet,
  SAVINGS_WALLET_NAME,
  AUTO_ROLLOVER_NOTE_PREFIX,
} from '@/features/finance/utils/savings-wallet'
import { getJakartaDateStr } from '@/lib/format'

export interface NoteDoc {
  id: string
  title: string
  content: string
  cover_url: string | null
  icon: string
  tag: string
  created_at: string
  updated_at: string
}

interface AppDataState {
  period: BudgetPeriod & { daily_cap: number }
  wallets: Wallet[]
  categories: Category[]
  transactions: Transaction[]
  bills: Bill[]
  billPayments: BillPayment[]
  tasks: Task[]
  wishlist: (WishlistItem & { contributions: WishlistContribution[] })[]
  notes: NoteDoc[]
  events: Event[]
}

const STORAGE_KEY = 'ruang_app_data_v2'

function parseLocalDateOnly(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number)
  if (!y || !m || !d) return new Date()
  return new Date(y, m - 1, d)
}

function getInitialState(): AppDataState {
  const today = new Date()
  const now = today.toISOString()
  const todayStr = getJakartaDateStr(today)
  const startMonthStr = format(startOfMonth(today), 'yyyy-MM-dd')
  const endMonthStr = format(endOfMonth(today), 'yyyy-MM-dd')

  return {
    period: {
      id: 'demo-period-1',
      user_id: '00000000-0000-0000-0000-000000000001',
      start_date: startMonthStr,
      end_date: endMonthStr,
      savings_target: 500000,
      daily_cap: 0,
      note: `Periode aktif ${format(today, 'MMMM yyyy')}`,
      created_at: now,
      updated_at: now,
    },
    wallets: [
      { id: 'w-kas', user_id: '00000000-0000-0000-0000-000000000001', name: 'Kas Fisik', type: 'cash', initial_balance: 1500000, is_archived: false, created_at: now, updated_at: now },
      { id: 'w-bca', user_id: '00000000-0000-0000-0000-000000000001', name: 'Rekening BCA', type: 'bank', initial_balance: 2000000, is_archived: false, created_at: now, updated_at: now },
      { id: 'w-gopay', user_id: '00000000-0000-0000-0000-000000000001', name: 'GoPay / OVO', type: 'ewallet', initial_balance: 500000, is_archived: false, created_at: now, updated_at: now },
    ],
    categories: [
      { id: 'cat-makan', user_id: '00000000-0000-0000-0000-000000000001', kind: 'expense', name: 'Makan & Minum', color: '#f97316', icon: 'utensils', sort_order: 1, is_archived: false, created_at: now, updated_at: now },
      { id: 'cat-transport', user_id: '00000000-0000-0000-0000-000000000001', kind: 'expense', name: 'Transportasi', color: '#3b82f6', icon: 'bus', sort_order: 2, is_archived: false, created_at: now, updated_at: now },
      { id: 'cat-belanja', user_id: '00000000-0000-0000-0000-000000000001', kind: 'expense', name: 'Belanja Kebutuhan', color: '#10b981', icon: 'shopping-bag', sort_order: 3, is_archived: false, created_at: now, updated_at: now },
      { id: 'cat-hiburan', user_id: '00000000-0000-0000-0000-000000000001', kind: 'expense', name: 'Hiburan', color: '#ec4899', icon: 'film', sort_order: 4, is_archived: false, created_at: now, updated_at: now },
      { id: 'cat-gaji', user_id: '00000000-0000-0000-0000-000000000001', kind: 'income', name: 'Gaji', color: '#22c55e', icon: 'banknote', sort_order: 1, is_archived: false, created_at: now, updated_at: now },
      { id: 'cat-freelance', user_id: '00000000-0000-0000-0000-000000000001', kind: 'income', name: 'Freelance', color: '#f59e0b', icon: 'laptop', sort_order: 2, is_archived: false, created_at: now, updated_at: now },
      { id: 'cat-income-other', user_id: '00000000-0000-0000-0000-000000000001', kind: 'income', name: 'Lainnya', color: '#6b7280', icon: 'circle-dot', sort_order: 3, is_archived: false, created_at: now, updated_at: now },
      { id: 'cat-task-pribadi', user_id: '00000000-0000-0000-0000-000000000001', kind: 'task', name: 'Pribadi', color: '#ec4899', icon: 'user', sort_order: 1, is_archived: false, created_at: now, updated_at: now },
      { id: 'cat-task-kerja', user_id: '00000000-0000-0000-0000-000000000001', kind: 'task', name: 'Pekerjaan', color: '#3b82f6', icon: 'briefcase', sort_order: 2, is_archived: false, created_at: now, updated_at: now },
    ],
    transactions: [
      { id: 'tx-1', user_id: '00000000-0000-0000-0000-000000000001', type: 'expense', amount: 35000, wallet_id: 'w-kas', to_wallet_id: null, category_id: 'cat-makan', bill_id: null, occurred_on: todayStr, note: 'Makan Siang Nasi Padang', deleted_at: null, created_at: now, updated_at: now },
      { id: 'tx-2', user_id: '00000000-0000-0000-0000-000000000001', type: 'expense', amount: 18000, wallet_id: 'w-kas', to_wallet_id: null, category_id: 'cat-transport', bill_id: null, occurred_on: todayStr, note: 'KRL & Ojek', deleted_at: null, created_at: now, updated_at: now },
    ],
    bills: [
      { id: 'bill-1', user_id: '00000000-0000-0000-0000-000000000001', name: 'Tagihan WiFi & Internet', amount: 350000, due_day: 25, due_date: null, recurrence: 'monthly', category_id: 'cat-belanja', is_active: true, created_at: now, updated_at: now },
      { id: 'bill-2', user_id: '00000000-0000-0000-0000-000000000001', name: 'Listrik PLN Pasca', amount: 200000, due_day: 28, due_date: null, recurrence: 'monthly', category_id: 'cat-belanja', is_active: true, created_at: now, updated_at: now },
    ],
    billPayments: [],
    tasks: [
      {
        id: 'task-1',
        user_id: '00000000-0000-0000-0000-000000000001',
        title: 'Review Pengeluaran & Sisa Jatah Periode',
        notes: 'Cek transaksi seminggu terakhir dan sesuaikan target tabungan.',
        type: 'task',
        category_id: 'cat-task-pribadi',
        priority: 'high',
        status: 'todo',
        due_at: new Date(Date.now() + 3600000 * 3).toISOString(),
        all_day: false,
        completed_at: null,
        recurrence_rule: null,
        google_event_id: null,
        sort_order: 1,
        deleted_at: null,
        created_at: now,
        updated_at: now,
        subtasks: [
          { id: 'st-1', task_id: 'task-1', title: 'Export mutasi ke CSV', is_done: true, sort_order: 0, created_at: now, updated_at: now },
          { id: 'st-2', task_id: 'task-1', title: 'Periksa tagihan PLN', is_done: false, sort_order: 1, created_at: now, updated_at: now },
        ],
      },
      {
        id: 'task-2',
        user_id: '00000000-0000-0000-0000-000000000001',
        title: 'Selesaikan Desain UI & Prototipe FandT',
        notes: 'Implementasikan Kanban board, kalender internal, dan wishlist.',
        type: 'task',
        category_id: 'cat-task-kerja',
        priority: 'med',
        status: 'doing',
        due_at: new Date(Date.now() + 86400000).toISOString(),
        all_day: true,
        completed_at: null,
        recurrence_rule: null,
        google_event_id: null,
        sort_order: 2,
        deleted_at: null,
        created_at: now,
        updated_at: now,
        subtasks: [
          { id: 'st-3', task_id: 'task-2', title: 'Kanban To Do, Doing, Done', is_done: true, sort_order: 0, created_at: now, updated_at: now },
          { id: 'st-4', task_id: 'task-2', title: 'Kartu Catatan', is_done: false, sort_order: 1, created_at: now, updated_at: now },
        ],
      },
      {
        id: 'task-3',
        user_id: '00000000-0000-0000-0000-000000000001',
        title: 'Bayar Tagihan WiFi Sebelum Jatuh Tempo',
        notes: 'Alokasikan dari dompet rekening bank.',
        type: 'task',
        category_id: 'cat-task-pribadi',
        priority: 'high',
        status: 'done',
        due_at: new Date(Date.now() - 3600000 * 5).toISOString(),
        all_day: true,
        completed_at: now,
        recurrence_rule: null,
        google_event_id: null,
        sort_order: 3,
        deleted_at: null,
        created_at: now,
        updated_at: now,
        subtasks: [],
      },
    ],
    wishlist: [
      {
        id: 'wish-1',
        user_id: '00000000-0000-0000-0000-000000000001',
        name: 'MacBook Pro M4 14" Space Black',
        image_path: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=800&auto=format&fit=crop&q=80',
        target_price: 28999000,
        url: 'https://apple.com/macbook-pro',
        priority: 5,
        status: 'menabung',
        note: 'Untuk upgrade perangkat development & multitasking harian.',
        achieved_at: null,
        created_at: now,
        updated_at: now,
        contributions: [{ id: 'c1', item_id: 'wish-1', amount: 8100000, contributed_on: todayStr, created_at: now, updated_at: now }],
      },
      {
        id: 'wish-2',
        user_id: '00000000-0000-0000-0000-000000000001',
        name: 'Sony WH-1000XM5 Noise Cancelling',
        image_path: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&auto=format&fit=crop&q=80',
        target_price: 4999000,
        url: null,
        priority: 4,
        status: 'menabung',
        note: 'Fokus kerja tanpa distraksi.',
        achieved_at: null,
        created_at: now,
        updated_at: now,
        contributions: [{ id: 'c2', item_id: 'wish-2', amount: 3500000, contributed_on: todayStr, created_at: now, updated_at: now }],
      },
    ],
    notes: [
      {
        id: 'note-1',
        title: 'Catatan Kuliah & Arsitektur',
        content: `Daftar Topik Penting:\n1. Normalisasi database & foreign key cascade\n2. Autentikasi JWT dan Row Level Security\n3. Optimasi query index`,
        cover_url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=1000&auto=format&fit=crop&q=80',
        icon: '📝',
        tag: 'Study',
        created_at: now,
        updated_at: now,
      },
      {
        id: 'note-2',
        title: 'Itinerary Liburan Akhir Tahun',
        content: `Hari 1:\n- Check-in hotel\n- Sunset di pantai\n\nHari 2:\n- Eksplor kuliner lokal\n- Kembali sore`,
        cover_url: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=1000&auto=format&fit=crop&q=80',
        icon: '✈️',
        tag: 'Itinerary',
        created_at: now,
        updated_at: now,
      },
    ],
    events: [
      {
        id: 'event-demo-1',
        user_id: '00000000-0000-0000-0000-000000000001',
        title: 'Meeting Koordinasi Tim',
        description: 'Review sprint dan sinkronisasi agenda',
        starts_at: new Date(Date.now() + 86400000).toISOString(),
        ends_at: new Date(Date.now() + 86400000 + 3600000).toISOString(),
        all_day: false,
        google_event_id: null,
        created_at: now,
        updated_at: now,
      },
      {
        id: 'event-demo-2',
        user_id: '00000000-0000-0000-0000-000000000001',
        title: 'Evaluasi Tabungan Bulanan',
        description: 'Cek alokasi jatah harian dan wishlist',
        starts_at: new Date().toISOString(),
        ends_at: new Date(Date.now() + 3600000).toISOString(),
        all_day: false,
        google_event_id: null,
        created_at: now,
        updated_at: now,
      },
    ],
  }
}

export function loadAppState(): AppDataState {
  if (typeof window === 'undefined') return getInitialState()
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    const init = getInitialState()
    saveAppState(init)
    return init
  }
  try {
    const parsed = JSON.parse(raw) as AppDataState
    const defaults = getInitialState()
    if (!parsed.billPayments) parsed.billPayments = []
    if (!parsed.events) parsed.events = defaults.events
    if (!parsed.categories?.some((c) => c.kind === 'income')) {
      parsed.categories = [
        ...(parsed.categories ?? []),
        ...defaults.categories.filter((c) => c.kind === 'income'),
      ]
      saveAppState(parsed)
    }
    return parsed
  } catch {
    const init = getInitialState()
    saveAppState(init)
    return init
  }
}

export function saveAppState(state: AppDataState): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

// ─── Budget & Allowance ──────────────────────────────────────
export function getMockDailyAllowance(date: Date = new Date()): DailyAllowance {
  const state = loadAppState()
  const todayStr = getJakartaDateStr(date)

  const activeBalances = getMockWalletBalances()
  const totalSaldo = activeBalances
    .filter((w) => !isSavingsWallet(w))
    .reduce((sum, w) => sum + w.balance, 0)
  const paidBillIds = new Set(
    (state.billPayments ?? [])
      .filter((p) => p.period_start === state.period.start_date)
      .map((p) => p.bill_id),
  )
  const unpaidBills = sumUnpaidActiveBills(state.bills, paidBillIds)

  const endDate = parseLocalDateOnly(state.period.end_date)
  const todayStart = parseLocalDateOnly(todayStr)
  const endPeriod = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate())
  const diffDays = differenceInCalendarDays(endPeriod, todayStart)
  const sisaHari = Math.max(1, diffDays + 1)

  const terpakaiHariIni = state.transactions
    .filter((t) => t.type === 'expense' && t.occurred_on === todayStr && !t.deleted_at && !t.bill_id)
    .reduce((sum, t) => sum + t.amount, 0)

  const savingsWalletIds = new Set(
    activeBalances
      .filter((w) => isSavingsWallet(w))
      .map((w) => w.wallet_id || w.id)
      .filter((id): id is string => Boolean(id)),
  )
  const realizedSavings = computeRealizedPeriodSavings(
    state.transactions,
    savingsWalletIds,
    state.period.start_date,
    state.period.end_date,
  )

  return calculateWalletAllowance({
    totalSaldo,
    targetTabungan: state.period.savings_target,
    realizedSavings,
    tagihanBelumBayar: unpaidBills,
    sisaHari,
    terpakaiHariIni,
    dailyCap: state.period.daily_cap,
  })
}

export function getMockPeriod(): BudgetPeriod & { daily_cap: number } {
  return loadAppState().period
}

export function updateMockPeriodStartDay(periodStartDay: number): BudgetPeriod & { daily_cap: number } {
  const state = loadAppState()
  const now = new Date()
  const [year, month, day] = getJakartaDateStr(now).split('-').map(Number)
  let startYear = year
  let startMonth = month
  if (day < periodStartDay) {
    startMonth -= 1
    if (startMonth === 0) {
      startMonth = 12
      startYear -= 1
    }
  }
  const startDate = `${startYear}-${String(startMonth).padStart(2, '0')}-${String(periodStartDay).padStart(2, '0')}`
  let endMonth = startMonth + 1
  let endYear = startYear
  if (endMonth > 12) {
    endMonth = 1
    endYear += 1
  }
  const endDateObj = new Date(endYear, endMonth - 1, periodStartDay - 1)
  state.period.start_date = startDate
  state.period.end_date = format(endDateObj, 'yyyy-MM-dd')
  state.period.updated_at = new Date().toISOString()
  saveAppState(state)
  return state.period
}

export function updateMockSavingsTarget(amount: number): void {
  const state = loadAppState()
  state.period.savings_target = Math.max(0, amount)
  state.period.updated_at = new Date().toISOString()
  saveAppState(state)
}

export function updateMockDailyCap(amount: number): void {
  const state = loadAppState()
  state.period.daily_cap = Math.max(0, amount)
  state.period.updated_at = new Date().toISOString()
  saveAppState(state)
}

// ─── Wallets ────────────────────────────────────────────────
const DEMO_ROLLOVER_KEY = 'fandt_demo_last_rollover'

function ensureDemoSavingsAndRollover(): AppDataState {
  const state = loadAppState()
  const now = new Date().toISOString()
  let changed = false

  let savingsWallet = state.wallets.find((w) => !w.is_archived && isSavingsWallet(w))
  if (!savingsWallet) {
    savingsWallet = {
      id: 'wallet-tabungan-system',
      user_id: '00000000-0000-0000-0000-000000000001',
      name: SAVINGS_WALLET_NAME,
      type: 'bank',
      initial_balance: 0,
      is_archived: false,
      created_at: now,
      updated_at: now,
    }
    state.wallets.push(savingsWallet)
    changed = true
  }

  if (typeof window !== 'undefined') {
    const todayStr = getJakartaDateStr(new Date())
    const currentMonth = todayStr.slice(0, 7)
    const monthStartStr = `${currentMonth}-01`
    const lastRollover = localStorage.getItem(DEMO_ROLLOVER_KEY)

    const alreadyRolledInTx = state.transactions.some(
      (tx) =>
        !tx.deleted_at &&
        tx.occurred_on === monthStartStr &&
        tx.type === 'transfer' &&
        tx.to_wallet_id === savingsWallet!.id &&
        tx.note?.startsWith(AUTO_ROLLOVER_NOTE_PREFIX),
    )

    if (alreadyRolledInTx) {
      if (lastRollover !== currentMonth) {
        localStorage.setItem(DEMO_ROLLOVER_KEY, currentMonth)
      }
    } else if (lastRollover !== currentMonth) {
      const hasPrevMonthActivity =
        (lastRollover !== null && lastRollover < currentMonth) ||
        state.transactions.some((tx) => !tx.deleted_at && tx.occurred_on < monthStartStr)

      if (hasPrevMonthActivity) {
        let totalSwept = 0
        for (const w of state.wallets) {
          if (w.is_archived || w.id === savingsWallet.id) continue
          const bal = getWalletBalance(w, state.transactions)
          if (bal > 0) {
            totalSwept += bal
            state.transactions.push({
              id: `tx-rollover-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              user_id: '00000000-0000-0000-0000-000000000001',
              type: 'transfer',
              amount: bal,
              wallet_id: w.id,
              to_wallet_id: savingsWallet.id,
              category_id: null,
              bill_id: null,
              occurred_on: monthStartStr,
              note: `${AUTO_ROLLOVER_NOTE_PREFIX} Sisa ${w.name} bulan lalu`,
              deleted_at: null,
              created_at: now,
              updated_at: now,
            })
            changed = true
          }
        }
        if (totalSwept > 0) {
          const activeWish = state.wishlist.find((item) => item.status !== 'tercapai')
          if (activeWish) {
            activeWish.contributions = activeWish.contributions ?? []
            activeWish.contributions.push({
              id: `wc-auto-${Date.now()}`,
              item_id: activeWish.id,
              amount: totalSwept,
              contributed_on: monthStartStr,
              created_at: now,
              updated_at: now,
            })
            const totalSaved = activeWish.contributions.reduce((s, c) => s + c.amount, 0)
            if (totalSaved >= activeWish.target_price) {
              activeWish.status = 'tercapai'
              activeWish.achieved_at = now
            } else {
              activeWish.status = 'menabung'
            }
            changed = true
          }
        }
      }
      localStorage.setItem(DEMO_ROLLOVER_KEY, currentMonth)
    }
  }

  if (changed) {
    saveAppState(state)
  }
  return state
}

export function getMockWallets(): Wallet[] {
  const state = ensureDemoSavingsAndRollover()
  return state.wallets.filter((w) => !w.is_archived)
}

export function getMockWalletBalances(): WalletBalance[] {
  const state = ensureDemoSavingsAndRollover()
  return state.wallets
    .filter((w) => !w.is_archived)
    .map((wallet) => ({
      wallet_id: wallet.id,
      name: wallet.name,
      type: wallet.type,
      balance: getWalletBalance(wallet, state.transactions),
    }))
}

export function saveMockWallet(
  data: Partial<Wallet> & { name: string; type: Wallet['type']; initial_balance: number },
): Wallet {
  const state = loadAppState()
  const now = new Date().toISOString()
  const index = state.wallets.findIndex((wallet) => wallet.id === data.id)
  const nextInitial = Number(data.initial_balance) || 0

  if (index >= 0) {
    const previous = state.wallets[index]
    state.wallets[index] = {
      ...previous,
      ...data,
      initial_balance: nextInitial,
      updated_at: now,
    }
    saveAppState(state)
    return state.wallets[index]
  }

  const wallet: Wallet = {
    id: `wallet-${Date.now()}`,
    user_id: '00000000-0000-0000-0000-000000000001',
    name: data.name,
    type: data.type,
    initial_balance: nextInitial,
    is_archived: data.is_archived ?? false,
    created_at: now,
    updated_at: now,
  }
  state.wallets.push(wallet)
  saveAppState(state)
  return wallet
}

export function deleteMockWallet(id: string): void {
  const state = loadAppState()
  const target = state.wallets.find((item) => item.id === id)
  if (isSavingsWallet(target)) {
    throw new Error('Dompet Tabungan adalah dompet sistem dan tidak dapat dihapus.')
  }
  state.wallets = state.wallets.filter((item) => item.id !== id)
  state.transactions = state.transactions.map((tx) => {
    if (tx.wallet_id !== id && tx.to_wallet_id !== id) return tx
    return {
      ...tx,
      wallet_id: tx.wallet_id === id ? null : tx.wallet_id,
      to_wallet_id: tx.to_wallet_id === id ? null : tx.to_wallet_id,
    }
  })
  saveAppState(state)
}

export const isUuid = (id: string): boolean =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)

// ─── Categories ─────────────────────────────────────────────
export function getMockCategories(kind?: 'expense' | 'income' | 'task'): Category[] {
  return loadAppState().categories.filter((c) => !c.is_archived && (!kind || c.kind === kind))
}

export function saveMockCategory(
  data: Partial<Category> & { name: string; kind: Category['kind']; color: string; icon: string },
): Category {
  const state = loadAppState()
  const now = new Date().toISOString()
  const index = state.categories.findIndex((c) => c.id === data.id)
  if (index >= 0) {
    state.categories[index] = { ...state.categories[index], ...data, updated_at: now }
    saveAppState(state)
    return state.categories[index]
  }
  const newCat: Category = {
    id: `cat-${Date.now()}`,
    user_id: '00000000-0000-0000-0000-000000000001',
    name: data.name,
    kind: data.kind,
    color: data.color,
    icon: data.icon,
    sort_order: state.categories.length + 1,
    is_archived: false,
    created_at: now,
    updated_at: now,
  }
  state.categories.push(newCat)
  saveAppState(state)
  return newCat
}

export function archiveMockCategory(id: string): void {
  const state = loadAppState()
  const cat = state.categories.find((c) => c.id === id)
  if (cat) {
    cat.is_archived = true
    cat.updated_at = new Date().toISOString()
    saveAppState(state)
  }
}

// ─── Transactions ───────────────────────────────────────────
export function getMockTransactions(filters?: {
  start?: Date
  end?: Date
  type?: string
  walletId?: string
  categoryId?: string
  limit?: number
}): Transaction[] {
  const state = loadAppState()
  let list = state.transactions.filter((tx) => !tx.deleted_at)

  if (filters?.start) {
    const startStr = format(filters.start, 'yyyy-MM-dd')
    list = list.filter((tx) => tx.occurred_on >= startStr)
  }
  if (filters?.end) {
    const endStr = format(filters.end, 'yyyy-MM-dd')
    list = list.filter((tx) => tx.occurred_on <= endStr)
  }
  if (filters?.type) {
    list = list.filter((tx) => tx.type === filters.type)
  }
  if (filters?.walletId) {
    list = list.filter((tx) => tx.wallet_id === filters.walletId || tx.to_wallet_id === filters.walletId)
  }
  if (filters?.categoryId) {
    list = list.filter((tx) => tx.category_id === filters.categoryId)
  }

  list = [...list].sort((a, b) => {
    const dateDiff = b.occurred_on.localeCompare(a.occurred_on)
    if (dateDiff !== 0) return dateDiff
    return b.created_at.localeCompare(a.created_at)
  })

  if (filters?.limit) {
    list = list.slice(0, filters.limit)
  }

  return list.map((tx) => ({
    ...tx,
    category: state.categories.find((c) => c.id === tx.category_id) || null,
    wallet: state.wallets.find((w) => w.id === tx.wallet_id) || null,
    to_wallet: state.wallets.find((w) => w.id === tx.to_wallet_id) || null,
  }))
}

export function addMockTransaction(
  tx: Omit<Transaction, 'id' | 'created_at' | 'updated_at' | 'user_id' | 'deleted_at'>,
): Transaction {
  const state = loadAppState()
  const now = new Date().toISOString()
  const newTx: Transaction = {
    ...tx,
    id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    user_id: '00000000-0000-0000-0000-000000000001',
    deleted_at: null,
    created_at: now,
    updated_at: now,
  }
  state.transactions.unshift(newTx)
  saveAppState(state)
  return {
    ...newTx,
    category: state.categories.find((c) => c.id === newTx.category_id) || null,
    wallet: state.wallets.find((w) => w.id === newTx.wallet_id) || null,
    to_wallet: state.wallets.find((w) => w.id === newTx.to_wallet_id) || null,
  }
}

export function updateMockTransaction(id: string, input: Partial<Transaction>): Transaction {
  const state = loadAppState()
  const now = new Date().toISOString()
  const index = state.transactions.findIndex((t) => t.id === id)
  if (index === -1) {
    throw new Error('Transaksi tidak ditemukan')
  }
  const updatedTx: Transaction = {
    ...state.transactions[index],
    ...input,
    updated_at: now,
  }
  state.transactions[index] = updatedTx
  saveAppState(state)
  return {
    ...updatedTx,
    category: state.categories.find((c) => c.id === updatedTx.category_id) || null,
    wallet: state.wallets.find((w) => w.id === updatedTx.wallet_id) || null,
    to_wallet: state.wallets.find((w) => w.id === updatedTx.to_wallet_id) || null,
  }
}

export function deleteMockTransaction(id: string): void {
  const state = loadAppState()
  const tx = state.transactions.find((t) => t.id === id)
  if (tx) {
    tx.deleted_at = new Date().toISOString()
    saveAppState(state)
  }
}

export function undoDeleteMockTransaction(id: string): void {
  const state = loadAppState()
  const tx = state.transactions.find((t) => t.id === id)
  if (tx) {
    tx.deleted_at = null
    saveAppState(state)
  }
}

// ─── Bills ──────────────────────────────────────────────────
export function getMockBills(): Bill[] {
  const state = loadAppState()
  return (state.bills ?? []).map((bill) => ({
    ...bill,
    category: state.categories.find((c) => c.id === bill.category_id) || null,
  }))
}

export function saveMockBill(data: Partial<Bill> & { name: string; amount: number }): Bill {
  const state = loadAppState()
  const now = new Date().toISOString()
  const idx = state.bills.findIndex((b) => b.id === data.id)
  if (idx >= 0) {
    state.bills[idx] = { ...state.bills[idx], ...data, updated_at: now }
    saveAppState(state)
    return state.bills[idx]
  }
  const bill: Bill = {
    id: `bill-${Date.now()}`,
    user_id: '00000000-0000-0000-0000-000000000001',
    name: data.name,
    amount: data.amount,
    due_day: data.due_day ?? 1,
    due_date: data.due_date ?? null,
    recurrence: data.recurrence ?? 'monthly',
    category_id: data.category_id ?? null,
    is_active: data.is_active ?? true,
    created_at: now,
    updated_at: now,
  }
  state.bills.push(bill)
  saveAppState(state)
  return bill
}

export function deleteMockBill(id: string): void {
  const state = loadAppState()
  state.bills = state.bills.filter((b) => b.id !== id)
  state.billPayments = (state.billPayments ?? []).filter((p) => p.bill_id !== id)
  saveAppState(state)
}

export function getMockBillPayments(periodStart: string): BillPayment[] {
  const state = loadAppState()
  return (state.billPayments ?? []).filter((p) => p.period_start === periodStart)
}

export function payMockBill(payload: {
  billId: string
  walletId: string
  amount: number
  periodStart: string
}): { transaction: Transaction; payment: BillPayment } {
  const state = loadAppState()
  const bill = state.bills.find((b) => b.id === payload.billId)
  const now = new Date().toISOString()

  const tx = addMockTransaction({
    type: 'expense',
    amount: payload.amount,
    wallet_id: payload.walletId,
    to_wallet_id: null,
    category_id: bill?.category_id ?? null,
    bill_id: payload.billId,
    occurred_on: getJakartaDateStr(new Date()),
    note: bill ? `Pembayaran tagihan: ${bill.name}` : 'Pembayaran tagihan rutin',
  })

  const latestState = loadAppState()
  const payment: BillPayment = {
    id: `bp-${Date.now()}`,
    bill_id: payload.billId,
    period_start: payload.periodStart,
    transaction_id: tx.id,
    paid_at: now,
    created_at: now,
    updated_at: now,
  }
  if (!latestState.billPayments) latestState.billPayments = []
  latestState.billPayments.push(payment)
  saveAppState(latestState)
  return { transaction: tx, payment }
}

// ─── Tasks ──────────────────────────────────────────────────
export function getMockTasks(): Task[] {
  const state = loadAppState()
  const list = state.tasks
    .filter((t) => !t.deleted_at)
    .map((t) => ({
      ...t,
      category: state.categories.find((c) => c.id === t.category_id) || null,
    }))
  return sortByDeadline(list)
}

export function saveMockTask(taskData: Partial<Task> & { title?: string }): Task {
  const state = loadAppState()
  const now = new Date().toISOString()
  const existingIdx = state.tasks.findIndex((t) => t.id === taskData.id)

  if (existingIdx >= 0) {
    const updated = { ...state.tasks[existingIdx], ...taskData, updated_at: now }
    state.tasks[existingIdx] = updated
    saveAppState(state)
    return updated
  }

  const newTask: Task = {
    id: `task-${Date.now()}`,
    user_id: '00000000-0000-0000-0000-000000000001',
    title: taskData.title || 'Tugas Baru',
    notes: taskData.notes ?? null,
    type: 'task',
    category_id: taskData.category_id ?? null,
    priority: taskData.priority ?? 'med',
    status: taskData.status ?? 'todo',
    due_at: taskData.due_at ?? null,
    all_day: taskData.all_day ?? true,
    completed_at: taskData.status === 'done' ? now : null,
    recurrence_rule: null,
    google_event_id: null,
    sort_order: state.tasks.length + 1,
    deleted_at: null,
    created_at: now,
    updated_at: now,
    subtasks: taskData.subtasks ?? [],
  }
  state.tasks.unshift(newTask)
  saveAppState(state)
  return newTask
}

export function deleteMockTask(taskId: string): void {
  const state = loadAppState()
  state.tasks = state.tasks.filter((t) => t.id !== taskId)
  saveAppState(state)
}

export function saveMockSubtask(taskId: string, title: string): Subtask {
  const state = loadAppState()
  const task = state.tasks.find((item) => item.id === taskId)
  if (!task) throw new Error('Tugas tidak ditemukan')
  const now = new Date().toISOString()
  const subtask: Subtask = {
    id: `st-${Date.now()}`,
    task_id: taskId,
    title,
    is_done: false,
    sort_order: task.subtasks?.length ?? 0,
    created_at: now,
    updated_at: now,
  }
  task.subtasks = [...(task.subtasks ?? []), subtask]
  task.updated_at = now
  saveAppState(state)
  return subtask
}

export function setMockSubtaskDone(id: string, isDone: boolean): Subtask {
  const state = loadAppState()
  for (const task of state.tasks) {
    const subtask = task.subtasks?.find((item) => item.id === id)
    if (subtask) {
      subtask.is_done = isDone
      subtask.updated_at = new Date().toISOString()
      saveAppState(state)
      return subtask
    }
  }
  throw new Error('Subtugas tidak ditemukan')
}

export function deleteMockSubtask(id: string): void {
  const state = loadAppState()
  for (const task of state.tasks) {
    task.subtasks = task.subtasks?.filter((item) => item.id !== id) ?? []
  }
  saveAppState(state)
}

// ─── Notes ──────────────────────────────────────────────────
export function getMockNotes(): NoteDoc[] {
  return loadAppState().notes || []
}

export function saveMockNote(data: Partial<NoteDoc> & { title: string; content: string }): NoteDoc {
  const state = loadAppState()
  const now = new Date().toISOString()
  const existingIdx = (state.notes || []).findIndex((n) => n.id === data.id)

  if (existingIdx >= 0) {
    const updated: NoteDoc = {
      ...state.notes[existingIdx],
      ...data,
      updated_at: now,
    }
    state.notes[existingIdx] = updated
    saveAppState(state)
    return updated
  }
  const newNote: NoteDoc = {
    id: `note-${Date.now()}`,
    title: data.title,
    content: data.content,
    cover_url: data.cover_url ?? null,
    icon: data.icon ?? '📝',
    tag: data.tag ?? 'Notes',
    created_at: now,
    updated_at: now,
  }
  if (!state.notes) state.notes = []
  state.notes.unshift(newNote)
  saveAppState(state)
  return newNote
}

export function deleteMockNote(noteId: string): void {
  const state = loadAppState()
  state.notes = (state.notes || []).filter((n) => n.id !== noteId)
  saveAppState(state)
}

// ─── Wishlist ───────────────────────────────────────────────
export function getMockWishlist() {
  return loadAppState().wishlist || []
}

export function addMockWishlistContribution(itemId: string, amount: number): WishlistContribution {
  const state = loadAppState()
  const item = state.wishlist.find((w) => w.id === itemId)
  if (!item) throw new Error('Item wishlist tidak ditemukan')
  const now = new Date().toISOString()
  if (!item.contributions) item.contributions = []
  const contribution: WishlistContribution = {
    id: `c-${Date.now()}`,
    item_id: itemId,
    amount,
    contributed_on: getJakartaDateStr(new Date()),
    created_at: now,
    updated_at: now,
  }
  item.contributions.push(contribution)
  const totalSaved = item.contributions.reduce((sum, c) => sum + (c.amount || 0), 0)
  if (totalSaved >= item.target_price) {
    item.status = 'tercapai'
    item.achieved_at = now
  } else if (item.status === 'impian') {
    item.status = 'menabung'
  }
  item.updated_at = now
  saveAppState(state)
  return contribution
}

export function saveMockWishlistItem(
  data: Partial<WishlistItem> & { name: string; target_price: number },
): WishlistItem {
  const state = loadAppState()
  const now = new Date().toISOString()
  const index = state.wishlist.findIndex((item) => item.id === data.id)
  if (index >= 0) {
    state.wishlist[index] = { ...state.wishlist[index], ...data, updated_at: now }
    saveAppState(state)
    return state.wishlist[index]
  }
  const item: WishlistItem & { contributions: WishlistContribution[] } = {
    id: `wish-${Date.now()}`,
    user_id: '00000000-0000-0000-0000-000000000001',
    name: data.name,
    image_path: data.image_path ?? null,
    target_price: data.target_price,
    url: data.url ?? null,
    priority: data.priority ?? 3,
    status: data.status ?? 'menabung',
    note: data.note ?? null,
    achieved_at: data.achieved_at ?? null,
    created_at: now,
    updated_at: now,
    contributions: [],
  }
  state.wishlist.unshift(item)
  saveAppState(state)
  return item
}

export function deleteMockWishlistItem(id: string): void {
  const state = loadAppState()
  state.wishlist = state.wishlist.filter((item) => item.id !== id)
  saveAppState(state)
}

// ─── Events ─────────────────────────────────────────────────
export function getMockEvents(): Event[] {
  return loadAppState().events || []
}

export function saveMockEvent(
  data: Omit<Event, 'id' | 'created_at' | 'updated_at' | 'user_id'>,
): Event {
  const state = loadAppState()
  const now = new Date().toISOString()
  const newEvent: Event = {
    id: `ev-${Date.now()}`,
    user_id: '00000000-0000-0000-0000-000000000001',
    title: data.title,
    description: data.description ?? null,
    starts_at: data.starts_at,
    ends_at: data.ends_at,
    all_day: data.all_day ?? false,
    google_event_id: data.google_event_id ?? null,
    created_at: now,
    updated_at: now,
  }
  if (!state.events) state.events = []
  state.events.push(newEvent)
  saveAppState(state)
  return newEvent
}

export function deleteMockEvent(eventId: string): void {
  const state = loadAppState()
  state.events = (state.events || []).filter((e) => e.id !== eventId)
  saveAppState(state)
}
