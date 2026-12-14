import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { X } from 'lucide-react'

interface DialogProps {
  open: boolean
  onClose: () => void
  children: ReactNode
  className?: string
  contentStyle?: CSSProperties
}

export function Dialog({ open, onClose, children, className, contentStyle }: DialogProps) {
  const overlayRef = useRef<HTMLDivElement>(null)
  const [rendered, setRendered] = useState(open)
  const [closing, setClosing] = useState(false)

  useEffect(() => {
    if (open) {
      setRendered(true)
      setClosing(false)
      return
    }
    if (!rendered) return
    setClosing(true)
    const timer = setTimeout(() => {
      setRendered(false)
      setClosing(false)
    }, 160)
    return () => clearTimeout(timer)
  }, [open, rendered])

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

  if (!rendered) return null

  return (
    <div
      ref={overlayRef}
      className={cn(
        'fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 backdrop-blur-md bg-black/45 transition-opacity duration-150',
        closing ? 'opacity-0' : 'animate-in fade-in duration-150 opacity-100',
      )}
      onClick={(e) => {
        if (e.target === overlayRef.current) onClose()
      }}
    >
      <div
        style={contentStyle}
        className={cn(
          'relative w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto no-scrollbar rounded-[28px] p-5 sm:p-6 bg-white/95 dark:bg-[#141519]/95 backdrop-blur-2xl border border-white/80 dark:border-white/[0.12] shadow-2xl text-stone-900 dark:text-stone-100 transition-all duration-150',
          closing ? 'opacity-0 scale-95 translate-y-1' : 'animate-in zoom-in-95 duration-150 opacity-100 scale-100',
          className,
        )}
        role="dialog"
        aria-modal="true"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3.5 top-3.5 flex h-9 w-9 items-center justify-center rounded-full text-stone-400 hover:bg-stone-100 dark:hover:bg-white/10 hover:text-stone-900 dark:hover:text-stone-100 transition-colors"
          aria-label="Tutup dialog"
        >
          <X size={16} />
        </button>
        {children}
      </div>
    </div>
  )
}

export function DialogHeader({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mb-4 pr-8', className)}>{children}</div>
}

export function DialogTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cn('text-lg font-extrabold text-stone-900 dark:text-stone-100', className)}>{children}</h2>
}

export function DialogDescription({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('mt-1 text-xs text-stone-500 dark:text-stone-400', className)}>{children}</p>
}

export function DialogFooter({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mt-6 flex flex-wrap justify-end gap-2.5', className)}>{children}</div>
}
