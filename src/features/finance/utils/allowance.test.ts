import { describe, it, expect } from 'vitest'
import {
  calculateAllowance,
  calculateWalletAllowance,
  computeRealizedPeriodSavings,
  getWalletBalance,
  sumUnpaidActiveBills,
} from './allowance'

describe('calculateAllowance', () => {
  it('PRD baseline: pemasukan 3jt, tabungan 500rb, tagihan 1jt, 30 hari, 0 pengeluaran → jatah 50.000', () => {
    const result = calculateAllowance({
      totalPemasukan: 3_000_000,
      targetTabungan: 500_000,
      tagihan_tetap_total: 1_000_000,
      pengeluaranVariabelTerpakai: 0,
      sisaHari: 30,
      terpakai_hari_ini: 0,
    })
    expect(result.budgetVariabel).toBe(1_500_000)
    expect(result.jatahHarian).toBe(50_000)
    expect(result.sisaHariIni).toBe(50_000)
    expect(result.isOverBudget).toBe(false)
    expect(result.isSavingsAtRisk).toBe(false)
  })

  it('carry-over: hemat kemarin → jatah hari ini naik', () => {
    // Spent 30.000 yesterday out of 50.000 → saved 20.000 for future
    // With 15 days left, budget sisa = 1.500.000 - 30.000 = 1.470.000
    // jatah = floor(1.470.000 / 15) = 98.000
    const result = calculateAllowance({
      totalPemasukan: 3_000_000,
      targetTabungan: 500_000,
      tagihan_tetap_total: 1_000_000,
      pengeluaranVariabelTerpakai: 30_000,
      sisaHari: 15,
      terpakai_hari_ini: 0,
    })
    expect(result.sisaBudget).toBe(1_470_000)
    expect(result.jatahHarian).toBe(98_000)
    expect(result.isOverBudget).toBe(false)
  })

  it('saat boros: sisa_hari_ini < 0 → isOverBudget true', () => {
    const result = calculateAllowance({
      totalPemasukan: 3_000_000,
      targetTabungan: 500_000,
      tagihan_tetap_total: 1_000_000,
      pengeluaranVariabelTerpakai: 0,
      sisaHari: 30,
      terpakai_hari_ini: 80_000, // lebih dari jatah 50.000
    })
    expect(result.sisaHariIni).toBe(50_000 - 80_000) // -30.000
    expect(result.isOverBudget).toBe(true)
  })

  it('sisa_budget <= 0 → isSavingsAtRisk true', () => {
    const result = calculateAllowance({
      totalPemasukan: 3_000_000,
      targetTabungan: 500_000,
      tagihan_tetap_total: 1_000_000,
      pengeluaranVariabelTerpakai: 1_600_000, // lebih dari budget variabel
      sisaHari: 10,
      terpakai_hari_ini: 0,
    })
    expect(result.sisaBudget).toBe(-100_000)
    expect(result.isSavingsAtRisk).toBe(true)
  })

  it('sisaHari = 0 → jatah = 0', () => {
    const result = calculateAllowance({
      totalPemasukan: 3_000_000,
      targetTabungan: 500_000,
      tagihan_tetap_total: 1_000_000,
      pengeluaranVariabelTerpakai: 0,
      sisaHari: 0,
      terpakai_hari_ini: 0,
    })
    expect(result.jatahHarian).toBe(0)
    expect(result.sisaHariIni).toBe(0)
  })

  it('savings at risk exact boundary: sisaBudget = 0 → isSavingsAtRisk true', () => {
    const result = calculateAllowance({
      totalPemasukan: 3_000_000,
      targetTabungan: 500_000,
      tagihan_tetap_total: 1_000_000,
      pengeluaranVariabelTerpakai: 1_500_000,
      sisaHari: 10,
      terpakai_hari_ini: 0,
    })
    expect(result.sisaBudget).toBe(0)
    expect(result.isSavingsAtRisk).toBe(true)
  })
})

