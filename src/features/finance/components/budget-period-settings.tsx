import { useState, useEffect } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  useBudgetPeriod,
  useCreatePeriod,
  useUpdateSavingsTarget,
} from '@/features/finance/hooks/use-allowance'
import { formatDate } from '@/lib/format'
import { Calendar, Target } from 'lucide-react'

export function BudgetPeriodSettings() {
  const { data: period, isLoading } = useBudgetPeriod()
  const updateTargetMutation = useUpdateSavingsTarget()
  const createPeriodMutation = useCreatePeriod()

  const [savingsTarget, setSavingsTarget] = useState<string>('0')
  const [periodStartDay, setPeriodStartDay] = useState<number>(1)

  useEffect(() => {
    if (period) {
      setSavingsTarget(String(period.savings_target ?? 0))
    }
  }, [period])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const targetNum =
      savingsTarget.trim() === '' ? 0 : Math.max(0, parseInt(savingsTarget, 10) || 0)
    try {
      if (period) {
        await updateTargetMutation.mutateAsync({
          periodId: period.id,
          amount: targetNum,
        })
      } else {
        await createPeriodMutation.mutateAsync({
          periodStartDay,
          savingsTarget: targetNum,
        })
      }
    } catch {
      // handled by hook toast
    }
  }

  if (isLoading) {
    return (
      <Card className="p-6 space-y-4">
        <Skeleton className="h-6 w-44" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </Card>
    )
  }

  const isPending = updateTargetMutation.isPending || createPeriodMutation.isPending

  return (
    <Card className="p-5 sm:p-6 space-y-6">
      <div className="flex items-center gap-2">
        <Calendar className="text-amber-600 dark:text-amber-400" size={20} />
        <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
          Pengaturan Periode & Budget
        </h2>
      </div>

      <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/[0.08] space-y-1.5">
        <span className="text-xs text-stone-500 dark:text-stone-400 font-medium">
          Periode Aktif Saat Ini
        </span>
        {period ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-stone-900 dark:text-stone-100">
              {formatDate(period.start_date)} — {formatDate(period.end_date)}
            </span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold border border-emerald-500/30">
              Aktif
            </span>
          </div>
        ) : (
          <p className="text-sm text-amber-700 dark:text-amber-300 font-medium">
            Belum ada periode budget aktif untuk bulan ini. Pilih tanggal gajian di bawah untuk mengaktifkan.
          </p>
        )}
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="savings-target" className="flex items-center gap-1.5 font-semibold">
            <Target size={14} className="text-amber-500" /> Target Tabungan Periode (Rp)
          </Label>
          <Input
            id="savings-target"
            type="number"
            min="0"
            value={savingsTarget}
            onChange={(e) => setSavingsTarget(e.target.value)}
            onBlur={() => {
              if (savingsTarget.trim() === '') setSavingsTarget('0')
            }}
            placeholder="0"
            className="text-base font-semibold"
          />
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Target tabungan otomatis disisihkan sebelum menghitung jatah pengeluaran harian.
          </p>
        </div>

        {!period && (
          <div className="space-y-1.5">
            <Label htmlFor="period-day" className="font-semibold">
              Tanggal Awal Siklus / Gajian
            </Label>
            <Select
              id="period-day"
              value={periodStartDay}
              onChange={(e) => setPeriodStartDay(Number(e.target.value))}
            >
              {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  Tanggal {d} setiap bulan
                </option>
              ))}
            </Select>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Siklus budget akan berjalan dari tanggal ini hingga tanggal sebelum siklus bulan berikutnya.
            </p>
          </div>
        )}

        <Button type="submit" disabled={isPending} className="w-full font-bold">
          {isPending ? 'Menyimpan...' : period ? 'Simpan Pengaturan' : 'Aktifkan Periode Budget'}
        </Button>
      </form>
    </Card>
  )
}
