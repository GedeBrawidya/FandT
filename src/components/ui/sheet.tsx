import { type ReactNode, useEffect } from 'react'
import { cn } from '@/lib/utils'
import { X } from 'lucide-react'

interface SheetProps {
  open: boolean
  onClose: () => void
  children: ReactNode
  className?: string
  title?: string
}

export function Sheet({ open, onClose, children, className, title }: SheetProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    if (open) {
      document.addEventListener('keydown', onKey)
      document.body.style.overflow = 'hidden'
    }
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end">
      <div
        className="fixed inset-0 bg-stone-950/45 backdrop-blur-md transition-opacity"
        onClick={onClose}
      />

      <div
        className={cn(
          'relative z-10 w-full max-w-lg mx-auto max-h-[92dvh] overflow-y-auto no-scrollbar bg-white/95 dark:bg-[#141519]/95 backdrop-blur-2xl text-stone-900 dark:text-stone-100 rounded-t-[28px] px-4 pt-3.5 sm:p-6 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl border-t border-white/80 dark:border-white/[0.12]',
          'animate-in slide-in-from-bottom duration-300',
          className,
        )}
        role="dialog"
        aria-modal="true"
      >
        <div className="w-10 h-1 rounded-full bg-stone-300 dark:bg-white/20 mx-auto mb-2 sm:hidden" />

        <div className="mb-2.5 sm:mb-4 flex items-center justify-between gap-2">
          {title && (
            <h2 className="text-base font-extrabold tracking-tight text-stone-900 dark:text-stone-100">
              {title}
            </h2>
          )}
          <button
            type="button"
            onClick={onClose}
            className="ml-auto flex h-9 w-9 items-center justify-center rounded-full text-stone-400 hover:bg-stone-100 dark:hover:bg-white/10 hover:text-stone-800 dark:hover:text-stone-100 transition-colors"
            aria-label="Tutup panel"
          >
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
