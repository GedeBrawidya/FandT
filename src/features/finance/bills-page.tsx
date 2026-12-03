import { useState, useMemo } from 'react'
import { useBills, useBillPayments, useDeleteBill } from '@/features/finance/hooks/use-bills'
import { BillFormModal } from '@/features/finance/components/bill-form-modal'
import { confirmDialog } from '@/components/ui/confirm-dialog'
import { PayBillModal } from '@/features/finance/components/pay-bill-modal'
import { Skeleton } from '@/components/ui/skeleton'
import { formatRupiah } from '@/lib/format'
import type { Bill } from '@/types/database'
import { Plus, CheckCircle2, Clock, Pencil, Trash2, CalendarClock } from 'lucide-react'

export function BillsPage() {
  const { data: bills = [], isLoading } = useBills()
  const { data: payments = [] } = useBillPayments()
  const deleteBill = useDeleteBill()

  const [formModalOpen, setFormModalOpen] = useState(false)
  const [editingBill, setEditingBill] = useState<Bill | null>(null)
  const [payingBill, setPayingBill] = useState<Bill | null>(null)

  const paidBillIds = useMemo(() => {
    return new Set(payments.map((p) => p.bill_id))
  }, [payments])

  const totalBillsAmount = bills.reduce((acc, b) => acc + (b.is_active ? b.amount : 0), 0)
  const paidCount = bills.filter((b) => paidBillIds.has(b.id)).length
  const unpaidCount = bills.length - paidCount

  return (
    <div className="space-y-6 pb-8 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-1">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100">
            Tagihan Rutin & Kewajiban
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400">
            Tagihan tetap otomatis disisihkan di awal periode agar perhitungan jatah harian tetap akurat.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingBill(null)
            setFormModalOpen(true)
          }}
          className="lisso-btn-black self-start gap-1.5"
        >
          <Plus size={15} />
          <span>Tambah Tagihan</span>
        </button>
      </div>

      {/* Top Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
        <div className="lisso-card p-5 sm:p-6 space-y-1.5">
          <span className="text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider">
            Total Tagihan Aktif
          </span>
          <p className="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100 tabular-nums">
            {formatRupiah(totalBillsAmount)}
          </p>
          <p className="text-xs text-stone-500 dark:text-stone-400">Dialokasikan per siklus</p>
        </div>

        <div className="lisso-card p-5 sm:p-6 space-y-1.5">
          <span className="text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider">
            Sudah Dibayar
          </span>
          <span className="block text-2xl sm:text-3xl font-extrabold tracking-tight text-emerald-600 dark:text-emerald-400">
            {paidCount} Tagihan
          </span>
          <p className="text-xs text-stone-500 dark:text-stone-400">Tercatat pada periode aktif</p>
        </div>

        <div className="lisso-card p-5 sm:p-6 space-y-1.5">
          <span className="text-xs font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider">
            Belum Dibayar
          </span>
          <span className="block text-2xl sm:text-3xl font-extrabold tracking-tight text-amber-600 dark:text-amber-400">
            {unpaidCount} Tagihan
          </span>
          <p className="text-xs text-stone-500 dark:text-stone-400">Pantau tanggal jatuh tempo</p>
        </div>
      </div>

      {/* Bills List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-lg font-extrabold text-stone-900 dark:text-stone-100">
            Daftar Tagihan
          </h2>
          <span className="text-xs text-stone-500 dark:text-stone-400 font-medium">
            {bills.length} tagihan
          </span>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-20 w-full rounded-2xl" />
          </div>
        ) : bills.length === 0 ? (
          <div className="lisso-card p-10 text-center flex flex-col items-center justify-center gap-3">
            <div className="h-12 w-12 rounded-2xl bg-stone-100 dark:bg-white/[0.06] flex items-center justify-center text-stone-400">
              <CalendarClock size={22} />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-extrabold text-stone-900 dark:text-stone-100">
                Belum ada tagihan rutin
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 max-w-sm mx-auto">
                Tambahkan tagihan bulanan seperti WiFi, listrik, kos, atau langganan agar jatah harian lebih akurat.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingBill(null)
                setFormModalOpen(true)
              }}
              className="lisso-btn-black text-xs mt-1"
            >
              Tambah Tagihan Pertama
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {bills.map((bill) => {
              const isPaid = paidBillIds.has(bill.id)
              return (
                <div
                  key={bill.id}
                  className="lisso-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-stone-300 dark:hover:border-stone-700 transition-all"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`h-11 w-11 rounded-2xl flex items-center justify-center font-bold text-base shrink-0 ${
                        isPaid
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300'
                      }`}
                    >
                      {isPaid ? <CheckCircle2 size={20} /> : <Clock size={20} />}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-extrabold text-stone-900 dark:text-stone-100 truncate">
                          {bill.name}
                        </h3>
                        <span className={isPaid ? 'lisso-pill-green' : 'lisso-pill-amber'}>
                          {isPaid ? 'Lunas' : 'Belum Bayar'}
                        </span>
                      </div>
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        Jatuh tempo tanggal {bill.due_day ?? '-'} •{' '}
                        {bill.recurrence === 'monthly' ? 'Bulanan' : 'Sekali'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-stone-100 dark:border-stone-800">
                    <div className="text-left sm:text-right">
                      <p className="text-base font-extrabold text-stone-900 dark:text-stone-100 tabular-nums">
                        {formatRupiah(bill.amount)}
                      </p>
                      <p className="text-[10px] text-stone-400">Tagihan tetap</p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {!isPaid && (
                        <button
                          type="button"
                          onClick={() => setPayingBill(bill)}
                          className="lisso-btn-black text-xs px-4 py-2"
                        >
                          Bayar
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setEditingBill(bill)
                          setFormModalOpen(true)
                        }}
                        aria-label="Ubah tagihan"
                        className="h-9 w-9 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center justify-center text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 transition-colors"
                        title="Ubah"
                      >
                        <Pencil size={15} />
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await confirmDialog({
                            title: 'Hapus Tagihan',
                            description: `Yakin ingin menghapus tagihan "${bill.name}"?`,
                            confirmText: 'Hapus Tagihan',
                            cancelText: 'Batal',
                            variant: 'destructive',
                          })
                          if (!ok) return
                          try {
                            await deleteBill.mutateAsync(bill.id)
                          } catch {
                            // handled by hook toast
                          }
                        }}
                        aria-label="Hapus tagihan"
                        className="h-9 w-9 rounded-full hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center text-stone-400 hover:text-rose-600 transition-colors"
                        title="Hapus"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <BillFormModal
        open={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        initialData={editingBill}
      />

      <PayBillModal
        open={Boolean(payingBill)}
        onClose={() => setPayingBill(null)}
        bill={payingBill}
      />
    </div>
  )
}
