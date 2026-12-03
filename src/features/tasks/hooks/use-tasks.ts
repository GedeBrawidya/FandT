import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
  createSubtask,
  toggleSubtask,
  deleteSubtask,
  type TaskFilter,
} from '@/features/tasks/api/tasks'
import type { Task } from '@/types/database'
import { toast } from '@/components/ui/use-toast'
import { getFriendlyErrorMessage } from '@/lib/errors'

export function useTasks(filter?: TaskFilter) {
  return useQuery({
    queryKey: ['tasks', filter],
    queryFn: () => getTasks(filter),
  })
}

export function useTask(id: string) {
  return useQuery({
    queryKey: ['task', id],
    queryFn: () => getTaskById(id),
    enabled: Boolean(id),
  })
}

export function useCreateTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: createTask,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks'] })
      toast({
        title: 'Tugas ditambahkan',
        description: 'Tugas baru masuk ke daftar prioritasmu.',
        variant: 'success',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal menambahkan tugas',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}

export function useUpdateTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Task> }) => updateTask(id, data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ['tasks'] })
      qc.invalidateQueries({ queryKey: ['task', id] })
      toast({
        title: 'Tugas diperbarui',
        variant: 'success',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal memperbarui tugas',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}

export function useDeleteTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteTask(id),
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ['tasks'] })
      qc.invalidateQueries({ queryKey: ['task', id] })
      toast({
        title: 'Tugas dihapus',
        variant: 'default',
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal menghapus tugas',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}

export function useToggleTaskStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'todo' | 'doing' | 'done' }) => {
      const completed_at = status === 'done' ? new Date().toISOString() : null
      return updateTask(id, { status, completed_at })
    },
    onSuccess: (_, { id, status }) => {
      qc.invalidateQueries({ queryKey: ['tasks'] })
      qc.invalidateQueries({ queryKey: ['task', id] })
      if (status === 'done') {
        toast({
          title: 'Tugas selesai!',
          variant: 'success',
          duration: 2000,
        })
      }
    },
    onError: (err) => {
      toast({
        title: 'Gagal mengubah status tugas',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}

export function useCreateSubtask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ taskId, title }: { taskId: string; title: string }) =>
      createSubtask(taskId, title),
    onSuccess: (_, { taskId }) => {
      qc.invalidateQueries({ queryKey: ['task', taskId] })
      qc.invalidateQueries({ queryKey: ['tasks'] })
      toast({
        title: 'Subtugas ditambahkan',
        variant: 'success',
        duration: 2000,
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal menambahkan subtugas',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}

export function useToggleSubtask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, isDone }: { id: string; isDone: boolean; taskId: string }) =>
      toggleSubtask(id, isDone),
    onSuccess: (_, { taskId }) => {
      qc.invalidateQueries({ queryKey: ['tasks'] })
      qc.invalidateQueries({ queryKey: ['task', taskId] })
    },
    onError: (err) => {
      toast({
        title: 'Gagal memperbarui subtugas',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}

export function useDeleteSubtask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id }: { id: string; taskId: string }) => deleteSubtask(id),
    onSuccess: (_, { taskId }) => {
      qc.invalidateQueries({ queryKey: ['tasks'] })
      qc.invalidateQueries({ queryKey: ['task', taskId] })
      toast({
        title: 'Subtugas dihapus',
        variant: 'default',
        duration: 2000,
      })
    },
    onError: (err) => {
      toast({
        title: 'Gagal menghapus subtugas',
        description: getFriendlyErrorMessage(err),
        variant: 'destructive',
      })
    },
  })
}
