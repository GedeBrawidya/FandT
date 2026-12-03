import { useState, useEffect } from 'react'
import { format } from 'date-fns'
import { useCalendar } from '@/features/calendar/hooks/use-calendar'
import { X } from 'lucide-react'

interface EventFormModalProps {
  open: boolean
  onClose: () => void
  initialDate?: string
}

export function EventFormModal({ open, onClose, initialDate }: EventFormModalProps) {
  const [eventTitle, setEventTitle] = useState('')
  const [eventDate, setEventDate] = useState(() => initialDate ?? format(new Date(), 'yyyy-MM-dd'))
  const [eventTime, setEventTime] = useState('10:00')
  const [formError, setFormError] = useState<string | null>(null)
  const { createEvent } = useCalendar()

  useEffect(() => {
    if (open) {
      setEventTitle('')
      setEventDate(initialDate ?? format(new Date(), 'yyyy-MM-dd'))
      setEventTime('10:00')
      setFormError(null)
    }
  }, [open, initialDate])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    if (!eventTitle.trim()) {
      setFormError('Judul acara wajib diisi.')
      return
    }
    if (!eventDate || !eventTime) {
      setFormError('Tanggal dan waktu acara wajib diisi.')
      return
    }

    const startObj = new Date(`${eventDate}T${eventTime}:00`)
    if (Number.isNaN(startObj.getTime())) {
      setFormError('Format tanggal atau waktu tidak valid.')
      return
    }

    const starts_at = startObj.toISOString()
    const ends_at = new Date(startObj.getTime() + 3600000).toISOString()

    try {
      await createEvent.mutateAsync({
        title: eventTitle.trim(),
        description: null,
        starts_at,
        ends_at,
        all_day: false,
        google_event_id: null,
      })
      onClose()
    } catch {
      // handled by hook toast
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/45 backdrop-blur-md animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="lisso-card w-full max-w-md max-h-[90dvh] overflow-y-auto no-scrollbar p-5 sm:p-6 flex flex-col gap-5 shadow-2xl relative border border-white/80 dark:border-white/[0.12]">
        <div className="flex items-center justify-between border-b border-stone-100 dark:border-white/[0.08] pb-3">
          <h3 className="text-base font-extrabold text-stone-900 dark:text-stone-100">
            Buat Acara Baru
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="h-9 w-9 rounded-full hover:bg-stone-100 dark:hover:bg-[#181818] flex items-center justify-center text-stone-400 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
              Judul Acara
            </label>
            <input
              type="text"
              required
              placeholder="Contoh: Rapat proyek, Konsultasi, Ujian..."
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              className="w-full text-base sm:text-xs font-semibold h-11 px-3.5 rounded-2xl bg-stone-100 dark:bg-[#141414] text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
                Tanggal
              </label>
              <input
                type="date"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full text-base sm:text-xs font-medium h-11 px-3.5 rounded-2xl bg-stone-100 dark:bg-[#141414] text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
                Jam
              </label>
              <input
                type="time"
                required
                value={eventTime}
                onChange={(e) => setEventTime(e.target.value)}
                className="w-full text-base sm:text-xs font-medium h-11 px-3.5 rounded-2xl bg-stone-100 dark:bg-[#141414] text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none"
              />
            </div>
          </div>

          {formError && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{formError}</p>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="lisso-btn-secondary text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={createEvent.isPending}
              className="lisso-btn-black text-xs"
            >
              {createEvent.isPending ? 'Menyimpan...' : 'Simpan Acara'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
