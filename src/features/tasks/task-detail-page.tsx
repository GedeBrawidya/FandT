import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { addDays, format } from 'date-fns'
import { id as idLocale } from 'date-fns/locale'
import {
  useTask,
  useToggleTaskStatus,
  useDeleteTask,
  useCreateSubtask,
  useToggleSubtask,
  useDeleteSubtask,
} from '@/features/tasks/hooks/use-tasks'
import { TaskFormDialog } from '@/features/tasks/components/task-form-dialog'
import { confirmDialog } from '@/components/ui/confirm-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Calendar,
  Pencil,
  Trash2,
  ExternalLink,
} from 'lucide-react'

const PRIORITY_MAP = {
  high: { label: 'Prioritas Tinggi', pill: 'lisso-pill-red' },
  med: { label: 'Prioritas Sedang', pill: 'lisso-pill-amber' },
  low: { label: 'Prioritas Rendah', pill: 'lisso-pill-neutral' },
} as const

const STATUS_MAP = {
  done: { label: 'Selesai', pill: 'lisso-pill-green' },
  doing: { label: 'Sedang Dikerjakan', pill: 'lisso-pill-amber' },
  todo: { label: 'Akan Datang', pill: 'lisso-pill-neutral' },
} as const

export function TaskDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: task, isLoading } = useTask(id || '')
  const toggleStatus = useToggleTaskStatus()
  const deleteTask = useDeleteTask()
  const createSubtask = useCreateSubtask()
  const toggleSubtask = useToggleSubtask()
  const deleteSubtask = useDeleteSubtask()

  const [editOpen, setEditOpen] = useState(false)
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('')

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto space-y-4 pb-8">
        <Skeleton className="h-6 w-36" />
        <Skeleton className="h-72 w-full rounded-[24px]" />
      </div>
    )
  }

  if (!task) {
    return (
      <div className="max-w-3xl mx-auto space-y-4 pb-8">
        <button
          type="button"
          onClick={() => navigate('/tasks')}
          className="flex items-center gap-2 text-xs font-bold text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 transition-colors"
        >
          <ArrowLeft size={16} />
          <span>Kembali ke Daftar Tugas</span>
        </button>

        <div className="lisso-card p-10 text-center space-y-3">
          <h1 className="text-lg font-extrabold text-stone-900 dark:text-stone-100">
            Tugas tidak ditemukan
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Tugas ini mungkin sudah dihapus atau kamu tidak memiliki akses ke item tersebut.
          </p>
          <button
            type="button"
            onClick={() => navigate('/tasks')}
            className="lisso-btn-black text-xs mt-2"
          >
            Lihat Semua Tugas
          </button>
        </div>
      </div>
    )
  }

  const isDone = task.status === 'done'
  const statusInfo = STATUS_MAP[task.status] ?? STATUS_MAP.todo
  const priorityInfo = PRIORITY_MAP[task.priority] ?? PRIORITY_MAP.med
  const dueObj = task.due_at ? new Date(task.due_at) : null
  const hasValidDue = Boolean(dueObj && !Number.isNaN(dueObj.getTime()))

  const handleAddSubtask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newSubtaskTitle.trim()) return
    try {
      await createSubtask.mutateAsync({ taskId: task.id, title: newSubtaskTitle.trim() })
      setNewSubtaskTitle('')
    } catch {
      // handled by hook toast
    }
  }

  const getGoogleCalendarUrl = () => {
    const title = encodeURIComponent(task.title)
    const details = encodeURIComponent(task.notes ?? 'Dibuat dari FandT Dashboard')
    const baseDate = hasValidDue && dueObj ? dueObj : new Date()

    if (task.all_day) {
      const startDay = format(baseDate, 'yyyyMMdd')
      const endDay = format(addDays(baseDate, 1), 'yyyyMMdd')
      return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&details=${details}&dates=${startDay}/${endDay}`
    }

    const start = format(baseDate, "yyyyMMdd'T'HHmmss")
    const end = format(new Date(baseDate.getTime() + 3600000), "yyyyMMdd'T'HHmmss")
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&details=${details}&dates=${start}/${end}`
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-8 animate-in fade-in duration-300">
      <button
        type="button"
        onClick={() => navigate('/tasks')}
        className="min-h-[36px] flex items-center gap-2 text-xs font-bold text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 transition-colors"
      >
        <ArrowLeft size={16} />
        <span>Kembali ke Daftar Tugas</span>
      </button>

      <div className="lisso-card p-5 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() =>
                toggleStatus.mutate({
                  id: task.id,
                  status: isDone ? 'todo' : 'done',
                })
              }
              aria-label={isDone ? 'Tandai belum selesai' : 'Tandai selesai'}
              className="mt-1 p-1 -m-1 text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 transition-colors shrink-0"
            >
              {isDone ? (
                <CheckCircle2 size={26} className="text-emerald-500" />
              ) : (
                <Circle size={26} />
              )}
            </button>
            <div className="min-w-0 flex-1">
              <h1
                className={`text-xl sm:text-3xl font-extrabold tracking-tight break-words ${
                  isDone
                    ? 'line-through text-stone-400 dark:text-stone-500'
                    : 'text-stone-900 dark:text-stone-100'
                }`}
              >
                {task.title}
              </h1>
              <div className="flex items-center gap-2 mt-2.5 flex-wrap text-xs">
                {task.category && (
                  <span className="lisso-pill-neutral font-semibold">
                    <span
                      className="w-2 h-2 rounded-full inline-block"
                      style={{ backgroundColor: task.category.color }}
                    />
                    <span>{task.category.name}</span>
                  </span>
                )}
                <span className={priorityInfo.pill}>{priorityInfo.label}</span>
                <span className={statusInfo.pill}>{statusInfo.label}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              aria-label="Ubah tugas"
              className="h-9 w-9 rounded-full bg-stone-100 hover:bg-stone-200 dark:bg-[#1c1c1c] dark:hover:bg-[#252525] flex items-center justify-center text-stone-600 dark:text-stone-300 transition-colors"
              title="Ubah Tugas"
            >
              <Pencil size={15} />
            </button>
            <button
              type="button"
              onClick={async () => {
                const ok = await confirmDialog({
                  title: 'Hapus Tugas',
                  description: `Yakin ingin menghapus "${task.title}"?`,
                  confirmText: 'Hapus',
                  cancelText: 'Batal',
                  variant: 'destructive',
                })
                if (!ok) return
                try {
                  await deleteTask.mutateAsync(task.id)
                  navigate('/tasks')
                } catch {
                  // handled by hook toast
                }
              }}
              aria-label="Hapus tugas"
              className="h-9 w-9 rounded-full hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center text-stone-400 hover:text-rose-600 transition-colors"
              title="Hapus"
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>

        {task.notes && (
          <div className="p-4 rounded-2xl bg-stone-50 dark:bg-[#181818] text-xs sm:text-sm text-stone-700 dark:text-stone-300 leading-relaxed font-medium whitespace-pre-line">
            {task.notes}
          </div>
        )}

        {hasValidDue && dueObj && (
          <div className="flex items-center gap-2 text-xs font-semibold text-stone-600 dark:text-stone-400 p-3.5 rounded-2xl bg-stone-50 dark:bg-[#181818] capitalize">
            <Calendar size={15} className="text-stone-500 shrink-0" />
            <span>
              Tenggat:{' '}
              {format(
                dueObj,
                task.all_day ? 'EEEE, dd MMMM yyyy' : 'EEEE, dd MMMM yyyy • HH:mm',
                { locale: idLocale },
              )}
            </span>
          </div>
        )}

        <div className="flex items-center gap-3 pt-1 flex-wrap">
          <button
            type="button"
            onClick={() =>
              toggleStatus.mutate({
                id: task.id,
                status: isDone ? 'todo' : 'done',
              })
            }
            disabled={toggleStatus.isPending}
            className={isDone ? 'lisso-btn-secondary text-xs gap-1.5' : 'lisso-btn-black text-xs gap-1.5'}
          >
            <CheckCircle2 size={14} className={isDone ? 'text-emerald-500' : ''} />
            <span>{isDone ? 'Selesai (Buka Kembali)' : 'Tandai Selesai'}</span>
          </button>

          <a
            href={getGoogleCalendarUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="lisso-btn-secondary text-xs gap-1.5"
          >
            <ExternalLink size={14} />
            <span>Tambahkan ke Google Calendar</span>
          </a>
        </div>

        <div className="space-y-4 pt-4 border-t border-stone-100 dark:border-white/[0.08]">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-stone-900 dark:text-stone-100">
              Daftar Subtugas
            </h3>
            <span className="text-xs text-stone-500 dark:text-stone-400 font-semibold">
              {(task.subtasks ?? []).filter((s) => s.is_done).length}/
              {(task.subtasks ?? []).length} selesai
            </span>
          </div>

          <div className="space-y-2">
            {(task.subtasks ?? []).map((subtask) => (
              <div
                key={subtask.id}
                onClick={() =>
                  toggleSubtask.mutate({
                    id: subtask.id,
                    isDone: !subtask.is_done,
                    taskId: task.id,
                  })
                }
                className="p-3 rounded-2xl bg-stone-50 dark:bg-[#181818] hover:bg-stone-100/80 dark:hover:bg-[#202020] flex items-center justify-between gap-3 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="text-stone-400 shrink-0">
                    {subtask.is_done ? (
                      <CheckCircle2 size={18} className="text-emerald-500" />
                    ) : (
                      <Circle size={18} />
                    )}
                  </span>
                  <span
                    className={`text-xs font-semibold break-words ${
                      subtask.is_done
                        ? 'line-through text-stone-400 dark:text-stone-500'
                        : 'text-stone-800 dark:text-stone-200'
                    }`}
                  >
                    {subtask.title}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    deleteSubtask.mutate({ id: subtask.id, taskId: task.id })
                  }}
                  aria-label="Hapus subtugas"
                  className="h-8 w-8 rounded-full flex items-center justify-center text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors shrink-0"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddSubtask} className="flex gap-2 pt-1">
            <input
              type="text"
              placeholder="Tambah subtugas baru..."
              value={newSubtaskTitle}
              onChange={(e) => setNewSubtaskTitle(e.target.value)}
              className="flex-1 text-base sm:text-xs font-medium h-11 px-3.5 rounded-2xl bg-stone-100 dark:bg-[#181818] text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none"
            />
            <button type="submit" disabled={createSubtask.isPending} className="lisso-btn-black text-xs px-4">
              <span>Tambah</span>
            </button>
          </form>
        </div>
      </div>

      <TaskFormDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        initialTask={task}
      />
    </div>
  )
}
