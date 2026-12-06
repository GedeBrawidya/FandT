import { useState } from 'react'
import { differenceInCalendarDays, endOfMonth } from 'date-fns'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useWalletBalances, useWallets } from '@/features/finance/hooks/use-wallets'
import { useDailyAllowance, useBudgetPeriod } from '@/features/finance/hooks/use-allowance'
import { SavingsTransferDialog } from '@/features/finance/components/savings-transfer-dialog'
import { isSavingsWallet } from '@/features/finance/utils/savings-wallet'
import { formatRupiah } from '@/lib/format'
import { ArrowRightLeft } from 'lucide-react'

interface StatItemProps {
  label: string
  value: string
  sub?: string
  color?: string
}

function parseDateOnlyLocal(value: string): Date {
  const [y, m, d] = value.split('-').map(Number)
  if (!y || !m || !d) return endOfMonth(new Date())
  return new Date(y, m - 1, d)
}

function StatItem({ label, value, sub, color }: StatItemProps) {
  return (
    <div className="flex flex-col gap-1 p-3 sm:p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800/40 min-w-0">
      <span className="text-[11px] sm:text-xs font-medium text-stone-500 dark:text-stone-400 truncate">
        {label}
      </span>
      <span
        className={`text-sm sm:text-lg font-extrabold tracking-tight tabular-nums truncate ${
          color ?? 'text-stone-900 dark:text-stone-100'
        }`}
        title={value}
      >
        {value}
      </span>
      {sub && <span className="text-[10.5px] sm:text-[11px] text-stone-500 dark:text-stone-400 truncate">{sub}</span>}
    </div>
  )
}

export function SummaryCard({ date = new Date() }: { date?: Date }) {
  const { data: wallets = [] } = useWallets()
  const { data: walletBalances, isLoading: loadingBalances } = useWalletBalances()
  const { data: allowance, isLoading: loadingAllowance } = useDailyAllowance(date)
  const { data: period, isLoading: loadingPeriod } = useBudgetPeriod()
  const [savingsTransferOpen, setSavingsTransferOpen] = useState(false)

  const isLoading = loadingBalances || loadingAllowance || loadingPeriod

  if (isLoading) {
    return (
      <Card className="p-5 sm:p-6 flex flex-col gap-4">
        <Skeleton className="h-4 w-28" />
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
        </div>
      </Card>
    )
  }

  const totalBalance = (walletBalances ?? []).reduce((acc, w) => acc + (w.balance ?? 0), 0)
  const sisaBudget = allowance?.sisa_budget ?? 0
  const savingsTarget = period?.savings_target ?? allowance?.savings_target ?? 0
  const realizedSavings = allowance?.realized_savings ?? 0
  const remainingSavings = Math.max(0, savingsTarget - realizedSavings)
  const savingsWallet = wallets.find((w) => isSavingsWallet(w)) ?? null
  const fallbackEnd = period?.end_date ? parseDateOnlyLocal(period.end_date) : endOfMonth(new Date())
  const sisaHari =
    allowance?.sisa_hari ?? Math.max(1, differenceInCalendarDays(fallbackEnd, new Date()) + 1)

  const savingsSub =
    savingsTarget <= 0
      ? 'Periode berjalan'
      : remainingSavings === 0
        ? 'Sudah disisihkan'
        : realizedSavings > 0
          ? `Terkumpul ${formatRupiah(realizedSavings)}`
          : 'Belum disisihkan'

  return (
    <Card className="p-5 sm:p-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
          Ringkasan Keuangan
        </span>
        <span className="lisso-pill-neutral">{period ? 'Periode Aktif' : 'Belum Diatur'}</span>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
        <StatItem
          label="Total Saldo"
          value={formatRupiah(totalBalance)}
          sub="Semua dompet aktif"
          color="text-stone-900 dark:text-stone-100"
        />
        <StatItem
          label="Sisa Budget"
          value={formatRupiah(sisaBudget)}
          sub="Budget variabel"
          color={
            sisaBudget < 0
              ? 'text-rose-600 dark:text-rose-400'
              : 'text-stone-900 dark:text-stone-100'
          }
        />
        <div className="flex flex-col gap-1 p-3 sm:p-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800/40 min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-medium text-stone-500 dark:text-stone-400 truncate">
              Rencana Tabungan
            </span>
            {savingsWallet && (
              <button
                type="button"
                onClick={() => setSavingsTransferOpen(true)}
                className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline shrink-0"
                title="Transfer rencana tabungan atau tarik Tabungan Fix"
              >
                <ArrowRightLeft size={10} />
                <span>Transfer</span>
              </button>
            )}
          </div>
          <span
            className="text-sm sm:text-lg font-extrabold tracking-tight tabular-nums truncate text-amber-600 dark:text-amber-400"
            title={formatRupiah(savingsTarget)}
          >
            {formatRupiah(savingsTarget)}
          </span>
          <span className="text-[10.5px] sm:text-[11px] text-stone-500 dark:text-stone-400 truncate">
            {savingsSub}
          </span>
        </div>
        <StatItem
          label="Sisa Hari"
          value={`${sisaHari} Hari`}
          sub="Hingga akhir siklus"
        />
      </div>
      <SavingsTransferDialog
        open={savingsTransferOpen}
        onClose={() => setSavingsTransferOpen(false)}
        savingsWallet={savingsWallet}
        initialMode="deposit"
      />
    </Card>
  )
}
