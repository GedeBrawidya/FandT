import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DailyAllowanceCard } from '@/features/finance/components/daily-allowance-card'
import { SummaryCard } from '@/features/finance/components/summary-card'
import { SpendingChart } from '@/features/finance/components/spending-chart'
import { TopCategoriesCard } from '@/features/finance/components/top-categories-card'
import { QuickAddSheet } from '@/features/finance/components/quick-add-sheet'
import { Plus, ArrowRightLeft, CalendarClock, Wallet, Settings } from 'lucide-react'

export function FinancePage() {
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const navigate = useNavigate()

  const quickNav = [
    { label: 'Transaksi', path: '/finance/transactions', icon: ArrowRightLeft },
    { label: 'Dompet', path: '/finance/wallets', icon: Wallet },
    { label: 'Tagihan', path: '/finance/bills', icon: CalendarClock },
    { label: 'Pengaturan', path: '/finance/settings', icon: Settings },
  ]

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0 mb-1">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100">
            Keuangan & Budget
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400">
            Pantau jatah harian, riwayat transaksi, tagihan, dan saldo dompet secara langsung.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setQuickAddOpen(true)}
          className="lisso-btn-black self-start gap-1.5"
        >
          <Plus size={15} />
          <span>Catat Transaksi</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        <DailyAllowanceCard onSetupPeriod={() => navigate('/finance/settings')} />
        <SummaryCard />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {quickNav.map((item) => {
          const Icon = item.icon
          return (
            <Link
              key={item.path}
              to={item.path}
              className="lisso-card p-3.5 sm:p-4 flex flex-col items-center justify-center gap-2 text-center hover:bg-[#F3EEE6] dark:hover:bg-[#1a1a1a] transition-colors group"
            >
              <div className="p-2.5 rounded-2xl bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 transition-colors">
                <Icon size={18} />
              </div>
              <span className="text-xs font-bold text-stone-900 dark:text-stone-100">{item.label}</span>
            </Link>
          )
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SpendingChart />
        <TopCategoriesCard />
      </div>

      <QuickAddSheet open={quickAddOpen} onClose={() => setQuickAddOpen(false)} />
    </div>
  )
}
