// =============================================================
// src/types/database.ts  –  FandT: DB & Domain Types
// =============================================================

interface Base {
  id: string
  created_at: string
  updated_at: string
}

interface UserOwned extends Base {
  user_id: string
}

export interface Profile extends UserOwned {
  display_name: string | null
  timezone: string
  period_start_day: number
  theme: string
}

export interface Wallet extends UserOwned {
  name: string
  type: 'cash' | 'bank' | 'ewallet'
  initial_balance: number
  is_archived: boolean
}

export interface Category extends UserOwned {
  kind: 'expense' | 'income' | 'task'
  name: string
  color: string
  icon: string
  sort_order: number
  is_archived: boolean
}

export interface Transaction extends UserOwned {
  type: 'income' | 'expense' | 'transfer'
  amount: number
  wallet_id: string | null
  to_wallet_id: string | null
  category_id: string | null
  bill_id: string | null
  occurred_on: string
  note: string | null
  deleted_at: string | null
  category?: Category | null
  wallet?: Wallet | null
  to_wallet?: Wallet | null
}

export interface Bill extends UserOwned {
  name: string
  amount: number
  due_day: number | null
  due_date: string | null
  recurrence: 'none' | 'monthly'
  category_id: string | null
  is_active: boolean
  category?: Category | null
}

export interface BillPayment extends Base {
  bill_id: string
  period_start: string
  transaction_id: string | null
  paid_at: string
}

export interface RecurringIncome extends UserOwned {
  name: string
  amount: number
  day_of_month: number
  wallet_id: string | null
  is_active: boolean
  wallet?: Wallet | null
}

export interface BudgetPeriod extends UserOwned {
  start_date: string
  end_date: string
  savings_target: number
  daily_cap?: number
  note: string | null
}

export interface Task extends UserOwned {
  title: string
  notes: string | null
  type: 'task' | 'note'
  category_id: string | null
  priority: 'low' | 'med' | 'high'
  status: 'todo' | 'doing' | 'done'
  due_at: string | null
  all_day: boolean
  completed_at: string | null
  recurrence_rule: string | null
  google_event_id: string | null
  sort_order: number
  deleted_at: string | null
  category?: Category | null
  subtasks?: Subtask[]
}

export interface Subtask extends Base {
  task_id: string
  title: string
  is_done: boolean
  sort_order: number
}

export interface Event extends UserOwned {
  title: string
  description: string | null
  starts_at: string
  ends_at: string
  all_day: boolean
  google_event_id: string | null
}

export interface GoogleConnection extends UserOwned {
  google_email: string
  refresh_token_encrypted: string | null
  calendar_id: string | null
  status: string
  last_synced_at: string | null
}

export interface WishlistItem extends UserOwned {
  name: string
  image_path: string | null
  target_price: number
  url: string | null
  priority: number
  status: 'impian' | 'menabung' | 'tercapai'
  note: string | null
  achieved_at: string | null
  contributions?: WishlistContribution[]
}

export interface WishlistContribution extends Base {
  item_id: string
  amount: number
  contributed_on: string
}

export interface Note extends UserOwned {
  title: string
  content: string
  cover_url: string | null
  icon: string
  tag: string
}

// =============================================================
// INSERT TYPES
// =============================================================

export type ProfileInsert = Omit<Profile, 'id' | 'created_at' | 'updated_at' | 'timezone' | 'period_start_day' | 'theme'> & {
  display_name?: string | null
  timezone?: string
  period_start_day?: number
  theme?: string
}

export type WalletInsert = Omit<Wallet, 'id' | 'created_at' | 'updated_at'> & {
  initial_balance?: number
  is_archived?: boolean
}

export type CategoryInsert = Omit<Category, 'id' | 'created_at' | 'updated_at'> & {
  color?: string
  icon?: string
  sort_order?: number
  is_archived?: boolean
}

export type TransactionInsert = Omit<Transaction, 'id' | 'created_at' | 'updated_at' | 'category' | 'wallet' | 'to_wallet'> & {
  wallet_id?: string | null
  to_wallet_id?: string | null
  category_id?: string | null
  bill_id?: string | null
  note?: string | null
  deleted_at?: string | null
}

export type BillInsert = Omit<Bill, 'id' | 'created_at' | 'updated_at' | 'due_date' | 'due_day' | 'category_id' | 'recurrence' | 'is_active' | 'category'> & {
  due_day?: number | null
  due_date?: string | null
  recurrence?: 'none' | 'monthly'
  category_id?: string | null
  is_active?: boolean
}

export type BillPaymentInsert = Omit<BillPayment, 'id' | 'created_at' | 'updated_at'> & {
  transaction_id?: string | null
  paid_at?: string
}

export type RecurringIncomeInsert = Omit<RecurringIncome, 'id' | 'created_at' | 'updated_at' | 'wallet'> & {
  wallet_id?: string | null
  is_active?: boolean
}

export type BudgetPeriodInsert = Omit<BudgetPeriod, 'id' | 'created_at' | 'updated_at'> & {
  savings_target?: number
  daily_cap?: number
  note?: string | null
}

export type TaskInsert = Omit<Task, 'id' | 'created_at' | 'updated_at' | 'category' | 'subtasks'> & {
  notes?: string | null
  type?: 'task' | 'note'
  category_id?: string | null
  priority?: 'low' | 'med' | 'high'
  status?: 'todo' | 'doing' | 'done'
  due_at?: string | null
  all_day?: boolean
  completed_at?: string | null
  recurrence_rule?: string | null
  google_event_id?: string | null
  sort_order?: number
  deleted_at?: string | null
}

export type SubtaskInsert = Omit<Subtask, 'id' | 'created_at' | 'updated_at'> & {
  is_done?: boolean
  sort_order?: number
}

export type EventInsert = Omit<Event, 'id' | 'created_at' | 'updated_at'> & {
  description?: string | null
  all_day?: boolean
  google_event_id?: string | null
}

export type GoogleConnectionInsert = Omit<GoogleConnection, 'id' | 'created_at' | 'updated_at'> & {
  refresh_token_encrypted?: string | null
  calendar_id?: string | null
  status?: string
  last_synced_at?: string | null
}

export type WishlistItemInsert = Omit<WishlistItem, 'id' | 'created_at' | 'updated_at' | 'contributions'> & {
  image_path?: string | null
  url?: string | null
  priority?: number
  status?: 'impian' | 'menabung' | 'tercapai'
  note?: string | null
  achieved_at?: string | null
}

export type WishlistContributionInsert = Omit<WishlistContribution, 'id' | 'created_at' | 'updated_at'>

export type InsertBill = BillInsert
export type InsertRecurringIncome = RecurringIncomeInsert
export type InsertWallet = WalletInsert
export type InsertCategory = CategoryInsert
export type InsertTransaction = TransactionInsert

// =============================================================
// RPC RETURN TYPES
// =============================================================

export interface DailyAllowance {
  budget_variabel: number
  sisa_budget: number
  sisa_hari: number
  jatah_harian: number
  terpakai_hari_ini: number
  sisa_hari_ini: number
  savings_target?: number
  realized_savings?: number
  remaining_savings_target?: number
  is_over_budget?: boolean
  is_savings_at_risk?: boolean
  total_saldo?: number
  is_safe?: boolean
}

export interface WalletBalance {
  id?: string
  wallet_id: string
  name: string
  type: Wallet['type'] | string
  balance: number
}

export interface SpendingByCategory {
  category_id: string
  name: string
  color: string
  total: number
}
