import { useState, useEffect, useRef } from 'react'
import { format } from 'date-fns'
import { useCategories } from '@/features/finance/hooks/use-categories'
import { useCreateTask, useUpdateTask } from '@/features/tasks/hooks/use-tasks'
import {
  applySmartListOnChange,
  handleSmartListNewline,
} from '@/features/tasks/utils/smart-list'
import type { Task } from '@/types/database'
import { confirmDialog } from '@/components/ui/confirm-dialog'
import { X, Plus, Trash2 } from 'lucide-react'

interface TaskFormDialogProps {
  open: boolean
  onClose: () => void
  initialTask?: Task | null
  initialStatus?: 'todo' | 'doing' | 'done'
}

export function TaskFormDialog({ open, onClose, initialTask, initialStatus }: TaskFormDialogProps) {
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [priority, setPriority] = useState<'low' | 'med' | 'high'>('med')
  const [status, setStatus] = useState<'todo' | 'doing' | 'done'>('todo')
  const [dueDate, setDueDate] = useState('')
  const [dueTime, setDueTime] = useState('')
  const [subtasks, setSubtasks] = useState<string[]>([])
  const [newSubtaskInput, setNewSubtaskInput] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const notesRef = useRef<HTMLTextAreaElement>(null)

  const { data: categories = [] } = useCategories('task')
  const createTask = useCreateTask()
  const updateTask = useUpdateTask()

  useEffect(() => {
    if (!open) return
    setFormError(null)
    if (initialTask) {
      setTitle(initialTask.title)
      setNotes(initialTask.notes ?? '')
      setCategoryId(initialTask.category_id ?? '')
      setPriority(initialTask.priority as 'low' | 'med' | 'high')
      setStatus(initialTask.status)
      if (initialTask.due_at) {
        const d = new Date(initialTask.due_at)
        if (!Number.isNaN(d.getTime())) {
          setDueDate(format(d, 'yyyy-MM-dd'))
          setDueTime(initialTask.all_day ? '' : format(d, 'HH:mm'))
        } else {
          setDueDate('')
          setDueTime('')
        }
      } else {
        setDueDate('')
        setDueTime('')
      }
      setSubtasks((initialTask.subtasks ?? []).map((s) => s.title))
    } else {
      setTitle('')
      setNotes('')
      setCategoryId('')
      setPriority('med')
      setStatus(initialStatus || 'todo')
      setDueDate(format(new Date(), 'yyyy-MM-dd'))
      setDueTime('')
      setSubtasks([])
    }
    setNewSubtaskInput('')
  }, [initialTask, initialStatus, open])

  // Populate default category cleanly without wiping user edits on refetch
  useEffect(() => {
    if (open && !initialTask && !categoryId && categories.length > 0) {
      setCategoryId(categories[0].id)
    }
  }, [open, initialTask, categoryId, categories])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  const handleAddSubtask = () => {
    if (!newSubtaskInput.trim()) return
    setSubtasks((prev) => [...prev, newSubtaskInput.trim()])
    setNewSubtaskInput('')
  }

  const handleRemoveSubtask = (idx: number) => {
    setSubtasks((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    if (!title.trim()) {
      setFormError('Judul tugas wajib diisi.')
      return
    }

    let due_at: string | null = null
    const all_day = !dueTime

    if (dueDate) {
      const parsed = dueTime
        ? new Date(`${dueDate}T${dueTime}:00`)
        : new Date(`${dueDate}T23:59:59`)
      if (Number.isNaN(parsed.getTime())) {
        setFormError('Tanggal atau waktu tenggat tidak valid.')
        return
      }
      due_at = parsed.toISOString()
    }

    try {
      if (initialTask) {
        const ok = await confirmDialog({
          title: 'Simpan Perubahan Tugas',
          description: `Simpan pembaruan untuk "${title.trim()}"?`,
          confirmText: 'Simpan',
          variant: 'default',
        })
        if (!ok) return
        const completed_at =
          status === 'done'
            ? initialTask.completed_at ?? new Date().toISOString()
            : null
        await updateTask.mutateAsync({
          id: initialTask.id,
          data: {
            title: title.trim(),
            notes: notes.trim() || null,
            category_id: categoryId || null,
            priority,
            status,
            due_at,
            all_day,
            completed_at,
          },
        })
      } else {
        await createTask.mutateAsync({
          title: title.trim(),
          notes: notes.trim() || null,
          category_id: categoryId || null,
          priority,
          status,
          due_at,
          all_day,
          type: 'task',
          completed_at: status === 'done' ? new Date().toISOString() : null,
          recurrence_rule: null,
          google_event_id: null,
          sort_order: 0,
          deleted_at: null,
          subtaskTitles: subtasks,
        })
      }
      onClose()
    } catch {
      // handled by hook toast
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-950/45 backdrop-blur-md animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="lisso-card w-full max-w-lg p-5 sm:p-6 flex flex-col gap-5 shadow-2xl max-h-[90dvh] overflow-y-auto no-scrollbar relative">
        <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3">
          <h3 className="text-base font-extrabold text-stone-900 dark:text-stone-100">
            {initialTask ? 'Ubah Tugas' : 'Tambah Tugas Baru'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="h-9 w-9 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 flex items-center justify-center text-stone-400"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
              Judul Tugas
            </label>
            <input
              type="text"
              required
              placeholder="Contoh: Review laporan mingguan..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full text-base sm:text-xs font-semibold h-11 px-3.5 rounded-2xl bg-stone-100 dark:bg-[#141414] text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
              Catatan / Detail
            </label>
            <textarea
              ref={notesRef}
              rows={6}
              placeholder="Tambahkan detail, tautan, atau ketik '- ' untuk membuat poin..."
              value={notes}
              onChange={(e) => {
                const nextValue = e.target.value
                const cursor = e.target.selectionStart ?? nextValue.length
                const selectionCollapsed = e.target.selectionStart === e.target.selectionEnd
                if (selectionCollapsed) {
                  const transformed = applySmartListOnChange(notes, nextValue, cursor)
                  if (transformed) {
                    setNotes(transformed.value)
                    requestAnimationFrame(() => {
                      notesRef.current?.setSelectionRange(transformed.cursor, transformed.cursor)
                    })
                    return
                  }
                }
                setNotes(nextValue)
              }}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return
                const el = e.currentTarget
                if (el.selectionStart !== el.selectionEnd) return
                const transformed = handleSmartListNewline(
                  notes.slice(0, el.selectionStart),
                  notes.slice(el.selectionEnd),
                )
                if (!transformed) return
                e.preventDefault()
                setNotes(transformed.value)
                requestAnimationFrame(() => {
                  notesRef.current?.setSelectionRange(transformed.cursor, transformed.cursor)
                })
              }}
              className="w-full min-h-[150px] sm:min-h-[140px] text-base sm:text-sm leading-relaxed font-medium p-3.5 rounded-2xl bg-stone-100 dark:bg-[#141414] text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none focus:border-stone-900/40 dark:focus:border-white/30 focus-visible:ring-0 focus-visible:ring-offset-0 resize-y"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
              Status
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { key: 'todo', label: 'Akan Datang' },
                  { key: 'doing', label: 'Dikerjakan' },
                  { key: 'done', label: 'Selesai' },
                ] as const
              ).map(({ key, label }) => {
                const isSelected = status === key
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatus(key)}
                    className={`min-h-[40px] py-2 px-2 rounded-xl text-xs font-bold transition-all ${
                      isSelected
                        ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 shadow-xs'
                        : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200/70 dark:hover:bg-stone-700'
                    }`}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
                Kategori
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full text-base sm:text-xs font-semibold h-11 px-3 rounded-2xl bg-stone-100 dark:bg-[#141414] text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none"
              >
                <option value="">Tanpa Kategori</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
                Prioritas
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'low' | 'med' | 'high')}
                className="w-full text-base sm:text-xs font-semibold h-11 px-3 rounded-2xl bg-stone-100 dark:bg-[#141414] text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none"
              >
                <option value="low">Rendah</option>
                <option value="med">Sedang</option>
                <option value="high">Tinggi</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
                Tanggal Tenggat
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full text-base sm:text-xs font-medium h-11 px-3 rounded-2xl bg-stone-100 dark:bg-[#141414] text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-stone-600 dark:text-stone-300 mb-1.5 block">
                Jam (Opsional)
              </label>
              <input
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="w-full text-base sm:text-xs font-medium h-11 px-3 rounded-2xl bg-stone-100 dark:bg-[#141414] text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none"
              />
            </div>
          </div>

          {!initialTask && (
            <div className="space-y-2 pt-1">
              <label className="text-xs font-bold text-stone-600 dark:text-stone-300 block">
                Daftar Subtugas
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Tambah langkah subtugas..."
                  value={newSubtaskInput}
                  onChange={(e) => setNewSubtaskInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleAddSubtask()
                    }
                  }}
                  className="flex-1 text-base sm:text-xs font-medium h-10 px-3.5 rounded-2xl bg-stone-100 dark:bg-[#141414] text-stone-900 dark:text-stone-100 border border-stone-200/80 dark:border-white/[0.08] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddSubtask}
                  aria-label="Tambah subtugas"
                  className="lisso-btn-secondary text-xs px-3"
                >
                  <Plus size={14} />
                </button>
              </div>

              {subtasks.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {subtasks.map((st, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/40 text-xs"
                    >
                      <span className="text-stone-800 dark:text-stone-200 font-medium">{st}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSubtask(i)}
                        aria-label="Hapus subtugas"
                        className="p-1 text-stone-400 hover:text-rose-500"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {formError && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{formError}</p>
          )}

          <div className="pt-3 flex items-center justify-end gap-2 border-t border-stone-100 dark:border-stone-800">
            <button
              type="button"
              onClick={onClose}
              className="lisso-btn-secondary text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={createTask.isPending || updateTask.isPending}
              className="lisso-btn-black text-xs"
            >
              {createTask.isPending || updateTask.isPending ? 'Menyimpan...' : 'Simpan Tugas'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
