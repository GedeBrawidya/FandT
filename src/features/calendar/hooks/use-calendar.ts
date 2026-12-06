import { useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getEvents, createEvent, deleteEvent } from '@/features/calendar/api/events'
import { useTasks } from '@/features/tasks/hooks/use-tasks'
import { useBills } from '@/features/finance/hooks/use-bills'
import { format, getDaysInMonth } from 'date-fns'
import { toast } from '@/components/ui/use-toast'
import { getFriendlyErrorMessage } from '@/lib/errors'
import type { Bill, Event, Task } from '@/types/database'

export interface UnifiedCalendarItem {
  id: string
  type: 'task' | 'bill' | 'event'
  title: string
  date: string // YYYY-MM-DD
  time?: string // HH:mm
  color: string
  isDone?: boolean
  amount?: number
  rawItem: Task | Bill | Event
}

export function useCalendar(displayMonth: Date = new Date()) {
  const qc = useQueryClient()
  const eventsQuery = useQuery({ queryKey: ['events'], queryFn: getEvents })
  const tasksQuery = useTasks()
  const billsQuery = useBills()

  const events = eventsQuery.data ?? []
  const tasks = tasksQuery.data ?? []
  const bills = billsQuery.data ?? []

  const createEventMutation = useMutation({
    mutationFn: createEvent,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['events'] })
      toast({
        title: 'Acara ditambahkan',
        description: 'Agenda baru berhasil dijadwalkan di kalender.',
        variant: 'success',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal menambahkan acara',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })

  const deleteEventMutation = useMutation({
    mutationFn: deleteEvent,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['events'] })
      toast({
        title: 'Acara dihapus',
        variant: 'default',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal menghapus acara',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })

  const activeYearMonth = format(displayMonth, 'yyyy-MM')
  const daysInActiveMonth = getDaysInMonth(displayMonth)

  const unifiedItems = useMemo<UnifiedCalendarItem[]>(() => {
    const list: UnifiedCalendarItem[] = []

    // 1. Task deadlines
    for (const task of tasks) {
      if (!task.due_at) continue
      const d = new Date(task.due_at)
      if (Number.isNaN(d.getTime())) continue
      list.push({
        id: `task-${task.id}`,
        type: 'task',
        title: task.title,
        date: format(d, 'yyyy-MM-dd'),
        time: task.all_day ? undefined : format(d, 'HH:mm'),
        color: task.category?.color ?? '#3b82f6',
        isDone: task.status === 'done',
        rawItem: task,
      })
    }

    // 2. Active recurring bills mapped safely to the viewed month
    for (const bill of bills) {
      if (!bill.is_active) continue
      if (bill.recurrence === 'none' && bill.due_date) {
        list.push({
          id: `bill-${bill.id}`,
          type: 'bill',
          title: `Tagihan: ${bill.name}`,
          date: bill.due_date,
          color: '#f59e0b',
          amount: bill.amount,
          rawItem: bill,
        })
      } else if (bill.due_day) {
        const clampedDay = Math.min(bill.due_day, daysInActiveMonth)
        const dayStr = String(clampedDay).padStart(2, '0')
        list.push({
          id: `bill-${bill.id}-${activeYearMonth}`,
          type: 'bill',
          title: `Tagihan: ${bill.name}`,
          date: `${activeYearMonth}-${dayStr}`,
          color: '#f59e0b',
          amount: bill.amount,
          rawItem: bill,
        })
      }
    }

    // 3. Manual events
    for (const ev of events) {
      const d = new Date(ev.starts_at)
      if (Number.isNaN(d.getTime())) continue
      list.push({
        id: `event-${ev.id}`,
        type: 'event',
        title: ev.title,
        date: format(d, 'yyyy-MM-dd'),
        time: ev.all_day ? undefined : format(d, 'HH:mm'),
        color: '#8b5cf6',
        rawItem: ev,
      })
    }

    return list.sort((a, b) => a.date.localeCompare(b.date))
  }, [tasks, bills, events, activeYearMonth, daysInActiveMonth])

  return {
    items: unifiedItems,
    isLoading: eventsQuery.isLoading || tasksQuery.isLoading || billsQuery.isLoading,
    createEvent: createEventMutation,
    deleteEvent: deleteEventMutation,
  }
}
