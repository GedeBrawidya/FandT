import { AUTO_ROLLOVER_NOTE_PREFIX } from '@/features/finance/utils/savings-wallet'

// Pure utility functions for allowance calculation.
// NO Supabase, NO side effects – easily unit testable.

export interface AllowanceInput {
  totalPemasukan: number          // total income this period
  targetTabungan: number          // savings target
  tagihan_tetap_total: number     // total fixed bills
  pengeluaranVariabelTerpakai: number // variable spending before today
  sisaHari: number                // days remaining (inclusive of today)
  terpakai_hari_ini: number       // variable spending today
}

export interface AllowanceResult {
  budgetVariabel: number
  sisaBudget: number
  jatahHarian: number
  sisaHariIni: number
  isOverBudget: boolean     // sisaHariIni < 0
  isSavingsAtRisk: boolean  // sisaBudget <= 0
}

export function calculateAllowance(input: AllowanceInput): AllowanceResult {
  const {
    totalPemasukan,
    targetTabungan,
    tagihan_tetap_total,
    pengeluaranVariabelTerpakai,
    sisaHari,
    terpakai_hari_ini,
  } = input

  const budgetVariabel = totalPemasukan - targetTabungan - tagihan_tetap_total
  const sisaBudget = budgetVariabel - pengeluaranVariabelTerpakai
  const jatahHarian = sisaHari > 0 ? Math.floor(sisaBudget / sisaHari) : 0
  const sisaHariIni = jatahHarian - terpakai_hari_ini

  return {
    budgetVariabel,
    sisaBudget,
    jatahHarian,
    sisaHariIni,
    isOverBudget: sisaHariIni < 0,
    isSavingsAtRisk: sisaBudget <= 0,
  }
}

export interface WalletAllowanceInput {
  totalSaldo: number
  targetTabungan: number
  realizedSavings?: number
  tagihanBelumBayar: number
  sisaHari: number
  terpakaiHariIni: number
  dailyCap?: number
}

export interface WalletAllowanceResult {
  budget_variabel: number
  sisa_budget: number
  sisa_hari: number
  jatah_harian: number
  terpakai_hari_ini: number
  sisa_hari_ini: number
  savings_target: number
  realized_savings: number
  remaining_savings_target: number
  total_saldo: number
  is_over_budget: boolean
  is_savings_at_risk: boolean
  is_safe: boolean
}

export function sumUnpaidActiveBills(
  bills: Array<{ id: string; amount: number; is_active: boolean }>,
  paidBillIds: Set<string>,
): number {
  return bills
    .filter((b) => b.is_active && !paidBillIds.has(b.id))
    .reduce((sum, b) => sum + (Number(b.amount) || 0), 0)
}

/**
 * Computes daily allowance and remaining budget directly from active wallet balances,
 * ensuring any wallet balance adjustment or transaction stays synchronized.
 */
export function calculateWalletAllowance(input: WalletAllowanceInput): WalletAllowanceResult {
  const safeSisaHari = Math.max(1, Math.floor(input.sisaHari))
  const terpakaiHariIni = Math.max(0, Number(input.terpakaiHariIni) || 0)
  const targetTabungan = Math.max(0, Number(input.targetTabungan) || 0)
  const realizedSavings = Math.max(0, Number(input.realizedSavings) || 0)
  const remainingSavingsTarget = Math.max(0, targetTabungan - realizedSavings)
  const tagihanBelumBayar = Math.max(0, Number(input.tagihanBelumBayar) || 0)
  const totalSaldo = Number(input.totalSaldo) || 0
  const manualCap = Math.max(0, Number(input.dailyCap) || 0)

  const sisaBudget = totalSaldo - remainingSavingsTarget - tagihanBelumBayar
  // Add back today's variable spending before dividing so jatah_harian doesn't shrink mid-day
  const budgetAwalHari = sisaBudget + terpakaiHariIni
  const autoJatahHarian = Math.max(0, Math.floor(budgetAwalHari / safeSisaHari))
  const jatahHarian = manualCap > 0 ? manualCap : autoJatahHarian
  const sisaHariIni = jatahHarian - terpakaiHariIni

  return {
    budget_variabel: sisaBudget,
    sisa_budget: sisaBudget,
    sisa_hari: safeSisaHari,
    jatah_harian: jatahHarian,
    terpakai_hari_ini: terpakaiHariIni,
    sisa_hari_ini: sisaHariIni,
    savings_target: targetTabungan,
    realized_savings: realizedSavings,
    remaining_savings_target: remainingSavingsTarget,
    total_saldo: totalSaldo,
    is_over_budget: sisaHariIni < 0,
    is_savings_at_risk: sisaBudget <= 0,
    is_safe: sisaHariIni >= 0,
  }
}

export interface SavingsTransferTx {
  type: string
  amount: number
  wallet_id?: string | null
  to_wallet_id?: string | null
  occurred_on: string
  note?: string | null
  deleted_at?: string | null
}

/**
 * Computes net savings transferred into the Tabungan wallet(s) during the active period,
 * excluding automatic month-start rollover transfers.
 */
export function computeRealizedPeriodSavings(
  transactions: SavingsTransferTx[],
  savingsWalletIds: Set<string>,
  startDate: string,
  endDate: string,
): number {
  if (savingsWalletIds.size === 0) return 0
  let net = 0
  for (const tx of transactions) {
    if (tx.deleted_at || tx.type !== 'transfer') continue
    if (tx.occurred_on < startDate || tx.occurred_on > endDate) continue
    if ((tx.note ?? '').startsWith(AUTO_ROLLOVER_NOTE_PREFIX)) continue

    const amount = Number(tx.amount) || 0
    if (tx.to_wallet_id && savingsWalletIds.has(tx.to_wallet_id)) {
      net += amount
    }
    if (tx.wallet_id && savingsWalletIds.has(tx.wallet_id)) {
      net -= amount
    }
  }
  return Math.max(0, net)
}

export interface WalletTx {
  type: string
  amount: number
  wallet_id?: string | null
  to_wallet_id?: string | null
  deleted_at?: string | null
}

export function getWalletBalance(
  wallet: { id?: string; initial_balance: number },
  transactions: WalletTx[]
): number {
  let balance = wallet.initial_balance
  for (const tx of transactions) {
    if (tx.deleted_at) continue
    if (tx.type === 'income' && tx.wallet_id === wallet.id) {
      balance += tx.amount
    } else if (tx.type === 'expense' && tx.wallet_id === wallet.id) {
      balance -= tx.amount
    } else if (tx.type === 'transfer') {
      if (tx.wallet_id === wallet.id) balance -= tx.amount
      if (tx.to_wallet_id === wallet.id) balance += tx.amount
    }
  }
  return balance
}
