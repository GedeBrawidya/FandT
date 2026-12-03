import { BudgetPeriodSettings } from '@/features/finance/components/budget-period-settings'
import { CategoryList } from '@/features/finance/components/category-list'

export function FinanceSettingsPage() {
  return (
    <div className="space-y-8 pb-8 animate-in fade-in duration-300">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100">
          Pengaturan Keuangan
        </h1>
        <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-1">
          Atur siklus gajian, target tabungan periode, dan kelola kategori transaksi maupun tugas.
        </p>
      </div>

      <BudgetPeriodSettings />

      <div className="space-y-3">
        <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
          Daftar Kategori
        </h2>
        <CategoryList />
      </div>
    </div>
  )
}
