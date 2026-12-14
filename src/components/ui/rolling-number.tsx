import { useEffect, useRef, useState } from 'react'
import { formatRupiah } from '@/lib/format'
import { prefersReducedMotion } from '@/lib/view-transition'

interface RollingNumberProps {
  value: number
  duration?: number
  formatter?: (val: number) => string
  className?: string
}

export function RollingNumber({
  value,
  duration = 450,
  formatter = formatRupiah,
  className,
}: RollingNumberProps) {
  const [displayValue, setDisplayValue] = useState(value)
  const prevValueRef = useRef(value)
  const rafRef = useRef<number | null>(null)

  useEffect(() => {
    const startValue = prevValueRef.current
    const endValue = value

    if (startValue === endValue) return
    if (prefersReducedMotion() || duration <= 0) {
      prevValueRef.current = endValue
      setDisplayValue(endValue)
      return
    }

    const startTime = performance.now()

    const tick = (now: number) => {
      const elapsed = now - startTime
      const progress = Math.min(1, elapsed / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      const current = startValue + (endValue - startValue) * eased

      setDisplayValue(progress >= 1 ? endValue : Math.round(current))

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick)
      } else {
        prevValueRef.current = endValue
      }
    }

    rafRef.current = requestAnimationFrame(tick)

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
      }
      prevValueRef.current = endValue
    }
  }, [value, duration])

  return <span className={className}>{formatter(displayValue)}</span>
}
