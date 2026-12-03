import { type HTMLAttributes, forwardRef } from 'react'
import { cn } from '@/lib/utils'

interface ProgressProps extends HTMLAttributes<HTMLDivElement> {
  value?: number
  max?: number
  color?: string
}

const Progress = forwardRef<HTMLDivElement, ProgressProps>(
  ({ className, value = 0, max = 100, color = 'bg-stone-900 dark:bg-stone-100', ...props }, ref) => {
    const safeMax = max > 0 ? max : 100
    const pct = Math.min(100, Math.max(0, (value / safeMax) * 100))
    return (
      <div
        ref={ref}
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        className={cn('h-2 w-full overflow-hidden rounded-full bg-stone-200/80 dark:bg-white/10', className)}
        {...props}
      >
        <div
          className={cn('h-full rounded-full transition-all duration-500', color)}
          style={{ width: `${pct}%` }}
        />
      </div>
    )
  },
)
Progress.displayName = 'Progress'

export { Progress }
