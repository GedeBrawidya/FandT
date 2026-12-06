import { useState, useMemo, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  format,
  addMonths,
  subMonths,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isToday,
  isSameDay,
} from 'date-fns'
import { id as idLocale } from 'date-fns/locale'
import { useCalendar, type UnifiedCalendarItem } from '@/features/calendar/hooks/use-calendar'
import { EventFormModal } from '@/features/calendar/components/event-form-modal'
import { formatRupiah } from '@/lib/format'
import { confirmDialog } from '@/components/ui/confirm-dialog'
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Calendar as CalendarIcon,
  List,
  Grid3X3,
  X,
  Trash2,
  ArrowUpRight,
} from 'lucide-react'

export function CalendarPage() {
  const navigate = useNavigate()
  const [currentDate, setCurrentDate] = useState(new Date())
  const [viewMode, setViewMode] = useState<'month' | 'agenda'>('month')
  const [selectedDay, setSelectedDay] = useState<Date>(new Date())
  const [selectedItemForDetail, setSelectedItemForDetail] = useState<UnifiedCalendarItem | null>(null)
  const [dayDetailModalOpen, setDayDetailModalOpen] = useState(false)
  const [eventModalOpen, setEventModalOpen] = useState(false)
  const [eventDate, setEventDate] = useState(() => format(new Date(), 'yyyy-MM-dd'))

  const { items, deleteEvent } = useCalendar(currentDate)

  const monthStart = startOfMonth(currentDate)
  const monthEnd = endOfMonth(monthStart)
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 })
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 })

  const calendarDays = useMemo(() => {
    return eachDayOfInterval({ start: calendarStart, end: calendarEnd })
  }, [calendarStart, calendarEnd])

  const nextMonth = () => setCurrentDate((d) => addMonths(d, 1))
  const prevMonth = () => setCurrentDate((d) => subMonths(d, 1))
  const goToToday = () => {
    const now = new Date()
    setCurrentDate(now)
    setSelectedDay(now)
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedItemForDetail) setSelectedItemForDetail(null)
        else if (dayDetailModalOpen) setDayDetailModalOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedItemForDetail, dayDetailModalOpen])

  const selectedDayItems = useMemo(() => {
    const selectedDateStr = format(selectedDay, 'yyyy-MM-dd')
    return items.filter((item) => item.date === selectedDateStr)
  }, [items, selectedDay])

  const handleOpenCreateOnDate = (day: Date) => {
    setEventDate(format(day, 'yyyy-MM-dd'))
    setEventModalOpen(true)
  }

  const handleDayClick = (day: Date) => {
    setSelectedDay(day)
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setDayDetailModalOpen(true)
    }
  }

  const handleDeleteItem = async (it: UnifiedCalendarItem) => {
    if (it.type === 'event' && it.rawItem?.id) {
      const ok = await confirmDialog({
        title: 'Hapus Acara',
        description: `Yakin ingin menghapus acara "${it.title}"?`,
        confirmText: 'Hapus Acara',
        cancelText: 'Batal',
        variant: 'destructive',
      })
      if (!ok) return
      try {
        await deleteEvent.mutateAsync(it.rawItem.id)
        setSelectedItemForDetail(null)
      } catch {
        // handled by hook toast
      }
    }
  }

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-1">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100">
            Kalender & Agenda
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400">
            Ketuk tanggal untuk melihat jadwal atau menambah acara baru.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start flex-wrap">
          <div className="flex items-center p-1 rounded-full bg-stone-200/70 dark:bg-[#141414] border border-transparent dark:border-white/[0.08]">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all ${
                viewMode === 'month'
                  ? 'bg-white dark:bg-[#202020] text-stone-900 dark:text-stone-100 shadow-xs'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
              title="Tampilan Bulan"
            >
              <Grid3X3 size={15} />
              <span>Bulan</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('agenda')}
              className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all ${
                viewMode === 'agenda'
                  ? 'bg-white dark:bg-[#202020] text-stone-900 dark:text-stone-100 shadow-xs'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
              title="Tampilan Daftar Agenda"
            >
              <List size={15} />
              <span>Agenda</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleOpenCreateOnDate(selectedDay)}
            className="lisso-btn-black text-xs gap-1.5"
          >
            <Plus size={15} />
            <span>Acara Baru</span>
          </button>
        </div>
      </div>

      {/* Month Navigator */}
      <div className="flex items-center justify-between lisso-card p-3.5 sm:p-4">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <h2 className="text-base sm:text-lg font-extrabold text-stone-900 dark:text-stone-100 capitalize truncate">
            {format(currentDate, 'MMMM yyyy', { locale: idLocale })}
          </h2>
          <button
            type="button"
            onClick={goToToday}
            className="px-3 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 dark:bg-[#181818] dark:hover:bg-[#202020] text-[11px] font-bold text-stone-700 dark:text-stone-300 transition-colors shrink-0"
          >
            Hari Ini
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Bulan sebelumnya"
            className="h-9 w-9 rounded-full hover:bg-stone-100 dark:hover:bg-[#181818] flex items-center justify-center text-stone-600 dark:text-stone-400 transition-colors"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Bulan berikutnya"
            className="h-9 w-9 rounded-full hover:bg-stone-100 dark:hover:bg-[#181818] flex items-center justify-center text-stone-600 dark:text-stone-400 transition-colors"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {viewMode === 'month' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Calendar Grid */}
          <div className="lg:col-span-8 lisso-card p-3 sm:p-5 space-y-2.5 sm:space-y-3">
            <div className="grid grid-cols-7 text-center text-[10px] sm:text-xs font-extrabold text-stone-400 uppercase tracking-wider pb-2 border-b border-stone-100 dark:border-white/[0.08]">
              {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((day) => (
                <div key={day} className="py-1">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 sm:gap-2">
              {calendarDays.map((day) => {
                const dateStr = format(day, 'yyyy-MM-dd')
                const isCurrentMonth = isSameMonth(day, currentDate)
                const isCurrentDay = isToday(day)
                const isSelected = isSameDay(day, selectedDay)
                const dayItems = items.filter((it) => it.date === dateStr)

                return (
                  <div
                    key={dateStr}
                    onClick={() => handleDayClick(day)}
                    onDoubleClick={() => handleOpenCreateOnDate(day)}
                    className={`group relative min-h-[54px] sm:min-h-[92px] p-1 sm:p-2 rounded-xl sm:rounded-2xl border-0 transition-colors cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'bg-[#ECE5D8] dark:bg-[#242428] shadow-xs ring-1 ring-stone-300 dark:ring-white/20'
                        : isCurrentDay
                        ? 'bg-amber-500/15 dark:bg-amber-500/20'
                        : 'bg-white/60 dark:bg-[#141414] hover:bg-[#F6F1EA] dark:hover:bg-[#1c1c1c]'
                    } ${!isCurrentMonth ? 'opacity-35' : ''}`}
                  >
                    <div className="flex items-center justify-center sm:justify-between">
                      <span
                        className={`text-[11px] sm:text-xs font-bold h-6 w-6 rounded-full flex items-center justify-center transition-colors ${
                          isCurrentDay
                            ? 'bg-amber-500 text-white font-extrabold shadow-xs'
                            : isSelected
                            ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 font-extrabold'
                            : 'text-stone-700 dark:text-stone-300'
                        }`}
                      >
                        {format(day, 'd')}
                      </span>
                      {dayItems.length > 0 && (
                        <span className="hidden sm:inline-flex text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-stone-100 dark:bg-[#181818] text-stone-600 dark:text-stone-300">
                          {dayItems.length}
                        </span>
                      )}
                    </div>

                    {/* Mobile compact dot indicators */}
                    {dayItems.length > 0 && (
                      <div className="flex sm:hidden items-center justify-center gap-0.5 pt-1">
                        {dayItems.slice(0, 3).map((it) => (
                          <span
                            key={it.id}
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: it.color }}
                          />
                        ))}
                        {dayItems.length > 3 && (
                          <span className="text-[8px] font-bold text-stone-500">+</span>
                        )}
                      </div>
                    )}

                    {/* Desktop/Tablet agenda chips */}
                    <div className="hidden sm:block space-y-1 mt-1 overflow-hidden">
                      {dayItems.slice(0, 2).map((it) => {
                        const isTask = it.type === 'task'
                        const isBill = it.type === 'bill'
                        return (
                          <button
                            key={it.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setSelectedItemForDetail(it)
                            }}
                            className={`w-full text-left truncate text-[10px] px-1.5 py-0.5 rounded-md font-semibold transition-colors flex items-center gap-1 border-0 ${
                              isTask
                                ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900'
                                : isBill
                                ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900'
                                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900'
                            }`}
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: it.color }}
                            />
                            <span className="truncate">{it.title}</span>
                          </button>
                        )
                      })}
                      {dayItems.length > 2 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setSelectedDay(day)
                            setDayDetailModalOpen(true)
                          }}
                          className="text-[9px] font-bold text-stone-500 dark:text-stone-400 block px-1 hover:underline text-left"
                        >
                          +{dayItems.length - 2} lainnya...
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Day Detail Sidebar */}
          <div className="lg:col-span-4 lisso-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-stone-100 dark:border-white/[0.08] pb-3">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                  Detail tanggal
                </span>
                <h3 className="text-base font-extrabold text-stone-900 dark:text-stone-100 truncate capitalize">
                  {format(selectedDay, 'EEEE, dd MMMM yyyy', { locale: idLocale })}
                </h3>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-stone-100 dark:bg-[#181818] text-xs font-bold text-stone-700 dark:text-stone-300 shrink-0">
                {selectedDayItems.length} item
              </span>
            </div>

            {selectedDayItems.length === 0 ? (
              <div className="py-8 text-center space-y-3">
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Belum ada jadwal atau tagihan pada tanggal ini.
                </p>
                <button
                  type="button"
                  onClick={() => handleOpenCreateOnDate(selectedDay)}
                  className="lisso-btn-secondary text-xs inline-flex items-center gap-1.5"
                >
                  <Plus size={14} />
                  <span>Tambah Acara di Tanggal Ini</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[58vh] overflow-y-auto pr-1 no-scrollbar">
                {selectedDayItems.map((it) => (
                  <div
                    key={it.id}
                    onClick={() => setSelectedItemForDetail(it)}
                    className="p-3.5 rounded-2xl bg-stone-50 hover:bg-[#F6F1EA] dark:bg-[#181818] dark:hover:bg-[#202020] border-0 shadow-xs space-y-1.5 cursor-pointer transition-colors group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white shrink-0"
                        style={{ backgroundColor: it.color }}
                      >
                        {it.type === 'task' ? 'TUGAS' : it.type === 'bill' ? 'TAGIHAN' : 'ACARA'}
                      </span>
                      {it.time && (
                        <span className="text-[11px] font-semibold text-stone-400">{it.time}</span>
                      )}
                    </div>
                    <p className="text-xs font-bold text-stone-900 dark:text-stone-100">
                      {it.title}
                    </p>
                    {typeof it.amount === 'number' && it.amount > 0 && (
                      <p className="text-xs font-extrabold text-amber-600 dark:text-amber-400">
                        {formatRupiah(it.amount)}
                      </p>
                    )}
                    <div className="pt-1 flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400 font-medium">
                      <span>Ketuk untuk detail</span>
                      <ArrowUpRight size={13} />
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() => handleOpenCreateOnDate(selectedDay)}
                  className="w-full mt-2 min-h-[40px] py-2.5 rounded-2xl border border-dashed border-stone-300 dark:border-stone-700 hover:border-stone-400 dark:hover:border-stone-600 text-xs font-bold text-stone-600 dark:text-stone-300 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Plus size={14} />
                  <span>Tambah Acara Lainnya</span>
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Agenda Stream View */
        <div className="lisso-card p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-stone-100 dark:border-white/[0.08] pb-3">
            <h3 className="text-base font-extrabold text-stone-900 dark:text-stone-100">
              Daftar Agenda Mendatang
            </h3>
            <span className="text-xs text-stone-400 font-semibold">{items.length} item</span>
          </div>

          {items.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <CalendarIcon size={30} className="mx-auto text-stone-400" />
              <p className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                Belum ada jadwal agenda, tenggat tugas, atau tagihan bulan ini.
              </p>
              <button
                type="button"
                onClick={() => handleOpenCreateOnDate(selectedDay)}
                className="lisso-btn-black text-xs"
              >
                Tambah Acara Pertama
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((it) => (
                <div
                  key={it.id}
                  onClick={() => setSelectedItemForDetail(it)}
                  className="p-4 rounded-2xl bg-stone-50 dark:bg-[#181818] flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-stone-300 dark:hover:border-stone-700 border border-transparent transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="h-9 w-9 rounded-xl flex items-center justify-center font-bold text-xs text-white shrink-0"
                      style={{ backgroundColor: it.color }}
                    >
                      {it.type === 'task' ? 'T' : it.type === 'bill' ? 'B' : 'A'}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs sm:text-sm font-extrabold text-stone-900 dark:text-stone-100 truncate">
                        {it.title}
                      </h4>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                        Tanggal: {it.date} {it.time ? `• Pukul ${it.time}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3">
                    {typeof it.amount === 'number' && it.amount > 0 && (
                      <span className="text-xs font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                        {formatRupiah(it.amount)}
                      </span>
                    )}
                    <span className="text-xs font-bold text-stone-600 dark:text-stone-300 hover:underline">
                      Lihat Detail →
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Detail Modal */}
      {selectedItemForDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/45 backdrop-blur-md animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedItemForDetail(null)
          }}
        >
          <div className="lisso-card w-full max-w-md max-h-[90dvh] overflow-y-auto no-scrollbar p-6 flex flex-col gap-4 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-stone-100 dark:border-white/[0.08] pb-3">
              <span
                className="px-2.5 py-1 rounded-full text-[11px] font-extrabold text-white"
                style={{ backgroundColor: selectedItemForDetail.color }}
              >
                {selectedItemForDetail.type === 'task'
                  ? 'TUGAS'
                  : selectedItemForDetail.type === 'bill'
                  ? 'TAGIHAN'
                  : 'ACARA'}
              </span>
              <button
                type="button"
                onClick={() => setSelectedItemForDetail(null)}
                aria-label="Tutup detail"
                className="h-9 w-9 rounded-full hover:bg-stone-100 dark:hover:bg-[#181818] flex items-center justify-center text-stone-400 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3">
              <h3 className="text-lg font-extrabold text-stone-900 dark:text-stone-100">
                {selectedItemForDetail.title}
              </h3>

              <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-[#181818] space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-stone-600 dark:text-stone-400">
                  <span>Tanggal:</span>
                  <span className="font-bold text-stone-900 dark:text-stone-100">
                    {selectedItemForDetail.date}
                  </span>
                </div>
                {selectedItemForDetail.time && (
                  <div className="flex items-center justify-between text-stone-600 dark:text-stone-400">
                    <span>Waktu:</span>
                    <span className="font-bold text-stone-900 dark:text-stone-100">
                      {selectedItemForDetail.time}
                    </span>
                  </div>
                )}
                {typeof selectedItemForDetail.amount === 'number' && selectedItemForDetail.amount > 0 && (
                  <div className="flex items-center justify-between text-stone-600 dark:text-stone-400">
                    <span>Nominal:</span>
                    <span className="font-extrabold text-amber-600 dark:text-amber-400">
                      {formatRupiah(selectedItemForDetail.amount)}
                    </span>
                  </div>
                )}
              </div>

              {selectedItemForDetail.type === 'event' &&
                'description' in selectedItemForDetail.rawItem &&
                selectedItemForDetail.rawItem.description && (
                  <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                    {selectedItemForDetail.rawItem.description}
                  </p>
                )}
            </div>

            <div className="pt-3 border-t border-stone-100 dark:border-white/[0.08] flex items-center justify-between gap-2">
              {selectedItemForDetail.type === 'task' ? (
                <button
                  type="button"
                  onClick={() => {
                    const taskId = selectedItemForDetail.rawItem?.id
                    setSelectedItemForDetail(null)
                    navigate(taskId ? `/tasks/${taskId}` : '/tasks')
                  }}
                  className="lisso-btn-black text-xs w-full justify-center"
                >
                  Buka Detail Tugas
                </button>
              ) : selectedItemForDetail.type === 'bill' ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedItemForDetail(null)
                    navigate('/finance/bills')
                  }}
                  className="lisso-btn-black text-xs w-full justify-center"
                >
                  Kelola Tagihan
                </button>
              ) : (
                <div className="flex items-center justify-between w-full">
                  <button
                    type="button"
                    onClick={() => handleDeleteItem(selectedItemForDetail)}
                    className="min-h-[40px] text-xs font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1.5 px-3 py-2 rounded-full hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                  >
                    <Trash2 size={14} />
                    <span>Hapus Acara</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedItemForDetail(null)}
                    className="lisso-btn-secondary text-xs"
                  >
                    Tutup
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Day Detail Modal */}
      {dayDetailModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-stone-950/45 backdrop-blur-md animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDayDetailModalOpen(false)
          }}
        >
          <div className="lisso-card w-full max-w-md p-5 sm:p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] rounded-b-none sm:rounded-3xl flex flex-col gap-4 shadow-2xl relative max-h-[85dvh]">
            <div className="flex items-center justify-between border-b border-stone-100 dark:border-white/[0.08] pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                  Agenda Tanggal
                </span>
                <h3 className="text-base font-extrabold text-stone-900 dark:text-stone-100 capitalize">
                  {format(selectedDay, 'dd MMMM yyyy', { locale: idLocale })}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDayDetailModalOpen(false)}
                aria-label="Tutup agenda tanggal"
                className="h-9 w-9 rounded-full hover:bg-stone-100 dark:hover:bg-[#181818] flex items-center justify-center text-stone-400 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            {selectedDayItems.length === 0 ? (
              <p className="text-xs text-stone-500 dark:text-stone-400 py-4 text-center">
                Belum ada acara, tugas, atau tagihan pada tanggal ini.
              </p>
            ) : (
              <div className="space-y-2.5 overflow-y-auto max-h-[50dvh] no-scrollbar">
                {selectedDayItems.map((it) => (
                  <div
                    key={it.id}
                    onClick={() => {
                      setDayDetailModalOpen(false)
                      setSelectedItemForDetail(it)
                    }}
                    className="p-3.5 rounded-2xl bg-stone-50 dark:bg-[#181818] border border-stone-200/60 dark:border-white/[0.06] space-y-1 cursor-pointer hover:bg-[#F6F1EA] dark:hover:bg-[#202020] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white shrink-0"
                        style={{ backgroundColor: it.color }}
                      >
                        {it.type === 'task' ? 'TUGAS' : it.type === 'bill' ? 'TAGIHAN' : 'ACARA'}
                      </span>
                      {it.time && (
                        <span className="text-[11px] font-semibold text-stone-400">{it.time}</span>
                      )}
                    </div>
                    <p className="text-xs font-bold text-stone-900 dark:text-stone-100">{it.title}</p>
                    {typeof it.amount === 'number' && it.amount > 0 && (
                      <p className="text-xs font-extrabold text-amber-600 dark:text-amber-400">
                        {formatRupiah(it.amount)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  setDayDetailModalOpen(false)
                  handleOpenCreateOnDate(selectedDay)
                }}
                className="lisso-btn-black text-xs w-full justify-center"
              >
                <Plus size={14} />
                <span>Tambah Acara di Tanggal Ini</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <EventFormModal
        open={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        initialDate={eventDate}
      />
    </div>
  )
}