describe('getWalletBalance', () => {
  const walletId = 'wallet-1'
  const otherWalletId = 'wallet-2'

  it('initial balance only', () => {
    expect(getWalletBalance({ id: walletId, initial_balance: 500_000 }, [])).toBe(500_000)
  })

  it('income increases balance', () => {
    const txs = [{ type: 'income', amount: 100_000, wallet_id: walletId, deleted_at: null }]
    expect(getWalletBalance({ id: walletId, initial_balance: 500_000 }, txs)).toBe(600_000)
  })

  it('expense decreases balance', () => {
    const txs = [{ type: 'expense', amount: 50_000, wallet_id: walletId, deleted_at: null }]
    expect(getWalletBalance({ id: walletId, initial_balance: 500_000 }, txs)).toBe(450_000)
  })

  it('transfer tidak mempengaruhi jatah harian (transfer out decreases, transfer in increases)', () => {
    const txs = [
      { type: 'transfer', amount: 100_000, wallet_id: walletId, to_wallet_id: otherWalletId, deleted_at: null },
    ]
    expect(getWalletBalance({ id: walletId, initial_balance: 500_000 }, txs)).toBe(400_000)
    expect(getWalletBalance({ id: otherWalletId, initial_balance: 200_000 }, txs)).toBe(300_000)
  })

  it('soft-deleted transactions are ignored', () => {
    const txs = [
      { type: 'expense', amount: 50_000, wallet_id: walletId, deleted_at: '2026-01-01T00:00:00Z' },
    ]
    expect(getWalletBalance({ id: walletId, initial_balance: 500_000 }, txs)).toBe(500_000)
  })

  it('combined: income + expense + transfer', () => {
    const txs = [
      { type: 'income', amount: 1_000_000, wallet_id: walletId, deleted_at: null },
      { type: 'expense', amount: 200_000, wallet_id: walletId, deleted_at: null },
      { type: 'transfer', amount: 100_000, wallet_id: walletId, to_wallet_id: otherWalletId, deleted_at: null },
    ]
    // 500.000 + 1.000.000 - 200.000 - 100.000 = 1.200.000
    expect(getWalletBalance({ id: walletId, initial_balance: 500_000 }, txs)).toBe(1_200_000)
  })
})

