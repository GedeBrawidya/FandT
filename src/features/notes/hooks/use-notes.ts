import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getMockNotes, saveMockNote, deleteMockNote, type NoteDoc } from '@/lib/mock-storage'
import { useAuth } from '@/app/auth'
import { supabase } from '@/lib/supabase'
import { toast } from '@/components/ui/use-toast'
import { getFriendlyErrorMessage } from '@/lib/errors'

const localKey = (userId: string) => `fandt_notes_${userId}`

function readLocalNotes(userId: string): NoteDoc[] {
  try {
    const stored = localStorage.getItem(localKey(userId))
    return stored ? (JSON.parse(stored) as NoteDoc[]) : []
  } catch {
    return []
  }
}

function writeLocalNotes(userId: string, notes: NoteDoc[]) {
  localStorage.setItem(localKey(userId), JSON.stringify(notes))
}

export function useNotes() {
  const qc = useQueryClient()
  const { session, isDemo } = useAuth()
  const userId = session?.user?.id

  const { data: notes = [], isLoading } = useQuery({
    queryKey: ['notes', userId, isDemo],
    queryFn: async (): Promise<NoteDoc[]> => {
      if (isDemo || !userId) {
        return isDemo ? getMockNotes() : []
      }

      if (supabase) {
        const { data, error } = await supabase
          .from('notes')
          .select('*')
          .eq('user_id', userId)
          .order('updated_at', { ascending: false })

        if (!error && data) {
          return data as NoteDoc[]
        }
      }

      return readLocalNotes(userId)
    },
    enabled: Boolean(session),
  })

  const saveNoteMutation = useMutation({
    mutationFn: async (data: Partial<NoteDoc> & { title: string; content: string }) => {
      if (isDemo || !userId) {
        return saveMockNote(data)
      }

      const now = new Date().toISOString()

      if (supabase) {
        const isExistingUuid = Boolean(
          data.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.id),
        )

        if (isExistingUuid && data.id) {
          const { data: updated, error } = await supabase
            .from('notes')
            .update({
              title: data.title,
              content: data.content,
              cover_url: data.cover_url ?? null,
              icon: data.icon || '📝',
              tag: data.tag || 'Notes',
              updated_at: now,
            })
            .eq('id', data.id)
            .eq('user_id', userId)
            .select()
            .single()

          if (!error && updated) return updated as NoteDoc
        } else {
          const { data: inserted, error } = await supabase
            .from('notes')
            .insert({
              user_id: userId,
              title: data.title,
              content: data.content,
              cover_url: data.cover_url ?? null,
              icon: data.icon || '📝',
              tag: data.tag || 'Notes',
            })
            .select()
            .single()

          if (!error && inserted) return inserted as NoteDoc
        }
      }

      // Per-user local storage fallback if optional 0005 notes table isn't deployed yet
      const current = readLocalNotes(userId)
      const newDoc: NoteDoc = {
        id: data.id || `note-${Date.now()}`,
        title: data.title,
        content: data.content,
        cover_url: data.cover_url || null,
        icon: data.icon || '📝',
        tag: data.tag || 'Notes',
        created_at: data.created_at || now,
        updated_at: now,
      }
      const existingIdx = current.findIndex((n) => n.id === newDoc.id)
      const next =
        existingIdx >= 0
          ? current.map((n, i) => (i === existingIdx ? newDoc : n))
          : [newDoc, ...current]
      writeLocalNotes(userId, next)
      return newDoc
    },
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ['notes'] })
      toast({
        title: variables.id ? 'Catatan diperbarui' : 'Catatan tersimpan',
        description: 'Perubahan catatan berhasil disimpan.',
        variant: 'success',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal menyimpan catatan',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })

  const deleteNoteMutation = useMutation({
    mutationFn: async (noteId: string) => {
      if (isDemo || !userId) {
        deleteMockNote(noteId)
        return
      }

      if (supabase && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(noteId)) {
        const { error } = await supabase
          .from('notes')
          .delete()
          .eq('id', noteId)
          .eq('user_id', userId)
        if (!error) return
      }

      const current = readLocalNotes(userId)
      writeLocalNotes(
        userId,
        current.filter((n) => n.id !== noteId),
      )
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notes'] })
      toast({
        title: 'Catatan dihapus',
        description: 'Catatan berhasil dihapus.',
        variant: 'default',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal menghapus catatan',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })

  return {
    notes,
    isLoading,
    saveNote: saveNoteMutation.mutateAsync,
    deleteNote: deleteNoteMutation.mutateAsync,
  }
}
