import { useEffect, useState } from 'react'
import { Outlet, NavLink, Navigate, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/app/auth'
import { useTheme } from '@/lib/theme'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { FandtLogo } from '@/components/fandt-logo'
import { QuickAddSheet } from '@/features/finance/components/quick-add-sheet'
import {
  Home,
  CheckSquare,
  Wallet,
  FileText,
  Calendar,
  Sun,
  Moon,
  Plus,
  Loader2,
  WifiOff,
} from 'lucide-react'

const DESKTOP_NAV_ITEMS = [
  { to: '/', label: 'Beranda', end: true },
  { to: '/tasks', label: 'Tugas', end: false },
  { to: '/productivity', label: 'Catatan', end: false },
  { to: '/calendar', label: 'Agenda', end: false },
  { to: '/finance', label: 'Keuangan', end: false },
  { to: '/wishlist', label: 'Wishlist', end: false },
]

const MOBILE_NAV_ITEMS = [
  { to: '/', label: 'Beranda', icon: Home, end: true },
  { to: '/tasks', label: 'Tugas', icon: CheckSquare, end: false },
  { to: '/finance', label: 'Keuangan', icon: Wallet, end: false },
  { to: '/calendar', label: 'Agenda', icon: Calendar, end: false },
  { to: '/productivity', label: 'Catatan', icon: FileText, end: false },
]

function FullScreenLoader() {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[#FAF7F2] dark:bg-[#090909]">
      <div className="lisso-card p-8 flex flex-col items-center gap-4 border-0 shadow-lg">
        <FandtLogo size="lg" />
        <div className="flex items-center gap-2 text-stone-700 dark:text-stone-300">
          <Loader2 size={16} className="animate-spin" />
          <p className="text-sm font-semibold">Memuat FandT…</p>
        </div>
      </div>
    </div>
  )
}

function AuthenticatedShell() {
  const { session, isDemo, signOut } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const location = useLocation()

  const [profileOpen, setProfileOpen] = useState(false)
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  )

  useEffect(() => {
    const goOnline = () => setIsOffline(false)
    const goOffline = () => setIsOffline(true)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  const isNoteEditorRoute = location.pathname.startsWith('/notes')

  const user = session!.user
  const fullName =
    user?.user_metadata?.full_name ?? user?.email?.split('@')[0] ?? (isDemo ? 'Tamu Demo' : 'Pengguna')
  const email = user?.email ?? ''
  const avatarUrl = user?.user_metadata?.avatar_url as string | undefined
  const initials = fullName.slice(0, 2).toUpperCase()

  const handleSignOut = async () => {
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <div
      className={`min-h-dvh bg-[#FAF7F2] dark:bg-[#090909] text-stone-900 dark:text-stone-100 transition-colors flex flex-col ${
        location.pathname === '/' ? 'lg:h-screen lg:max-h-screen lg:overflow-hidden' : ''
      }`}
    >
      {/* Top Frosted Glass Header (iPhone iOS style) */}
      <header className="shrink-0 sticky top-0 z-40 w-full pt-[env(safe-area-inset-top)] bg-[#FAF7F2]/75 dark:bg-[#090909]/72 backdrop-blur-2xl backdrop-saturate-150 border-b border-stone-200/60 dark:border-white/[0.08] transition-colors">
        {isOffline && (
          <div
            role="status"
            className="bg-amber-500/15 border-b border-amber-500/30 text-amber-800 dark:text-amber-300 px-3 py-1.5 text-[11px] font-semibold flex items-center justify-center gap-1.5"
          >
            <WifiOff size={13} />
            <span>Sedang offline — perubahan data membutuhkan koneksi internet.</span>
          </div>
        )}
        <div className="max-w-[1440px] mx-auto px-3.5 sm:px-8 py-2.5 flex items-center justify-between gap-2">
          {/* Brand Logo */}
          <div className="flex items-center gap-2.5 min-w-0">
            <NavLink to="/" className="flex items-center gap-2 group shrink-0">
              <FandtLogo size="sm" />
              <span className="font-black text-lg sm:text-xl tracking-tighter text-stone-900 dark:text-stone-100 transition-colors group-hover:text-amber-600 dark:group-hover:text-amber-400">
                FandT
              </span>
            </NavLink>
          </div>

          {/* Desktop Center Liquid Glass Pill Navigation */}
          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-1 p-1 rounded-full bg-white/65 dark:bg-white/[0.06] backdrop-blur-2xl backdrop-saturate-150 shadow-[0_8px_28px_rgba(30,22,12,0.08),inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-[0_10px_30px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.08)] border border-white/80 dark:border-white/[0.12]"
          >
            {DESKTOP_NAV_ITEMS.map(({ to, label, end }) => {
              const isActive = end
                ? location.pathname === to
                : location.pathname === to || location.pathname.startsWith(to + '/')
              return (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={`px-4 lg:px-5 py-2 rounded-full text-xs font-bold tracking-tight transition-all duration-200 ${
                    isActive
                      ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900 shadow-[0_4px_12px_rgba(0,0,0,0.18)]'
                      : 'text-stone-600 hover:text-stone-900 hover:bg-white/60 dark:text-stone-300 dark:hover:text-white dark:hover:bg-white/[0.06]'
                  }`}
                >
                  {label}
                </NavLink>
              )
            })}
          </nav>

          {/* Right Action Icons (Glass Pills) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isDemo && (
              <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                Mode Demo
              </span>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Ganti ke mode ${theme === 'light' ? 'gelap' : 'terang'}`}
              className="h-10 w-10 rounded-full bg-white/75 dark:bg-white/[0.07] backdrop-blur-xl border border-white/80 dark:border-white/[0.12] shadow-xs flex items-center justify-center text-stone-700 dark:text-stone-200 hover:bg-white dark:hover:bg-white/[0.14] active:scale-95 transition-all"
              title={`Ganti ke mode ${theme === 'light' ? 'Gelap' : 'Terang'}`}
            >
              {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(!profileOpen)
                }}
                aria-label="Buka menu profil"
                className="h-10 w-10 rounded-full overflow-hidden bg-stone-200 dark:bg-stone-700 shadow-xs border-2 border-white/90 dark:border-white/20 flex items-center justify-center text-xs font-bold text-stone-700 dark:text-stone-200 hover:border-stone-400 dark:hover:border-stone-400 active:scale-95 transition-all"
                title="Profil & Pengaturan"
              >
                {avatarUrl ? (
                  <img src={avatarUrl} alt={fullName} className="h-full w-full object-cover" />
                ) : (
                  <span>{initials}</span>
                )}
              </button>

              <ProfileDropdown
                open={profileOpen}
                onClose={() => setProfileOpen(false)}
                userName={fullName}
                userEmail={email}
                avatarUrl={avatarUrl}
                initials={initials}
                onSignOut={handleSignOut}
              />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`flex-1 min-h-0 w-full max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-8 ${
          location.pathname === '/'
            ? 'pt-3 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pt-2 lg:pb-2 lg:overflow-hidden flex flex-col'
            : isNoteEditorRoute
            ? 'pt-3 sm:pt-5 pb-20 md:pb-8 flex flex-col'
            : 'pt-4 sm:pt-7 pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-8'
        }`}
      >
        <Outlet />
      </main>

      {!isNoteEditorRoute && (
        <>
          {/* Mobile Floating Glass Quick-Add Button */}
          <div className="fixed bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.85rem)] right-4 z-40 md:hidden">
            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              className="h-12 w-12 rounded-full bg-stone-900/95 text-white dark:bg-stone-100 dark:text-stone-900 backdrop-blur-xl border border-stone-700/40 dark:border-stone-300/40 shadow-[0_12px_30px_rgba(0,0,0,0.28)] flex items-center justify-center hover:scale-105 active:scale-95 transition-all"
              title="Catat transaksi cepat"
              aria-label="Catat transaksi cepat"
            >
              <Plus size={22} strokeWidth={2.5} />
            </button>
          </div>

          {/* Mobile Bottom Floating Dock */}
          <nav
            aria-label="Navigasi bawah mobile"
            className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] inset-x-3 max-w-md mx-auto z-40 md:hidden grid grid-cols-5 items-center p-1.5 rounded-[28px] bg-[#FAF7F2]/95 dark:bg-[#16171C]/95 backdrop-blur-2xl backdrop-saturate-180 border border-stone-300/80 dark:border-white/[0.16] shadow-[0_18px_46px_-8px_rgba(25,20,12,0.24),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.08)]"
          >
            {MOBILE_NAV_ITEMS.map(({ to, label, icon: Icon, end }) => {
              const isActive = end
                ? location.pathname === to
                : location.pathname === to || location.pathname.startsWith(to + '/')
              return (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-[22px] transition-all duration-200 min-h-[48px] ${
                    isActive
                      ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 font-extrabold shadow-[0_6px_16px_rgba(0,0,0,0.18)] scale-[1.02]'
                      : 'text-stone-700 hover:text-stone-950 hover:bg-stone-200/75 dark:text-stone-300 dark:hover:text-white dark:hover:bg-white/10 active:scale-95'
                  }`}
                  title={label}
                >
                  <Icon size={18} strokeWidth={isActive ? 2.4 : 2} />
                  <span className="text-[10px] leading-tight tracking-tight font-semibold truncate max-w-full">
                    {label}
                  </span>
                </NavLink>
              )
            })}
          </nav>
        </>
      )}

      <QuickAddSheet open={quickAddOpen} onClose={() => setQuickAddOpen(false)} />
    </div>
  )
}

export function AppShell() {
  const { session, loading } = useAuth()
  const location = useLocation()

  if (loading) return <FullScreenLoader />

  if (!session) {
    return <Navigate to={`/login${location.search}${location.hash}`} replace />
  }

  return <AuthenticatedShell />
}
