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
  const tagihanBelumBayar = Math.max(0, Number(input.tagihanBelumBayar) || 0)
  const totalSaldo = Number(input.totalSaldo) || 0
  const manualCap = Math.max(0, Number(input.dailyCap) || 0)

  const sisaBudget = totalSaldo - targetTabungan - tagihanBelumBayar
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
    total_saldo: totalSaldo,
    is_over_budget: sisaHariIni < 0,
    is_savings_at_risk: sisaBudget <= 0,
    is_safe: sisaHariIni >= 0,
  }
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
