import { type HTMLAttributes, forwardRef } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-stone-100 text-stone-700 border border-stone-200/80 dark:bg-white/10 dark:border-white/20 dark:text-stone-200',
        success: 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/20 dark:border-emerald-400/30 dark:text-emerald-300',
        warning: 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/20 dark:border-amber-400/30 dark:text-amber-300',
        destructive: 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/20 dark:border-rose-400/30 dark:text-rose-300',
        info: 'bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-500/20 dark:border-sky-400/30 dark:text-sky-300',
      },
    },
    defaultVariants: { variant: 'default' },
  },
)

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant, ...props }, ref) => (
    <span ref={ref} className={cn(badgeVariants({ variant }), className)} {...props} />
  ),
)
Badge.displayName = 'Badge'

export { Badge, badgeVariants }
