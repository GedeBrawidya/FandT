import { forwardRef, type InputHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export function formatThousandSeparator(input: string | number): string {
  const raw = typeof input === 'number' ? (Number.isFinite(input) ? String(Math.max(0, Math.trunc(input))) : '') : input
  const clean = raw.replace(/\D/g, '')
  if (!clean) return ''
  const normalized = clean.replace(/^0+(?=\d)/, '')
  return normalized.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

export function parseCurrencyValue(input: string): number {
  const clean = input.replace(/\D/g, '')
  if (!clean) return 0
  return parseInt(clean, 10) || 0
}

export interface CurrencyInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  value: number | string | null | undefined
  onValueChange: (value: number) => void
  showPrefix?: boolean
  allowZeroDisplay?: boolean
}

export const CurrencyInput = forwardRef<HTMLInputElement, CurrencyInputProps>(
  (
    {
      className,
      value,
      onValueChange,
      showPrefix = true,
      allowZeroDisplay = false,
      placeholder = '0',
      ...props
    },
    ref,
  ) => {
    const numericVal =
      typeof value === 'number'
        ? value
        : typeof value === 'string'
          ? parseCurrencyValue(value)
          : 0

    const displayValue =
      value === '' || value === null || value === undefined
        ? ''
        : numericVal === 0 && !allowZeroDisplay
          ? ''
          : formatThousandSeparator(numericVal)

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const inputEl = e.target
      const rawValue = inputEl.value
      const selectionStart = inputEl.selectionStart ?? rawValue.length
      const digitsBeforeCursor = rawValue.slice(0, selectionStart).replace(/\D/g, '').length

      const nextFormatted = formatThousandSeparator(rawValue)
      const nextNumeric = parseCurrencyValue(rawValue)
      onValueChange(nextNumeric)

      // Preserve caret position relative to typed digits
      requestAnimationFrame(() => {
        if (!inputEl || document.activeElement !== inputEl) return
        if (digitsBeforeCursor === 0) {
          inputEl.setSelectionRange(0, 0)
          return
        }
        let digitCount = 0
        let targetPos = nextFormatted.length
        for (let i = 0; i < nextFormatted.length; i++) {
          if (/\d/.test(nextFormatted[i])) {
            digitCount++
            if (digitCount === digitsBeforeCursor) {
              targetPos = i + 1
              break
            }
          }
        }
        inputEl.setSelectionRange(targetPos, targetPos)
      })
    }

    return (
      <div className="relative flex items-center w-full">
        {showPrefix && (
          <span className="pointer-events-none absolute left-3.5 text-xs font-bold text-stone-400 dark:text-stone-500 select-none">
            Rp
          </span>
        )}
        <input
          ref={ref}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={displayValue}
          onChange={handleChange}
          placeholder={placeholder}
          className={cn(
            'flex h-11 w-full rounded-2xl border border-stone-200/80 dark:border-white/[0.08] bg-stone-50/90 dark:bg-stone-800/70 py-2 text-base sm:text-xs font-bold tabular-nums text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 transition-colors',
            showPrefix ? 'pl-10 pr-3.5' : 'px-3.5',
            'focus:outline-none focus:border-stone-900/60 dark:focus:border-white/40 focus:ring-1 focus:ring-stone-900/20 dark:focus:ring-white/20',
            'disabled:cursor-not-allowed disabled:opacity-50',
            className,
          )}
          {...props}
        />
      </div>
    )
  },
)
CurrencyInput.displayName = 'CurrencyInput'
