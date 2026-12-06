import type { Transaction } from '@/types/database'

const FORMULA_TRIGGER_RE = /^[=+\-@\t\r]/

/**
 * Neutralizes CSV/Excel formula injection and quotes/escapes special characters.
 */
export function escapeCsvCell(raw: string | number | null | undefined): string {
  const str = raw == null ? '' : String(raw)
  const safe = FORMULA_TRIGGER_RE.test(str) ? `'${str}` : str
  return `"${safe.replace(/"/g, '""')}"`
}

export function formatTransactionsToCSV(transactions: Transaction[]): string {
  const headers = ['Date', 'Type', 'Amount', 'Category', 'Notes']
  const rows = transactions.map((tx) => {
    const typeLabel =
      tx.type === 'expense' ? 'Expense' : tx.type === 'income' ? 'Income' : 'Transfer'
    const categoryName = tx.category?.name ?? '-'
    return [
      escapeCsvCell(tx.occurred_on),
      escapeCsvCell(typeLabel),
      String(tx.amount),
      escapeCsvCell(categoryName),
      escapeCsvCell(tx.note ?? ''),
    ].join(',')
  })

  return [headers.join(','), ...rows].join('\r\n')
}

export function downloadCSV(filename: string, csvContent: string): void {
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.setAttribute('href', url)
  link.setAttribute('download', filename)
  link.style.visibility = 'hidden'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
