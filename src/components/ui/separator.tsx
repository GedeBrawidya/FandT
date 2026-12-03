import { type HTMLAttributes, forwardRef } from 'react'
import { cn } from '@/lib/utils'

const Separator = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      role="separator"
      className={cn('h-px w-full bg-stone-200/80 dark:bg-white/[0.1]', className)}
      {...props}
    />
  ),
)
Separator.displayName = 'Separator'

export { Separator }
