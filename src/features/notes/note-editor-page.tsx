import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useNotes } from '@/features/notes/hooks/use-notes'
import { confirmDialog } from '@/components/ui/confirm-dialog'
import { sanitizeNoteHtml } from '@/lib/sanitize-html'
import {
  ArrowLeft,
  Bold,
  Italic,
  Underline,
  Heading2,
  List,
  ListOrdered,
  CheckSquare,
  Quote,
  Image as ImageIcon,
  Trash2,
  Check,
  X,
  Smile,
} from 'lucide-react'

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

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function toEditorHtml(raw: string): string {
  if (!raw) return ''
  // If already contains HTML tags, sanitize before rendering; otherwise convert plain text newlines to <br>
  if (/<[a-z][\s\S]*>/i.test(raw)) {
    return sanitizeNoteHtml(raw)
  }
  return escapeHtml(raw).replace(/\n/g, '<br>')
}

export function NoteEditorPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { notes, isLoading, saveNote, deleteNote } = useNotes()

  const existingNote = id ? notes.find((n) => n.id === id) : undefined

  const [title, setTitle] = useState('')
  const [coverUrl, setCoverUrl] = useState<string | null>(null)
  const [icon, setIcon] = useState('📝')
  const [tag, setTag] = useState('Notes')
  const [showCoverPicker, setShowCoverPicker] = useState(false)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [saving, setSaving] = useState(false)
  const [activeFormats, setActiveFormats] = useState<Record<string, boolean>>({})

  const editorRef = useRef<HTMLDivElement | null>(null)
  const initializedForId = useRef<string | null>(null)

  useEffect(() => {
    const key = id ?? 'new'
    if (initializedForId.current === key) return

    if (id && isLoading) return

    if (existingNote) {
      setTitle(existingNote.title)
      setCoverUrl(existingNote.cover_url ?? null)
      setIcon(existingNote.icon || '📝')
      setTag(existingNote.tag || 'Notes')
      if (editorRef.current) {
        editorRef.current.innerHTML = toEditorHtml(existingNote.content)
      }
      initializedForId.current = key
    } else if (!id) {
      setTitle('')
      setCoverUrl(null)
      setIcon('📝')
      setTag('Notes')
      if (editorRef.current) {
        editorRef.current.innerHTML = ''
      }
      initializedForId.current = key
    }
  }, [id, existingNote, isLoading])

  const syncFormatState = useCallback(() => {
    try {
      const block = document.queryCommandValue('formatBlock')?.toLowerCase() ?? ''
      setActiveFormats({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        ul: document.queryCommandState('insertUnorderedList'),
        ol: document.queryCommandState('insertOrderedList'),
        h2: block === 'h2' || block === 'h1',
        quote: block === 'blockquote',
      })
    } catch {
      // ignore if selection isn't active
    }
  }, [])

  const execFormat = (command: string, value?: string) => {
    editorRef.current?.focus()
    if (command === 'heading') {
      const current = document.queryCommandValue('formatBlock')?.toLowerCase()
      document.execCommand('formatBlock', false, current === 'h2' ? 'p' : 'h2')
    } else if (command === 'quote') {
      const current = document.queryCommandValue('formatBlock')?.toLowerCase()
      document.execCommand('formatBlock', false, current === 'blockquote' ? 'p' : 'blockquote')
    } else if (command === 'checklist') {
      document.execCommand('insertHTML', false, '<div>☐&nbsp;</div>')
    } else {
      document.execCommand(command, false, value)
    }
    syncFormatState()
  }

  const handleSave = async () => {
    const trimmedTitle = title.trim() || 'Catatan Tanpa Judul'
    const htmlContent = sanitizeNoteHtml(editorRef.current?.innerHTML?.trim() ?? '')

    setSaving(true)
    try {
      await saveNote({
        id: existingNote?.id,
        title: trimmedTitle,
        content: htmlContent,
        cover_url: coverUrl,
        icon,
        tag,
      })
      navigate('/productivity')
    } catch {
      // handled by mutation toast
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!existingNote?.id) return
    const ok = await confirmDialog({
      title: 'Hapus Catatan',
      description: `Yakin ingin menghapus "${title || 'catatan ini'}"? Tindakan ini tidak bisa dibatalkan.`,
      confirmText: 'Hapus Catatan',
      cancelText: 'Batal',
      variant: 'destructive',
    })
    if (!ok) return
    try {
      await deleteNote(existingNote.id)
      navigate('/productivity')
    } catch {
      // handled by mutation toast
    }
  }

  return (
    <div className="flex-1 flex flex-col max-w-3xl w-full mx-auto animate-in fade-in duration-200">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-stone-200/70 dark:border-white/[0.08]">
        <button
          type="button"
          onClick={() => navigate('/productivity')}
          className="inline-flex items-center gap-1.5 px-3 py-2 -ml-2 rounded-full text-xs font-bold text-stone-700 dark:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-white/10 transition-colors"
        >
          <ArrowLeft size={16} />
          <span>Catatan</span>
        </button>

        <div className="flex items-center gap-1.5">
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowEmojiPicker((v) => !v)
                setShowCoverPicker(false)
              }}
              className="h-9 px-2.5 rounded-full bg-white dark:bg-[#141414] border border-stone-200/80 dark:border-white/[0.1] flex items-center gap-1.5 text-sm hover:bg-stone-100 dark:hover:bg-white/10 transition-colors"
              title="Pilih ikon"
            >
              <span>{icon}</span>
              <Smile size={13} className="text-stone-400" />
            </button>

            {showEmojiPicker && (
              <div className="absolute right-0 mt-2 p-2 rounded-2xl bg-white dark:bg-[#1a1a1e] border border-stone-200 dark:border-white/[0.12] shadow-xl z-30 flex items-center gap-1">
                {EMOJI_OPTIONS.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => {
                      setIcon(e)
                      setShowEmojiPicker(false)
                    }}
                    className={`h-8 w-8 rounded-lg flex items-center justify-center text-base transition-colors ${
                      icon === e ? 'bg-stone-200 dark:bg-stone-700' : 'hover:bg-stone-100 dark:hover:bg-stone-800'
                    }`}
                  >
                    {e}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setShowCoverPicker((v) => !v)
              setShowEmojiPicker(false)
            }}
            className="h-9 px-3 rounded-full bg-white dark:bg-[#141414] border border-stone-200/80 dark:border-white/[0.1] text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 transition-colors flex items-center gap-1.5"
            title="Atur sampul"
          >
            <ImageIcon size={14} />
            <span className="hidden sm:inline">Cover</span>
          </button>

          {existingNote?.id && (
            <button
              type="button"
              onClick={handleDelete}
              aria-label="Hapus catatan"
              className="h-9 w-9 rounded-full bg-white dark:bg-[#141414] border border-stone-200/80 dark:border-white/[0.1] text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center transition-colors"
              title="Hapus catatan"
            >
              <Trash2 size={15} />
            </button>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="lisso-btn-black min-h-[36px] px-4 py-1.5 text-xs gap-1.5"
          >
            <Check size={14} />
            <span>{saving ? 'Menyimpan...' : 'Simpan'}</span>
          </button>
        </div>
      </div>

      {/* Cover Picker Drawer */}
      {showCoverPicker && (
        <div className="mt-3 p-3 rounded-2xl bg-white dark:bg-[#141414] border border-stone-200/80 dark:border-white/[0.08] flex items-center gap-2 overflow-x-auto no-scrollbar">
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
          {coverUrl && (
            <button
              type="button"
              onClick={() => {
                setCoverUrl(null)
                setShowCoverPicker(false)
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 shrink-0"
            >
              Hapus Cover
            </button>
          )}
        </div>
      )}

      {/* Note Paper Surface */}
      <div className="mt-4 flex-1 flex flex-col lisso-card overflow-hidden">
        {coverUrl && (
          <div className="relative h-36 sm:h-48 w-full overflow-hidden shrink-0">
            <img
              src={coverUrl}
              alt="Cover"
              loading="lazy"
              onError={(e) => {
                e.currentTarget.style.display = 'none'
              }}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
            <button
              type="button"
              onClick={() => setCoverUrl(null)}
              aria-label="Hapus cover"
              className="absolute top-3 right-3 h-8 w-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors"
            >
              <X size={14} />
            </button>
          </div>
        )}

        <div className="p-5 sm:p-8 flex-1 flex flex-col gap-4">
          {/* Tag Selector */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {TAG_OPTIONS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTag(t.id)}
                className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-bold transition-all ${
                  tag === t.id
                    ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                    : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200/80 dark:hover:bg-stone-700'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Title */}
          <input
            type="text"
            placeholder="Judul catatan..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full text-2xl sm:text-3xl font-black bg-transparent text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 tracking-tight"
          />

          {/* Rich Text Body */}
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            onKeyUp={syncFormatState}
            onMouseUp={syncFormatState}
            onFocus={syncFormatState}
            data-placeholder="Mulai tulis catatanmu di sini..."
            className="flex-1 min-h-[280px] sm:min-h-[360px] text-base sm:text-[15px] leading-relaxed text-stone-800 dark:text-stone-200 focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 empty:before:content-[attr(data-placeholder)] empty:before:text-stone-400 [&_h2]:text-xl [&_h2]:font-extrabold [&_h2]:mt-3 [&_h2]:mb-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-1.5 [&_blockquote]:border-l-4 [&_blockquote]:border-stone-300 [&_blockquote]:dark:border-stone-600 [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-stone-600 [&_blockquote]:dark:text-stone-400"
          />
        </div>
      </div>

      {/* Bottom Formatting Navbar (Mobile docked like navbar, Desktop floating pill) */}
      <div
        role="toolbar"
        aria-label="Alat format catatan"
        className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] inset-x-3 max-w-md mx-auto z-40 md:sticky md:bottom-4 md:mt-4 md:inset-x-auto md:w-fit flex items-center justify-between md:justify-center gap-1 p-1.5 rounded-[24px] bg-[#FAF7F2]/95 dark:bg-[#16171C]/95 backdrop-blur-2xl border border-stone-300/80 dark:border-white/[0.16] shadow-[0_14px_36px_-8px_rgba(25,20,12,0.22)] dark:shadow-[0_18px_44px_rgba(0,0,0,0.8)]"
      >
        {[
          { key: 'h2', icon: Heading2, label: 'Judul (Header)', action: () => execFormat('heading') },
          { key: 'bold', icon: Bold, label: 'Tebal (Bold)', action: () => execFormat('bold') },
          { key: 'italic', icon: Italic, label: 'Miring (Italic)', action: () => execFormat('italic') },
          { key: 'underline', icon: Underline, label: 'Garis Bawah', action: () => execFormat('underline') },
          { key: 'ul', icon: List, label: 'Daftar Poin', action: () => execFormat('insertUnorderedList') },
          { key: 'ol', icon: ListOrdered, label: 'Daftar Angka', action: () => execFormat('insertOrderedList') },
          { key: 'checklist', icon: CheckSquare, label: 'Ceklis', action: () => execFormat('checklist') },
          { key: 'quote', icon: Quote, label: 'Kutipan', action: () => execFormat('quote') },
        ].map((tool) => {
          const Icon = tool.icon
          const isActive = Boolean(activeFormats[tool.key])
          return (
            <button
              key={tool.key}
              type="button"
              onMouseDown={(e) => {
                // Keep editor selection intact when tapping toolbar buttons
                e.preventDefault()
                tool.action()
              }}
              aria-label={tool.label}
              title={tool.label}
              className={`h-10 flex-1 md:flex-none md:w-10 rounded-2xl flex items-center justify-center transition-colors ${
                isActive
                  ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 shadow-xs'
                  : 'text-stone-700 hover:bg-stone-200/80 hover:text-stone-950 dark:text-stone-300 dark:hover:bg-white/10 dark:hover:text-white'
              }`}
            >
              <Icon size={17} />
            </button>
          )
        })}
      </div>
    </div>
  )
}
