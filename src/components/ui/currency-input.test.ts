import { describe, it, expect } from 'vitest'
import { formatThousandSeparator, parseCurrencyValue } from './currency-input'

describe('CurrencyInput helpers', () => {
  it('formats numbers and digit strings with Indonesian dot separators', () => {
    expect(formatThousandSeparator(0)).toBe('0')
    expect(formatThousandSeparator(1000)).toBe('1.000')
    expect(formatThousandSeparator(50000)).toBe('50.000')
    expect(formatThousandSeparator(1500000)).toBe('1.500.000')
    expect(formatThousandSeparator('050000')).toBe('50.000')
    expect(formatThousandSeparator('')).toBe('')
  })

  it('parses formatted strings cleanly back to numbers', () => {
    expect(parseCurrencyValue('1.500.000')).toBe(1500000)
    expect(parseCurrencyValue('Rp 250.000')).toBe(250000)
    expect(parseCurrencyValue('')).toBe(0)
  })
})
