import { describe, it, expect } from 'vitest'
import { escapeCsvCell, formatTransactionsToCSV } from './export'
import type { Transaction } from '@/types/database'

describe('CSV export & formula injection protection', () => {
  it('prefixes formula-triggering characters with a single quote', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe(`"'=SUM(A1:A2)"`)
    expect(escapeCsvCell('+1234')).toBe(`"'+1234"`)
    expect(escapeCsvCell('-100')).toBe(`"'-100"`)
    expect(escapeCsvCell('@evil')).toBe(`"'@evil"`)
  })

  it('escapes double quotes and commas safely', () => {
    expect(escapeCsvCell('Makan "siang", enak')).toBe(`"Makan ""siang"", enak"`)
  })

  it('formats transactions cleanly with neutralized notes and categories', () => {
    const tx = {
      id: '1',
      user_id: 'u1',
      created_at: '',
      updated_at: '',
      type: 'expense',
      amount: 50000,
      wallet_id: 'w1',
      to_wallet_id: null,
      category_id: 'c1',
      bill_id: null,
      occurred_on: '2026-12-07',
      note: '=HYPERLINK("http://evil.com","click")',
      deleted_at: null,
      category: { name: 'Makan "Luar"' },
    } as unknown as Transaction

    const csv = formatTransactionsToCSV([tx])
    const lines = csv.split('\r\n')
    expect(lines[0]).toBe('Date,Type,Amount,Category,Notes')
    expect(lines[1]).toBe(
      `"2026-12-07","Expense",50000,"Makan ""Luar""","'=HYPERLINK(""http://evil.com"",""click"")"`,
    )
  })
})
