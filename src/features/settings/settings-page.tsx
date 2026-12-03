import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/app/auth'
import { useTheme } from '@/lib/theme'
import { useTransactions } from '@/features/finance/hooks/use-transactions'
import { formatTransactionsToCSV, downloadCSV } from '@/features/finance/api/export'
import { getUserProfile, saveUserProfile } from '@/features/settings/api/profile'
import { getJakartaDateStr } from '@/lib/format'
import { getFriendlyErrorMessage } from '@/lib/errors'
import { confirmDialog } from '@/components/ui/confirm-dialog'
import { toast } from '@/components/ui/use-toast'
import {
  User,
  Sun,
  Moon,
  Calendar,
  Download,
  Trash2,
  Loader2,
  ArrowRight,
} from 'lucide-react'

export function SettingsPage() {
  const { session, signOut } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: transactions = [] } = useTransactions({})

  const { data: profile, isLoading: loadingProfile } = useQuery({
    queryKey: ['profile', session?.user?.id],
    queryFn: getUserProfile,
    enabled: Boolean(session),
  })

  const [displayName, setDisplayName] = useState(
    session?.user?.user_metadata?.full_name ?? session?.user?.email?.split('@')[0] ?? '',
  )
  const [periodStartDay, setPeriodStartDay] = useState('1')

  useEffect(() => {
    if (profile) {
      if (profile.display_name) setDisplayName(profile.display_name)
      setPeriodStartDay(String(profile.period_start_day ?? 1))
    }
  }, [profile])

  const saveProfileMutation = useMutation({
    mutationFn: saveUserProfile,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['profile'] })
      toast({
        title: 'Profil diperbarui',
        description: 'Nama tampilan dan tanggal siklus budget berhasil disimpan.',
        variant: 'success',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal menyimpan profil',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    const parsedDay = Math.min(28, Math.max(1, parseInt(periodStartDay, 10) || 1))
    setPeriodStartDay(String(parsedDay))
    try {
      await saveProfileMutation.mutateAsync({
        display_name: displayName.trim() || 'Pengguna',
        period_start_day: parsedDay,
      })
    } catch {
      // handled by mutation onError
    }
  }

  const handleExportAll = () => {
    if (transactions.length === 0) {
      toast({
        title: 'Belum ada transaksi',
        description: 'Catat minimal satu transaksi sebelum melakukan ekspor CSV.',
        variant: 'warning',
      })
      return
    }
    const csv = formatTransactionsToCSV(transactions)
    downloadCSV(`fandt-backup-transaksi-${getJakartaDateStr(new Date())}.csv`, csv)
    toast({
      title: 'Ekspor CSV berhasil',
      description: `${transactions.length} transaksi berhasil diunduh.`,
      variant: 'success',
    })
  }

  const handleResetCache = async () => {
    const ok = await confirmDialog({
      title: 'Bersihkan Cache & Keluar',
      description:
        'Semua cache lokal di perangkat ini akan dibersihkan dan akun akan dikeluarkan. Lanjutkan?',
      confirmText: 'Bersihkan & Keluar',
      cancelText: 'Batal',
      variant: 'destructive',
    })
    if (!ok) return
    await signOut()
    localStorage.clear()
    sessionStorage.clear()
    navigate('/login', { replace: true })
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-8 animate-in fade-in duration-300">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100">
          Pengaturan & Profil
        </h1>
        <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-1">
          Kelola profil akun, tema tampilan, siklus budget bulanan, dan cadangan data.
        </p>
      </div>

      {/* Profil Section */}
      <div className="lisso-card p-5 sm:p-7 space-y-5">
        <div className="flex items-center justify-between gap-2 border-b border-stone-200/70 dark:border-white/[0.08] pb-3">
          <div className="flex items-center gap-2">
            <User size={18} className="text-stone-800 dark:text-stone-200" />
            <h2 className="text-base font-extrabold text-stone-900 dark:text-stone-100">
              Profil Pengguna
            </h2>
          </div>
          {loadingProfile && <Loader2 size={15} className="animate-spin text-stone-400" />}
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
                Nama Tampilan
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Nama kamu"
                className="w-full text-base sm:text-xs font-semibold h-11 px-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800/70 text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none focus:border-stone-900 dark:focus:border-white/40"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
                Email Terdaftar
              </label>
              <input
                type="email"
                disabled
                value={session?.user?.email ?? '-'}
                className="w-full text-base sm:text-xs font-semibold h-11 px-3.5 rounded-2xl bg-stone-100/70 dark:bg-white/[0.04] text-stone-500 dark:text-stone-400 border border-stone-200/50 dark:border-white/[0.05] cursor-not-allowed"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
                Tanggal Awal Siklus / Gajian (1–28)
              </label>
              <input
                type="number"
                min={1}
                max={28}
                value={periodStartDay}
                onChange={(e) => setPeriodStartDay(e.target.value)}
                className="w-full text-base sm:text-xs font-semibold h-11 px-3.5 rounded-2xl bg-stone-50 dark:bg-stone-800/70 text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none focus:border-stone-900 dark:focus:border-white/40"
              />
              <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1">
                Menjadi tanggal acuan awal siklus budget bulanan.
              </p>
            </div>

            <div>
              <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
                Zona Waktu
              </label>
              <input
                type="text"
                disabled
                value="Asia/Jakarta (WIB)"
                className="w-full text-base sm:text-xs font-semibold h-11 px-3.5 rounded-2xl bg-stone-100/70 dark:bg-white/[0.04] text-stone-500 dark:text-stone-400 border border-stone-200/50 dark:border-white/[0.05] cursor-not-allowed"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saveProfileMutation.isPending}
              className="lisso-btn-black text-xs w-full sm:w-auto"
            >
              {saveProfileMutation.isPending ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          </div>
        </form>
      </div>

      {/* Tema & Penampilan */}
      <div className="lisso-card p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h2 className="text-base font-extrabold text-stone-900 dark:text-stone-100">
              Tema Tampilan
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Pilih antara Warm Cream Light atau Monochrome Black Dark.
            </p>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="lisso-btn-secondary text-xs gap-2 self-start sm:self-auto shrink-0"
          >
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            <span>{theme === 'light' ? 'Aktifkan Mode Gelap' : 'Aktifkan Mode Terang'}</span>
          </button>
        </div>
      </div>

      {/* Pintasan Kalender & Budget */}
      <div className="lisso-card p-5 sm:p-7 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 shrink-0">
              <Calendar size={18} />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-stone-900 dark:text-stone-100">
                Google Calendar & Pengaturan Budget
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                Tambahkan tugas ke Google Calendar langsung dari halaman detail tugas, atau ubah target tabungan di Pengaturan Keuangan.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/finance/settings')}
            className="lisso-btn-secondary text-xs gap-1.5 self-start sm:self-auto shrink-0"
          >
            <span>Atur Budget</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {/* Manajemen Data & Cadangan */}
      <div className="lisso-card p-5 sm:p-7 space-y-4">
        <div className="border-b border-stone-200/70 dark:border-white/[0.08] pb-3">
          <h2 className="text-base font-extrabold text-stone-900 dark:text-stone-100">
            Manajemen Data & Cadangan
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            Ekspor seluruh catatan transaksi ke CSV atau bersihkan sesi lokal perangkat.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <button
            type="button"
            onClick={handleExportAll}
            className="lisso-btn-secondary text-xs gap-1.5"
          >
            <Download size={15} />
            <span>Ekspor Semua Transaksi (CSV)</span>
          </button>

          <button
            type="button"
            onClick={handleResetCache}
            className="lisso-btn-secondary text-xs gap-1.5 text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300"
          >
            <Trash2 size={15} />
            <span>Bersihkan Cache & Keluar</span>
          </button>
        </div>
      </div>
    </div>
  )
}
