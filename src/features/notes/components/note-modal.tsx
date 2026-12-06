import { useState, useEffect } from 'react'
import type { NoteDoc } from '@/lib/mock-storage'
import { confirmDialog } from '@/components/ui/confirm-dialog'
import { X, Trash2, Image } from 'lucide-react'

interface NoteModalProps {
  open: boolean
  onClose: () => void
  note?: NoteDoc | null
  onSave: (data: Partial<NoteDoc> & { title: string; content: string }) => Promise<unknown>
  onDelete?: (id: string) => Promise<unknown>
}

const EMOJI_OPTIONS = ['📝', '✈️', '💻', '🎯', '📌', '💡', '📚', '🏖️', '⚡', '☕']

const COVER_PRESETS = [
  'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=1000&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=1000&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1593642632823-8f785ba67e45?w=1000&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1499750310107-5fef28a66643?w=1000&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1000&auto=format&fit=crop&q=80',
]

const TAG_OPTIONS = [
  { id: 'Notes', label: 'Catatan' },
  { id: 'Study', label: 'Belajar' },
  { id: 'Itinerary', label: 'Itinerary' },
  { id: 'Plans', label: 'Rencana' },
  { id: 'Projects', label: 'Proyek' },
  { id: 'Ideas', label: 'Ide' },
]

export function NoteModal({ open, onClose, note, onSave, onDelete }: NoteModalProps) {
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [coverUrl, setCoverUrl] = useState<string | null>(null)
  const [icon, setIcon] = useState('📝')
  const [tag, setTag] = useState('Notes')
  const [showCoverPicker, setShowCoverPicker] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (note) {
      setTitle(note.title)
      setContent(note.content)
      setCoverUrl(note.cover_url ?? null)
      setIcon(note.icon || '📝')
      setTag(note.tag || 'Notes')
    } else {
      setTitle('')
      setContent('')
      setCoverUrl(null)
      setIcon('📝')
      setTag('Notes')
    }
    setShowCoverPicker(false)
  }, [note, open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  const handleSave = async () => {
    if (!title.trim()) return
    if (note) {
      const ok = await confirmDialog({
        title: 'Simpan Perubahan Catatan',
        description: `Simpan pembaruan untuk "${title.trim()}"?`,
        confirmText: 'Simpan',
        variant: 'default',
      })
      if (!ok) return
    }
    setSaving(true)
    try {
      await onSave({
        id: note?.id,
        title: title.trim(),
        content: content.trim(),
        cover_url: coverUrl,
        icon,
        tag,
      })
      onClose()
    } catch {
      // handled by mutation toast
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!note?.id || !onDelete) return
    const ok = await confirmDialog({
      title: 'Hapus Catatan',
      description: `Yakin ingin menghapus "${title || 'catatan ini'}"? Tindakan ini tidak bisa dibatalkan.`,
      confirmText: 'Hapus Catatan',
      cancelText: 'Batal',
      variant: 'destructive',
    })
    if (!ok) return
    try {
      await onDelete(note.id)
      onClose()
    } catch {
      // handled by mutation toast
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-stone-950/50 backdrop-blur-md animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="lisso-card w-full max-w-2xl max-h-[90dvh] overflow-hidden flex flex-col shadow-2xl relative border border-white/80 dark:border-white/[0.12]">
        {coverUrl && (
          <div className="relative h-36 sm:h-48 w-full overflow-hidden shrink-0 group">
            <img
              src={coverUrl}
              alt="Cover"
              loading="lazy"
              onError={(e) => {
                e.currentTarget.style.display = 'none'
              }}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
            <button
              type="button"
              onClick={() => setShowCoverPicker(!showCoverPicker)}
              className="absolute top-3 right-14 px-3 py-1.5 rounded-full text-[11px] font-bold bg-black/60 text-white backdrop-blur-md hover:bg-black/80 transition-colors flex items-center gap-1.5"
            >
              <Image size={13} />
              <span>Ganti Cover</span>
            </button>
            <button
              type="button"
              onClick={() => setCoverUrl(null)}
              aria-label="Hapus cover"
              className="absolute top-3 right-3 h-8 w-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors"
              title="Hapus cover"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {showCoverPicker && (
          <div className="p-3 bg-stone-100 dark:bg-stone-800 border-b border-stone-200/60 dark:border-white/[0.06] flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
            {COVER_PRESETS.map((preset, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setCoverUrl(preset)
                  setShowCoverPicker(false)
                }}
                className="h-12 w-20 rounded-xl overflow-hidden shrink-0 border-2 border-transparent hover:border-stone-900 dark:hover:border-stone-100 transition-all"
              >
                <img
                  src={preset}
                  alt=""
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none'
                  }}
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
        )}

        <div className="p-4 sm:p-6 overflow-y-auto no-scrollbar flex-1 space-y-4">
          {/* Responsive top bar that never clips X or Add Cover on 320px */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
              <div className="flex items-center gap-1 bg-stone-100 dark:bg-stone-800 p-1 rounded-xl overflow-x-auto no-scrollbar max-w-full">
                {EMOJI_OPTIONS.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => setIcon(e)}
                    className={`h-8 w-8 shrink-0 rounded-lg flex items-center justify-center text-base transition-colors ${
                      icon === e
                        ? 'bg-white dark:bg-stone-700 shadow-xs'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    {e}
                  </button>
                ))}
              </div>

              {!coverUrl && (
                <button
                  type="button"
                  onClick={() => setShowCoverPicker(!showCoverPicker)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 bg-stone-100/80 dark:bg-stone-800/80 hover:bg-stone-200/70 dark:hover:bg-stone-700 transition-colors flex items-center gap-1.5 shrink-0"
                >
                  <Image size={14} />
                  <span>Tambah Cover</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup catatan"
              className="h-9 w-9 shrink-0 rounded-full bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 flex items-center justify-center text-stone-600 dark:text-stone-300 transition-colors"
            >
              <X size={16} />
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {TAG_OPTIONS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTag(t.id)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                  tag === t.id
                    ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                    : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200/70 dark:hover:bg-stone-700'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div>
            <input
              type="text"
              placeholder="Judul catatan atau rencana..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full text-xl sm:text-2xl font-black bg-transparent text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none tracking-tight"
            />
          </div>

          <div>
            <textarea
              rows={9}
              placeholder="Tulis catatan, materi belajar, daftar tugas, atau itinerary..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full text-base sm:text-sm font-medium leading-relaxed bg-transparent text-stone-800 dark:text-stone-200 placeholder-stone-400 focus:outline-none resize-none"
            />
          </div>
        </div>

        <div className="p-4 sm:px-6 border-t border-stone-200/70 dark:border-white/[0.08] bg-stone-50/70 dark:bg-stone-900/40 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div>
            {note?.id && onDelete && (
              <button
                type="button"
                onClick={handleDelete}
                className="min-h-[40px] px-3 flex items-center gap-1.5 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-full transition-colors"
              >
                <Trash2 size={15} />
                <span>Hapus</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 rounded-full text-xs font-bold text-stone-600 dark:text-stone-300 hover:bg-stone-200/60 dark:hover:bg-stone-800 transition-colors"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={saving || !title.trim()}
              onClick={handleSave}
              className="lisso-btn-black text-xs px-5"
            >
              {saving ? 'Menyimpan...' : 'Simpan Catatan'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
