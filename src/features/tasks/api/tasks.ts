import { getApiContext } from '@/lib/supabase'
import { getFriendlyErrorMessage } from '@/lib/errors'
import { getJakartaMonthStr } from '@/lib/format'
import type { Task, Subtask } from '@/types/database'
import {
  deleteMockSubtask,
  getMockTasks,
  saveMockSubtask,
  saveMockTask,
  setMockSubtaskDone,
  deleteMockTask,
} from '@/lib/mock-storage'

export interface TaskFilter {
  categoryId?: string
  priority?: 'low' | 'med' | 'high'
  status?: 'todo' | 'doing' | 'done'
  search?: string
  month?: string // YYYY-MM
}

export async function getTasks(filter?: TaskFilter): Promise<Task[]> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    let list = getMockTasks()
    if (filter?.categoryId) {
      list = list.filter((t) => t.category_id === filter.categoryId)
    }
    if (filter?.priority) {
      list = list.filter((t) => t.priority === filter.priority)
    }
    if (filter?.status) {
      list = list.filter((t) => t.status === filter.status)
    }
    if (filter?.search) {
      const q = filter.search.toLowerCase()
      list = list.filter(
        (t) => t.title.toLowerCase().includes(q) || t.notes?.toLowerCase().includes(q),
      )
    }
    if (filter?.month) {
      list = list.filter((t) => t.due_at && getJakartaMonthStr(t.due_at) === filter.month)
    }
    return list
  }

  if (ctx.mode === 'unauthenticated') {
    return []
  }

  let query = ctx.client
    .from('tasks')
    .select('*, category:categories(*), subtasks(*)')
    .eq('user_id', ctx.user.id)
    .eq('type', 'task')
    .is('deleted_at', null)
    .order('due_at', { ascending: true, nullsFirst: false })

  if (filter?.categoryId) {
    query = query.eq('category_id', filter.categoryId)
  }
  if (filter?.priority) {
    query = query.eq('priority', filter.priority)
  }
  if (filter?.status) {
    query = query.eq('status', filter.status)
  }
  if (filter?.search) {
    query = query.ilike('title', `%${filter.search}%`)
  }

  const { data, error } = await query
  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memuat daftar tugas.'))
  }

  let list = (data as Task[]) ?? []
  if (filter?.month) {
    list = list.filter((t) => t.due_at && getJakartaMonthStr(t.due_at) === filter.month)
  }
  return list
}

export async function getTaskById(id: string): Promise<Task | null> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return getMockTasks().find((t) => t.id === id) ?? null
  }
  if (ctx.mode === 'unauthenticated') {
    return null
  }

  const { data, error } = await ctx.client
    .from('tasks')
    .select('*, category:categories(*), subtasks(*)')
    .eq('id', id)
    .eq('user_id', ctx.user.id)
    .is('deleted_at', null)
    .maybeSingle()

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memuat detail tugas.'))
  }

  return (data as Task | null) ?? null
}

export async function createTask(
  taskData: Omit<Task, 'id' | 'created_at' | 'updated_at' | 'user_id' | 'category' | 'subtasks'> & {
    subtaskTitles?: string[]
  },
): Promise<Task> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    const subtasks = (taskData.subtaskTitles ?? []).map((t, idx) => ({
      id: `st-${Date.now()}-${idx}`,
      task_id: '',
      title: t,
      is_done: false,
      sort_order: idx,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }))
    return saveMockTask({ ...taskData, subtasks })
  }

  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk menambahkan tugas.')
  }

  const { subtaskTitles, ...insertData } = taskData
  const { data: created, error } = await ctx.client
    .from('tasks')
    .insert({ ...insertData, user_id: ctx.user.id })
    .select('*, category:categories(*), subtasks(*)')
    .single()

  if (error || !created) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal menambahkan tugas baru.'))
  }

  const cleanSubtasks = (subtaskTitles ?? []).map((t) => t.trim()).filter(Boolean)
  if (cleanSubtasks.length > 0) {
    const subtaskPayloads = cleanSubtasks.map((title, idx) => ({
      task_id: created.id,
      title,
      is_done: false,
      sort_order: idx,
    }))
    const { data: insertedSubtasks, error: subError } = await ctx.client
      .from('subtasks')
      .insert(subtaskPayloads)
      .select()

    if (subError) {
      throw new Error(getFriendlyErrorMessage(subError, 'Tugas tersimpan, tetapi gagal menambahkan subtugas.'))
    }
    return { ...(created as Task), subtasks: (insertedSubtasks as Subtask[]) ?? [] }
  }

  return created as Task
}

export async function updateTask(id: string, data: Partial<Task>): Promise<Task> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return saveMockTask({ id, ...data })
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk memperbarui tugas.')
  }

  const { category: _cat, subtasks: _sub, ...updatePayload } = data
  const { data: updated, error } = await ctx.client
    .from('tasks')
    .update({ ...updatePayload, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', ctx.user.id)
    .select('*, category:categories(*), subtasks(*)')
    .single()

  if (error || !updated) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memperbarui tugas.'))
  }

  return updated as Task
}

export async function deleteTask(id: string): Promise<void> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    deleteMockTask(id)
    return
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk menghapus tugas.')
  }

  const { error } = await ctx.client
    .from('tasks')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', ctx.user.id)

  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal menghapus tugas.'))
  }
}

export async function createSubtask(taskId: string, title: string): Promise<Subtask> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return saveMockSubtask(taskId, title)
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk menambahkan subtugas.')
  }

  const { data, error } = await ctx.client
    .from('subtasks')
    .insert({ task_id: taskId, title, is_done: false })
    .select()
    .single()

  if (error || !data) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal menambahkan subtugas.'))
  }
  return data as Subtask
}

export async function toggleSubtask(id: string, isDone: boolean): Promise<Subtask> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    return setMockSubtaskDone(id, isDone)
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk memperbarui subtugas.')
  }

  const { data, error } = await ctx.client
    .from('subtasks')
    .update({ is_done: isDone, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()

  if (error || !data) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal memperbarui status subtugas.'))
  }
  return data as Subtask
}

export async function deleteSubtask(id: string): Promise<void> {
  const ctx = await getApiContext()

  if (ctx.mode === 'demo') {
    deleteMockSubtask(id)
    return
  }
  if (ctx.mode === 'unauthenticated') {
    throw new Error('Kamu harus masuk terlebih dahulu untuk menghapus subtugas.')
  }

  const { error } = await ctx.client.from('subtasks').delete().eq('id', id)
  if (error) {
    throw new Error(getFriendlyErrorMessage(error, 'Gagal menghapus subtugas.'))
  }
}
