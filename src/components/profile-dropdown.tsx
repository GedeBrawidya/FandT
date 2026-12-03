import { useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { LogOut, Settings, User, Target } from 'lucide-react'

interface ProfileDropdownProps {
  open: boolean
  onClose: () => void
  userName: string
  userEmail: string
  avatarUrl?: string
  initials: string
  onSignOut: () => void
}

export function ProfileDropdown({
  open,
  onClose,
  userName,
  userEmail,
  avatarUrl,
  initials,
  onSignOut,
}: ProfileDropdownProps) {
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        onClose()
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('keydown', handleEscape)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      ref={dropdownRef}
      className="fixed right-3 top-[calc(env(safe-area-inset-top)+4.25rem)] sm:absolute sm:right-0 sm:top-12 z-50 w-64 max-w-[calc(100vw-1.5rem)] rounded-[28px] bg-white/90 dark:bg-[#15161A]/90 backdrop-blur-2xl backdrop-saturate-150 shadow-[0_24px_60px_-10px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.7)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.08)] p-3 border border-white/80 dark:border-white/[0.12] animate-in fade-in slide-in-from-top-2 duration-200"
    >
      <div className="flex items-center gap-3 p-2.5 border-b border-stone-200/60 dark:border-white/[0.08]">
        <div className="h-10 w-10 rounded-full overflow-hidden bg-stone-200 dark:bg-stone-700 shrink-0 flex items-center justify-center font-bold text-xs text-stone-700 dark:text-stone-200">
          {avatarUrl ? (
            <img src={avatarUrl} alt={userName} className="h-full w-full object-cover" />
          ) : (
            <span>{initials}</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">
            {userName}
          </p>
          {userEmail && (
            <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">{userEmail}</p>
          )}
        </div>
      </div>

      <div className="py-1.5 space-y-0.5">
        <Link
          to="/wishlist"
          onClick={onClose}
          className="min-h-[42px] flex items-center gap-2.5 px-3 py-2 rounded-2xl text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100/80 dark:hover:bg-white/[0.08] transition-colors"
        >
          <Target size={15} className="text-amber-500 shrink-0" />
          <span>Wishlist & Target Impian</span>
        </Link>
        <Link
          to="/settings"
          onClick={onClose}
          className="min-h-[42px] flex items-center gap-2.5 px-3 py-2 rounded-2xl text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100/80 dark:hover:bg-white/[0.08] transition-colors"
        >
          <User size={15} className="text-stone-500 dark:text-stone-400 shrink-0" />
          <span>Profil & Pengaturan</span>
        </Link>
        <Link
          to="/finance/settings"
          onClick={onClose}
          className="min-h-[42px] flex items-center gap-2.5 px-3 py-2 rounded-2xl text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100/80 dark:hover:bg-white/[0.08] transition-colors"
        >
          <Settings size={15} className="text-stone-500 dark:text-stone-400 shrink-0" />
          <span>Periode & Kategori Keuangan</span>
        </Link>
      </div>

      <div className="pt-1 border-t border-stone-200/60 dark:border-white/[0.08]">
        <button
          type="button"
          onClick={() => {
            onClose()
            onSignOut()
          }}
          className="w-full min-h-[42px] flex items-center gap-2.5 px-3 py-2 rounded-2xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
        >
          <LogOut size={15} />
          <span>Keluar Akun</span>
        </button>
      </div>
    </div>
  )
}
