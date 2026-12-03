import { useMemo } from 'react'
import { startOfMonth, endOfMonth } from 'date-fns'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useTransactions } from '@/features/finance/hooks/use-transactions'
import { useBudgetPeriod } from '@/features/finance/hooks/use-allowance'
import { formatRupiah } from '@/lib/format'
import { PieChart } from 'lucide-react'

function parseDateOnly(value: string): Date {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function TopCategoriesCard() {
  const { data: period } = useBudgetPeriod()

  const range = useMemo(() => {
    if (period) {
      return {
        start: parseDateOnly(period.start_date),
        end: parseDateOnly(period.end_date),
      }
    }
    const now = new Date()
    return { start: startOfMonth(now), end: endOfMonth(now) }
  }, [period])

  const { data: transactions = [], isLoading } = useTransactions({
    type: 'expense',
    start: range.start,
    end: range.end,
  })

  const categorySpending = useMemo(() => {
    const map = new Map<string, { catId: string; name: string; color: string; total: number }>()

    for (const tx of transactions) {
      if (tx.deleted_at || tx.type !== 'expense') continue
      const catId = tx.category_id || 'uncategorized'
      const name = tx.category?.name || 'Tanpa Kategori'
      const color = tx.category?.color || '#94a3b8'

      const existing = map.get(catId) || { catId, name, color, total: 0 }
      existing.total += tx.amount
      map.set(catId, existing)
    }

    const list = Array.from(map.values()).sort((a, b) => b.total - a.total)
    const grandTotal = list.reduce((acc, c) => acc + c.total, 0)
    return { list: list.slice(0, 5), grandTotal }
  }, [transactions])

  if (isLoading) {
    return (
      <Card className="p-5 sm:p-6 space-y-4">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-20 w-full" />
      </Card>
    )
  }

  return (
    <Card className="p-5 sm:p-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <PieChart size={18} className="text-stone-700 dark:text-stone-300" />
          <span className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
            Kategori Pengeluaran Terbesar
          </span>
        </div>
        <span className="lisso-pill-neutral">Periode Ini</span>
      </div>

      {categorySpending.list.length === 0 ? (
        <div className="py-10 text-center flex flex-col items-center justify-center gap-1.5 text-stone-400">
          <p className="text-xs font-semibold text-stone-600 dark:text-stone-300">
            Belum ada data pengeluaran
          </p>
          <p className="text-[11px] text-stone-500 dark:text-stone-400">
            Pengeluaran yang dicatat pada periode ini akan dirangkum di sini.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5 pt-1">
          {categorySpending.list.map((cat) => {
            const pct =
              categorySpending.grandTotal > 0
                ? Math.round((cat.total / categorySpending.grandTotal) * 100)
                : 0

            return (
              <div key={cat.catId} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="font-semibold text-stone-800 dark:text-stone-200 truncate">
                      {cat.name}
                    </span>
                  </div>
                  <span className="font-extrabold text-stone-900 dark:text-stone-100 tabular-nums shrink-0">
                    {formatRupiah(cat.total)} ({pct}%)
                  </span>
                </div>
                <div className="w-full bg-stone-200/80 dark:bg-stone-800 rounded-full h-2 overflow-hidden">
                  <div
                    className="h-2 rounded-full transition-all duration-300"
                    style={{ width: `${pct}%`, backgroundColor: cat.color }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}
