import { useState, useMemo, useEffect } from 'react'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  useTransactions,
  useSoftDeleteTransaction,
  useUndoDeleteTransaction,
} from '@/features/finance/hooks/use-transactions'
import { useCategories } from '@/features/finance/hooks/use-categories'
import { TransactionForm } from '@/features/finance/components/transaction-form'
import { formatRupiah, formatDate } from '@/lib/format'
import type { Transaction } from '@/types/database'
import { confirmDialog } from '@/components/ui/confirm-dialog'
import { runViewTransition, sharedElementStyle } from '@/lib/view-transition'
import type { DateFilterValue } from '@/features/finance/components/date-filter-popover'
import {
  Trash2,
  Edit2,
  RotateCcw,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowLeftRight,
  Receipt,
} from 'lucide-react'

interface TransactionListProps {
  dateFilter?: DateFilterValue
}

export function TransactionList({ dateFilter }: TransactionListProps = {}) {
  const [typeFilter, setTypeFilter] = useState<'all' | 'expense' | 'income' | 'transfer'>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [lastDeletedId, setLastDeletedId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [undoTimer, setUndoTimer] = useState<ReturnType<typeof setTimeout> | null>(null)

  const categoryKind =
    typeFilter === 'expense' || typeFilter === 'income' ? typeFilter : undefined
  const { data: rawCategories = [] } = useCategories(categoryKind)
  const financeCategories = useMemo(
    () => rawCategories.filter((c) => c.kind !== 'task'),
    [rawCategories],
  )

  const { data: transactions = [], isLoading } = useTransactions({
    type: typeFilter === 'all' ? undefined : typeFilter,
    categoryId:
      typeFilter === 'transfer' || categoryFilter === 'all' ? undefined : categoryFilter,
    start: dateFilter?.start,
    end: dateFilter?.end,
  })

  const softDeleteMutation = useSoftDeleteTransaction()
  const undoDeleteMutation = useUndoDeleteTransaction()

  useEffect(() => {
    return () => {
      if (undoTimer) clearTimeout(undoTimer)
    }
  }, [undoTimer])

  const handleTypeChange = (nextType: 'all' | 'expense' | 'income' | 'transfer') => {
    runViewTransition(() => {
      setTypeFilter(nextType)
      setCategoryFilter('all')
    })
  }

  const handleDelete = async (id: string) => {
    const ok = await confirmDialog({
      title: 'Hapus Transaksi',
      description: 'Yakin ingin menghapus catatan transaksi ini?',
      confirmText: 'Hapus',
      cancelText: 'Batal',
      variant: 'destructive',
    })
    if (!ok) return
    setDeletingId(id)
    await new Promise((resolve) => setTimeout(resolve, 180))
    try {
      await softDeleteMutation.mutateAsync(id)
      setLastDeletedId(id)

      if (undoTimer) clearTimeout(undoTimer)
      const timer = setTimeout(() => {
        setLastDeletedId(null)
      }, 5000)
      setUndoTimer(timer)
    } catch {
      // handled by hook toast
    } finally {
      setDeletingId(null)
    }
  }

  const handleUndo = async () => {
    if (!lastDeletedId) return
    try {
      await undoDeleteMutation.mutateAsync(lastDeletedId)
      setLastDeletedId(null)
      if (undoTimer) clearTimeout(undoTimer)
    } catch {
      // handled by hook toast
    }
  }

  const handleEdit = (tx: Transaction) => {
    runViewTransition(() => {
      setEditingTransaction(tx)
      setIsFormOpen(true)
    })
  }

  const groupedTransactions = useMemo(() => {
    const groups: { [date: string]: { date: string; items: Transaction[]; dayTotal: number } } = {}

    for (const tx of transactions) {
      const d = tx.occurred_on
      if (!groups[d]) {
        groups[d] = { date: d, items: [], dayTotal: 0 }
      }
      groups[d].items.push(tx)
      if (tx.type === 'expense') {
        groups[d].dayTotal -= tx.amount
      } else if (tx.type === 'income') {
        groups[d].dayTotal += tx.amount
      }
    }

    return Object.values(groups).sort((a, b) => b.date.localeCompare(a.date))
  }, [transactions])

  return (
    <div className="space-y-4">
      {/* Undo Banner cleared cleanly from mobile FAB & dock */}
      {lastDeletedId && (
        <div className="fixed bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.9rem)] left-3 right-20 sm:left-auto sm:right-6 md:bottom-6 z-50 flex items-center justify-between gap-3 p-3 rounded-2xl bg-stone-900/95 dark:bg-stone-100/95 backdrop-blur-xl border border-white/15 shadow-2xl">
          <span className="text-xs font-semibold text-white dark:text-stone-900">
            Transaksi dihapus
          </span>
          <button
            type="button"
            onClick={handleUndo}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-400 text-stone-950 font-bold rounded-xl text-xs hover:bg-amber-300 transition shrink-0"
          >
            <RotateCcw size={13} /> Pulihkan
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="space-y-2">
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'expense', label: 'Pengeluaran' },
              { id: 'income', label: 'Pemasukan' },
              { id: 'transfer', label: 'Transfer' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleTypeChange(item.id)}
              className={`shrink-0 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                typeFilter === item.id
                  ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 shadow-sm'
                  : 'bg-white dark:bg-stone-900 border border-stone-200/70 dark:border-white/[0.08] text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-stone-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {financeCategories.length > 0 && typeFilter !== 'transfer' && (
          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                categoryFilter === 'all'
                  ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                  : 'text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
              }`}
            >
              Semua Kategori
            </button>
            {financeCategories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryFilter(c.id)}
                className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  categoryFilter === c.id
                    ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                    : 'text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: c.color }} />
                <span>{c.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Transactions List */}
      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
        </div>
      ) : groupedTransactions.length === 0 ? (
        <Card className="p-8 text-center flex flex-col items-center justify-center gap-3">
          <Receipt size={32} className="text-stone-400" />
          <p className="text-sm font-semibold text-stone-600 dark:text-stone-300">
            Belum ada riwayat transaksi untuk filter ini.
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {groupedTransactions.map((group) => (
            <div key={group.date} className="space-y-2">
              <div className="flex items-center justify-between px-1 text-xs text-stone-500 dark:text-stone-400">
                <span className="font-semibold">{formatDate(group.date)}</span>
                <span
                  className={`tabular-nums font-bold ${
                    group.dayTotal < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {group.dayTotal < 0
                    ? `-${formatRupiah(Math.abs(group.dayTotal))}`
                    : `+${formatRupiah(group.dayTotal)}`}
                </span>
              </div>

              <div className="space-y-2">
                {group.items.map((tx, itemIdx) => {
                  const isExpense = tx.type === 'expense'
                  const isIncome = tx.type === 'income'
                  const isEditingThis = isFormOpen && editingTransaction?.id === tx.id
                  const isDeletingThis = deletingId === tx.id
                  const staggerDelay = `${Math.min(itemIdx, 12) * 35}ms`

                  return (
                    <Card
                      key={tx.id}
                      style={{
                        ...(isEditingThis ? undefined : sharedElementStyle(`tx-card-${tx.id}`)),
                        ['--tx-delay' as string]: staggerDelay,
                      }}
                      className={`tx-stagger-item group p-3 sm:p-3.5 flex items-center justify-between gap-2.5 border border-stone-200/80 dark:border-white/[0.08] hover:border-stone-300 dark:hover:border-white/[0.16] transition-all duration-200 ${
                        isDeletingThis ? 'opacity-0 scale-95 -translate-x-2 pointer-events-none' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                        <div
                          className={`p-2 rounded-xl shrink-0 ${
                            isExpense
                              ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                              : isIncome
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                              : 'bg-sky-500/10 text-sky-600 dark:text-sky-400'
                          }`}
                        >
                          {isExpense ? (
                            <ArrowUpRight size={16} />
                          ) : isIncome ? (
                            <ArrowDownLeft size={16} />
                          ) : (
                            <ArrowLeftRight size={16} />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            {tx.category && (
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: tx.category.color }}
                              />
                            )}
                            <span className="text-xs sm:text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                              {tx.category
                                ? tx.category.name
                                : tx.type === 'transfer'
                                ? 'Transfer Dompet'
                                : 'Tanpa Kategori'}
                            </span>
                          </div>
                          {tx.note && (
                            <p className="text-[11px] sm:text-xs text-stone-500 dark:text-stone-400 truncate mt-0.5">
                              {tx.note}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        <span
                          className={`text-xs sm:text-sm font-bold tabular-nums ${
                            isExpense
                              ? 'text-rose-600 dark:text-rose-400'
                              : isIncome
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-sky-600 dark:text-sky-400'
                          }`}
                        >
                          {isExpense ? '-' : isIncome ? '+' : ''}
                          {formatRupiah(tx.amount)}
                        </span>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleEdit(tx)
                            }}
                            className="h-8 w-8 rounded-lg flex items-center justify-center text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 border border-stone-200/70 dark:border-white/[0.08] transition-colors"
                            title="Ubah transaksi"
                            aria-label="Ubah transaksi"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDelete(tx.id)
                            }}
                            className="h-8 w-8 rounded-lg flex items-center justify-center text-rose-500 hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 border border-rose-200/60 dark:border-rose-900/40 transition-colors"
                            title="Hapus transaksi"
                            aria-label="Hapus transaksi"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </Card>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <TransactionForm
        open={isFormOpen}
        onClose={() =>
          runViewTransition(() => {
            setIsFormOpen(false)
            setEditingTransaction(null)
          })
        }
        transaction={editingTransaction}
      />
    </div>
  )
}
