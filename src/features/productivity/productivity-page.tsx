import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useNotes } from '@/features/notes/hooks/use-notes'
import { Plus, Search } from 'lucide-react'

function stripHtmlPreview(raw: string): string {
  return raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(div|p|h1|h2|h3|li|blockquote)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function ProductivityPage() {
  const navigate = useNavigate()
  const { notes } = useNotes()
  const [noteSearch, setNoteSearch] = useState('')
  const [selectedTag, setSelectedTag] = useState<string>('')

  const filteredNotes = useMemo(() => {
    return notes.filter((n) => {
      const q = noteSearch.toLowerCase()
      const plain = stripHtmlPreview(n.content).toLowerCase()
      const matchesSearch = n.title.toLowerCase().includes(q) || plain.includes(q)
      const matchesTag = selectedTag
        ? n.tag?.toLowerCase() === selectedTag.toLowerCase() ||
          (selectedTag === 'Notes' && n.tag === 'Catatan') ||
          (selectedTag === 'Study' && n.tag === 'Kuliah') ||
          (selectedTag === 'Plans' && n.tag === 'Rencana') ||
          (selectedTag === 'Projects' && n.tag === 'Project') ||
          (selectedTag === 'Ideas' && n.tag === 'Ide')
        : true
      return matchesSearch && matchesTag
    })
  }, [notes, noteSearch, selectedTag])

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-stone-500 dark:text-stone-400">
            Catatan & Dokumen
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-900 dark:text-stone-100">
            Catatan, Rencana & Ide
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-stone-500 dark:text-stone-400">
            Simpan ide, catatan belajar, rencana proyek, dan itinerary perjalanan.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/notes/new')}
          className="lisso-btn-black text-xs gap-1.5 self-start"
        >
          <Plus size={16} />
          <span>Catatan Baru</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {[
            { id: '', label: 'Semua' },
            { id: 'Notes', label: 'Catatan' },
            { id: 'Study', label: 'Belajar' },
            { id: 'Itinerary', label: 'Itinerary' },
            { id: 'Plans', label: 'Rencana' },
            { id: 'Projects', label: 'Proyek' },
            { id: 'Ideas', label: 'Ide' },
          ].map((item) => {
            const isSelected = selectedTag === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedTag(item.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold tracking-tight transition-all shrink-0 ${
                  isSelected
                    ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 shadow-xs'
                    : 'bg-white dark:bg-[#141414] text-stone-600 dark:text-stone-300 border border-stone-200/70 dark:border-white/[0.08]'
                }`}
              >
                {item.label}
              </button>
            )
          })}
        </div>

        <div className="relative w-full sm:w-64 shrink-0">
          <Search size={14} className="absolute left-3.5 top-3.5 text-stone-400" />
          <input
            type="text"
            placeholder="Cari catatan atau rencana..."
            value={noteSearch}
            onChange={(e) => setNoteSearch(e.target.value)}
            className="w-full text-base sm:text-xs font-medium h-10 pl-9 pr-3.5 rounded-full bg-white dark:bg-[#141414] text-stone-900 dark:text-stone-100 border border-stone-200/70 dark:border-white/[0.08] focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredNotes.map((note) => (
          <div
            key={note.id}
            onClick={() => navigate(`/notes/${note.id}`)}
            className="group lisso-card overflow-hidden cursor-pointer hover:border-stone-400 dark:hover:border-stone-600 transition-all flex flex-col justify-between"
          >
            {note.cover_url && (
              <div className="h-32 w-full overflow-hidden shrink-0 relative">
                <img
                  src={note.cover_url}
                  alt=""
                  className="h-full w-full object-cover transition-opacity duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
              </div>
            )}

            <div className="p-5 space-y-2.5 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xl shrink-0">{note.icon || '📝'}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300">
                    {note.tag}
                  </span>
                </div>

                <h3 className="text-base font-extrabold text-stone-900 dark:text-stone-100 tracking-tight leading-snug group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                  {note.title}
                </h3>

                <div className="text-xs text-stone-600 dark:text-stone-300 font-medium leading-relaxed whitespace-pre-line line-clamp-6 mt-2">
                  {stripHtmlPreview(note.content)}
                </div>
              </div>

              <div className="pt-3 border-t border-stone-100 dark:border-white/[0.06] flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400 font-semibold">
                <span>Ketuk untuk buka / ubah</span>
                <span>→</span>
              </div>
            </div>
          </div>
        ))}

        <div
          onClick={() => navigate('/notes/new')}
          className="min-h-[200px] border-2 border-dashed border-stone-300/80 dark:border-stone-700/80 hover:border-stone-500 rounded-[28px] p-6 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all bg-white/30 dark:bg-white/[0.02] hover:bg-white/60 dark:hover:bg-white/[0.05]"
        >
          <div className="h-10 w-10 rounded-full bg-stone-200 dark:bg-stone-800 flex items-center justify-center text-stone-600 dark:text-stone-300">
            <Plus size={20} />
          </div>
          <span className="text-xs font-bold text-stone-600 dark:text-stone-300">
            Tambah Catatan atau Rencana
          </span>
        </div>
      </div>
    </div>
  )
}
