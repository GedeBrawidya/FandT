import { format } from 'date-fns'

export const formatRupiah = (amount: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0)

function parseSafeDate(date: Date | string): Date | null {
  if (date instanceof Date) {
    return Number.isNaN(date.getTime()) ? null : date
  }
  if (!date || typeof date !== 'string') return null
  // Date-only strings ("YYYY-MM-DD") would be parsed as UTC midnight by Date constructor;
  // anchor at Jakarta noon so day never shifts across timezones.
  const trimmed = date.trim()
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? `${trimmed}T12:00:00+07:00` : trimmed
  const parsed = new Date(normalized)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

export const formatDate = (date: Date | string) => {
  const d = parseSafeDate(date)
  if (!d) return '-'
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(d)
}

export const formatDateLong = (date: Date | string) => {
  const d = parseSafeDate(date)
  if (!d) return '-'
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(d)
}

/** Returns YYYY-MM-DD in Asia/Jakarta regardless of browser/UTC offset. */
export function getJakartaDateStr(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

/** Returns YYYY-MM in Asia/Jakarta for a given Date or ISO timestamp. */
export function getJakartaMonthStr(date: Date | string = new Date()): string {
  const d = parseSafeDate(date)
  if (!d) return format(new Date(), 'yyyy-MM')
  return getJakartaDateStr(d).slice(0, 7)
}
