import { cn } from '@/lib/utils'
import { X, CheckCircle, AlertCircle, Info, AlertTriangle } from 'lucide-react'
import { useToast } from './use-toast'

export type ToastVariant = 'default' | 'success' | 'destructive' | 'warning'

export interface Toast {
  id: string
  title: string
  description?: string
  variant?: ToastVariant
  duration?: number
}

const iconMap = {
  default: <Info size={17} className="text-stone-600 dark:text-stone-300" />,
  success: <CheckCircle size={17} className="text-emerald-600 dark:text-emerald-400" />,
  destructive: <AlertCircle size={17} className="text-rose-600 dark:text-rose-400" />,
  warning: <AlertTriangle size={17} className="text-amber-600 dark:text-amber-400" />,
}

const borderAccentMap = {
  default: 'border-white/70 dark:border-white/[0.14]',
  success: 'border-emerald-500/30 dark:border-emerald-400/25',
  destructive: 'border-rose-500/35 dark:border-rose-400/30',
  warning: 'border-amber-500/35 dark:border-amber-400/30',
}

interface ToastItemProps {
  toast: Toast
  onDismiss: (id: string) => void
}

function ToastItem({ toast, onDismiss }: ToastItemProps) {
  const variant = toast.variant ?? 'default'

  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-[22px] px-4 py-3.5 w-full',
        'bg-white/85 dark:bg-[#17171B]/88 backdrop-blur-2xl',
        'border shadow-[0_14px_38px_-6px_rgba(0,0,0,0.2),inset_0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.08)]',
        'animate-in fade-in slide-in-from-top-3 md:slide-in-from-bottom-4 duration-300',
        borderAccentMap[variant],
      )}
      role="alert"
    >
      <span className="mt-0.5 shrink-0">{iconMap[variant]}</span>
      <div className="flex-1 min-w-0">
        <p className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100 leading-snug">
          {toast.title}
        </p>
        {toast.description && (
          <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-300 leading-relaxed break-words">
            {toast.description}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        className="-mr-1 -mt-1 shrink-0 h-8 w-8 rounded-full flex items-center justify-center text-stone-400 hover:text-stone-800 hover:bg-stone-900/5 dark:hover:text-stone-100 dark:hover:bg-white/10 transition-colors"
        aria-label="Tutup notifikasi"
      >
        <X size={15} />
      </button>
    </div>
  )
}

export function Toaster() {
  const { toasts, dismiss } = useToast()

  if (toasts.length === 0) return null

  return (
    <div className="fixed top-[calc(env(safe-area-inset-top)+4.25rem)] inset-x-3 z-[100] flex flex-col items-center gap-2 pointer-events-none md:top-auto md:bottom-6 md:right-6 md:left-auto md:items-end">
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto w-full max-w-sm">
          <ToastItem toast={t} onDismiss={dismiss} />
        </div>
      ))}
    </div>
  )
}
