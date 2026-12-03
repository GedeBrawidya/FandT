import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { format, isPast, isToday, isTomorrow } from 'date-fns'
import type { Task } from '@/types/database'
import { useToggleTaskStatus } from '@/features/tasks/hooks/use-tasks'
import { sortByDeadline } from '@/features/tasks/utils/task-groups'
import {
  Plus,
  CheckCircle2,
  Circle,
  ArrowRight,
  ArrowLeft,
  Pencil,
} from 'lucide-react'

interface TaskBoardViewProps {
  tasks: Task[]
  onEditTask?: (task: Task) => void
  onAddTask?: (status: 'todo' | 'doing' | 'done') => void
}

export function TaskBoardView({ tasks, onEditTask, onAddTask }: TaskBoardViewProps) {
  const navigate = useNavigate()
  const toggleStatus = useToggleTaskStatus()

  const columns = useMemo(() => {
    return {
      todo: sortByDeadline(tasks.filter((t) => t.status === 'todo')),
      doing: sortByDeadline(tasks.filter((t) => t.status === 'doing')),
      done: sortByDeadline(tasks.filter((t) => t.status === 'done')),
    }
  }, [tasks])

  const renderCard = (task: Task, currentStatus: 'todo' | 'doing' | 'done') => {
    const isDone = currentStatus === 'done'
    const subtasks = task.subtasks ?? []
    const completedSubtasks = subtasks.filter((s) => s.is_done).length

    let dueText = ''
    let isOverdue = false
    if (task.due_at) {
      const dueDate = new Date(task.due_at)
      if (!Number.isNaN(dueDate.getTime())) {
        if (isToday(dueDate)) {
          dueText = `Hari ini${task.all_day ? '' : `, ${format(dueDate, 'HH:mm')}`}`
        } else if (isTomorrow(dueDate)) {
          dueText = `Besok${task.all_day ? '' : `, ${format(dueDate, 'HH:mm')}`}`
        } else {
          dueText = format(dueDate, 'dd MMM')
        }
        isOverdue = !isDone && isPast(dueDate) && !isToday(dueDate)
      }
    }

    return (
      <div
        key={task.id}
        onClick={() => navigate(`/tasks/${task.id}`)}
        className="group relative bg-white dark:bg-[#181818] hover:bg-[#F6F1EA] dark:hover:bg-[#202020] rounded-2xl p-4 border border-stone-200/60 dark:border-white/[0.06] shadow-xs transition-colors cursor-pointer flex flex-col gap-3"
      >
        <div className="flex items-start gap-2.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              const nextStatus = isDone ? 'todo' : 'done'
              toggleStatus.mutate({ id: task.id, status: nextStatus })
            }}
            aria-label={isDone ? 'Tandai belum selesai' : 'Tandai selesai'}
            className="mt-0.5 p-1 -m-1 shrink-0 transition-colors text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
          >
            {isDone ? (
              <CheckCircle2 size={18} className="text-emerald-500 fill-emerald-500/10" />
            ) : (
              <Circle size={18} className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200" />
            )}
          </button>

          <div className="min-w-0 flex-1">
            <h4
              className={`text-xs sm:text-sm font-bold leading-snug transition-all ${
                isDone
                  ? 'line-through text-stone-400 dark:text-stone-500'
                  : 'text-stone-900 dark:text-stone-100'
              }`}
            >
              {task.title}
            </h4>

            {task.notes && (
              <p className="text-[11px] text-stone-500 dark:text-stone-400 line-clamp-1 mt-1 font-medium">
                {task.notes}
              </p>
            )}
          </div>

          {onEditTask && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onEditTask(task)
              }}
              aria-label="Ubah tugas"
              className="h-8 w-8 rounded-full flex items-center justify-center text-stone-400 hover:text-stone-800 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-white/10 transition-colors shrink-0 sm:opacity-0 sm:group-hover:opacity-100"
              title="Ubah tugas"
            >
              <Pencil size={13} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {task.priority === 'high' && (
            <span className="px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-rose-500/10 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400">
              Tinggi
            </span>
          )}
          {task.priority === 'med' && (
            <span className="px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-amber-500/10 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
              Sedang
            </span>
          )}

          {subtasks.length > 0 && (
            <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300">
              {completedSubtasks}/{subtasks.length} Subtugas
            </span>
          )}

          {dueText && (
            <span
              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                isOverdue
                  ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                  : isDone
                  ? 'bg-stone-100 dark:bg-stone-800 text-stone-400'
                  : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {dueText}
            </span>
          )}

          {task.category && (
            <span className="ml-auto text-[10px] font-bold text-stone-500 dark:text-stone-400 bg-stone-100/80 dark:bg-stone-800 px-2 py-0.5 rounded-lg truncate max-w-[110px]">
              {task.category.name}
            </span>
          )}
        </div>

        <div className="pt-2 border-t border-stone-100 dark:border-white/[0.04] flex items-center justify-between text-[11px] font-semibold text-stone-400">
          <div className="flex items-center gap-1">
            {currentStatus !== 'todo' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  const prev = currentStatus === 'done' ? 'doing' : 'todo'
                  toggleStatus.mutate({ id: task.id, status: prev })
                }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-stone-200/60 dark:hover:bg-stone-800 text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 transition-colors"
                title="Pindah ke kolom sebelumnya"
              >
                <ArrowLeft size={11} />
                <span>{currentStatus === 'done' ? 'Dikerjakan' : 'Akan Datang'}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1">
            {currentStatus !== 'done' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  const next = currentStatus === 'todo' ? 'doing' : 'done'
                  toggleStatus.mutate({ id: task.id, status: next })
                }}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-colors ${
                  currentStatus === 'doing'
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-bold hover:bg-emerald-500/20'
                    : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-200 dark:hover:bg-stone-700'
                }`}
                title="Pindah ke tahap berikutnya"
              >
                <span>{currentStatus === 'todo' ? 'Kerjakan' : 'Selesai'}</span>
                <ArrowRight size={11} />
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  const renderColumn = (
    title: string,
    statusKey: 'todo' | 'doing' | 'done',
    items: Task[],
    headerPill: string,
  ) => {
    return (
      <div className="w-[calc(100vw-2rem)] sm:w-[320px] lg:w-auto lg:flex-1 lg:min-w-[280px] max-w-[420px] shrink-0 snap-center bg-[#EDE7DD]/80 dark:bg-[#141414] rounded-[26px] p-4 flex flex-col gap-3.5 border border-stone-200/70 dark:border-white/[0.08] shadow-xs">
        <div className="flex items-center justify-between px-1 pt-0.5">
          <div className="flex items-center gap-2.5">
            <h3 className="text-sm font-extrabold text-stone-900 dark:text-stone-100 tracking-tight">
              {title}
            </h3>
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-black ${headerPill}`}>
              {items.length}
            </span>
          </div>

          {onAddTask && (
            <button
              type="button"
              onClick={() => onAddTask(statusKey)}
              className="h-8 w-8 rounded-full flex items-center justify-center text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100 hover:bg-stone-200/70 dark:hover:bg-stone-800 transition-colors"
              title={`Tambah tugas ke ${title}`}
              aria-label={`Tambah tugas ke ${title}`}
            >
              <Plus size={16} />
            </button>
          )}
        </div>

        <div className="space-y-3 overflow-y-auto max-h-[60vh] lg:max-h-[calc(100vh-280px)] pr-0.5 no-scrollbar flex-1">
          {items.length === 0 ? (
            <div className="py-10 text-center rounded-2xl border border-dashed border-stone-300/80 dark:border-stone-800 text-xs font-semibold text-stone-400">
              Belum ada tugas di {title}
            </div>
          ) : (
            items.map((task) => renderCard(task, statusKey))
          )}
        </div>

        {onAddTask && (
          <button
            type="button"
            onClick={() => onAddTask(statusKey)}
            className="min-h-[40px] flex items-center justify-center gap-2 w-full py-2 px-3 rounded-2xl text-xs font-bold text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100 bg-white/50 dark:bg-white/[0.04] hover:bg-white dark:hover:bg-white/[0.08] transition-all shadow-2xs"
          >
            <Plus size={14} />
            <span>Tambah Tugas</span>
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="flex gap-4 sm:gap-5 overflow-x-auto pb-4 no-scrollbar items-start snap-x snap-mandatory">
      {renderColumn(
        'Akan Datang',
        'todo',
        columns.todo,
        'bg-stone-200 text-stone-800 dark:bg-stone-800 dark:text-stone-200',
      )}
      {renderColumn(
        'Dikerjakan',
        'doing',
        columns.doing,
        'bg-amber-500/20 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
      )}
      {renderColumn(
        'Selesai',
        'done',
        columns.done,
        'bg-emerald-500/20 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
      )}
    </div>
  )
}