describe('calculateWalletAllowance & sumUnpaidActiveBills', () => {
  it('recomputes sisa_budget and jatah_harian when wallet balance changes', () => {
    const beforeEdit = calculateWalletAllowance({
      totalSaldo: 3_447_000,
      targetTabungan: 1_500_000,
      tagihanBelumBayar: 550_000,
      sisaHari: 29,
      terpakaiHariIni: 90_000,
      dailyCap: 0,
    })
    expect(beforeEdit.sisa_budget).toBe(1_397_000)
    // (1.397.000 + 90.000) / 29 = 51.275
    expect(beforeEdit.jatah_harian).toBe(51_275)
    expect(beforeEdit.sisa_hari_ini).toBe(51_275 - 90_000)
    expect(beforeEdit.is_over_budget).toBe(true)

    // User adds +Rp 600.000 directly to wallet initial balance
    const afterEdit = calculateWalletAllowance({
      totalSaldo: 4_047_000,
      targetTabungan: 1_500_000,
      tagihanBelumBayar: 550_000,
      sisaHari: 29,
      terpakaiHariIni: 90_000,
      dailyCap: 0,
    })
    expect(afterEdit.sisa_budget).toBe(1_997_000)
    // (1.997.000 + 90.000) / 29 = 71.965
    expect(afterEdit.jatah_harian).toBe(71_965)
    expect(afterEdit.sisa_hari_ini).toBe(71_965 - 90_000)
  })

  it('keeps jatah_harian stable within the same day after spending today', () => {
    const startOfDay = calculateWalletAllowance({
      totalSaldo: 3_000_000,
      targetTabungan: 1_500_000,
      tagihanBelumBayar: 0,
      sisaHari: 30,
      terpakaiHariIni: 0,
      dailyCap: 0,
    })
    expect(startOfDay.jatah_harian).toBe(50_000)
    expect(startOfDay.sisa_hari_ini).toBe(50_000)

    const afterLunch = calculateWalletAllowance({
      totalSaldo: 2_980_000,
      targetTabungan: 1_500_000,
      tagihanBelumBayar: 0,
      sisaHari: 30,
      terpakaiHariIni: 20_000,
      dailyCap: 0,
    })
    expect(afterLunch.jatah_harian).toBe(50_000)
    expect(afterLunch.sisa_hari_ini).toBe(30_000)
    expect(afterLunch.sisa_budget).toBe(1_480_000)
  })

  it('excludes paid bills and inactive bills from unpaid bill total', () => {
    const bills = [
      { id: 'b1', amount: 350_000, is_active: true },
      { id: 'b2', amount: 200_000, is_active: true },
      { id: 'b3', amount: 100_000, is_active: false },
    ]
    const unpaid = sumUnpaidActiveBills(bills, new Set(['b1']))
    expect(unpaid).toBe(200_000)
  })

  it('uses manual dailyCap when > 0 and marks savings at risk when sisa_budget <= 0', () => {
    const res = calculateWalletAllowance({
      totalSaldo: 1_000_000,
      targetTabungan: 1_500_000,
      tagihanBelumBayar: 0,
      sisaHari: 10,
      terpakaiHariIni: 20_000,
      dailyCap: 75_000,
    })
    expect(res.sisa_budget).toBe(-500_000)
    expect(res.jatah_harian).toBe(75_000)
    expect(res.sisa_hari_ini).toBe(55_000)
    expect(res.is_savings_at_risk).toBe(true)
    expect(res.is_over_budget).toBe(false)
  })

  it('does not double-deduct savings target once transferred from bank wallet to Tabungan', () => {
    // Before transfer: BRI 3jt, target 500rb -> sisa_budget 2.5jt
    const before = calculateWalletAllowance({
      totalSaldo: 3_000_000,
      targetTabungan: 500_000,
      realizedSavings: 0,
      tagihanBelumBayar: 0,
      sisaHari: 10,
      terpakaiHariIni: 0,
    })
    expect(before.sisa_budget).toBe(2_500_000)
    expect(before.remaining_savings_target).toBe(500_000)

    // After transferring 500rb from BRI to Tabungan: BRI 2.5jt, realizedSavings 500rb -> sisa_budget stays 2.5jt
    const after = calculateWalletAllowance({
      totalSaldo: 2_500_000,
      targetTabungan: 500_000,
      realizedSavings: 500_000,
      tagihanBelumBayar: 0,
      sisaHari: 10,
      terpakaiHariIni: 0,
    })
    expect(after.sisa_budget).toBe(2_500_000)
    expect(after.remaining_savings_target).toBe(0)
  })

  it('computeRealizedPeriodSavings sums period transfers into Tabungan and excludes auto-rollover', () => {
    const savingsIds = new Set(['tabungan-1'])
    const realized = computeRealizedPeriodSavings(
      [
        {
          type: 'transfer',
          amount: 1_000_000,
          wallet_id: 'bri',
          to_wallet_id: 'tabungan-1',
          occurred_on: '2026-12-01',
          note: '[Auto Rollover Tabungan] Sisa BRI bulan lalu',
          deleted_at: null,
        },
        {
          type: 'transfer',
          amount: 500_000,
          wallet_id: 'bri',
          to_wallet_id: 'tabungan-1',
          occurred_on: '2026-12-05',
          note: 'Realisasi rencana tabungan',
          deleted_at: null,
        },
        {
          type: 'transfer',
          amount: 100_000,
          wallet_id: 'tabungan-1',
          to_wallet_id: 'bri',
          occurred_on: '2026-12-06',
          note: 'Tarik darurat',
          deleted_at: null,
        },
      ],
      savingsIds,
      '2026-12-01',
      '2026-12-31',
    )
    expect(realized).toBe(400_000)
  })
})
