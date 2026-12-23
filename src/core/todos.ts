// Local To-Do list stored in SQLite (populated from AI email summaries or added manually).
import type { TodoItem } from '../shared/types'
import { all, get, insert, now, type Row, run } from './db'
import { bus } from './events'

function rowToTodo(r: Row): TodoItem {
    return {
        id: Number(r.id),
        title: String(r.title || ''),
        done: !!r.done,
        thread_id: r.thread_id != null ? Number(r.thread_id) : null,
        thread_subject: r.thread_subject ?? null,
        from_email: r.from_email ?? null,
        created_at: Number(r.created_at) || 0,
        done_at: r.done_at != null ? Number(r.done_at) : null,
    }
}

export function listTodos(filter: 'open' | 'done' | 'all' = 'all'): TodoItem[] {
    const where = filter === 'open' ? 'WHERE done = 0' : filter === 'done' ? 'WHERE done = 1' : ''
    return all(`SELECT * FROM todos ${where} ORDER BY done ASC, created_at DESC, id DESC`).map(rowToTodo)
}

export function openTodoCount(): number {
    return get<{ n: number }>('SELECT COUNT(*) n FROM todos WHERE done = 0')?.n || 0
}

export function addTodo(input: {
    title: string
    thread_id?: number | null
    thread_subject?: string | null
    from_email?: string | null
}): TodoItem {
    const title = input.title.trim()
    if (!title) {
        throw new Error('To-do title cannot be empty')
    }
    const tid = input.thread_id ?? null
    if (tid !== null) {
        const existing = get(
            'SELECT * FROM todos WHERE thread_id = ? AND LOWER(TRIM(title)) = LOWER(?) LIMIT 1',
            tid,
            title,
        )
        if (existing) {
            return rowToTodo(existing)
        }
    }
    const ts = now()
    const id = insert('todos', {
        title,
        done: 0,
        thread_id: tid,
        thread_subject: input.thread_subject ?? null,
        from_email: input.from_email ?? null,
        created_at: ts,
        done_at: null,
    })
    bus.emitEvent({ type: 'todos-changed' })
    return rowToTodo(get('SELECT * FROM todos WHERE id = ?', id)!)
}

export function toggleTodo(id: number, done?: boolean): TodoItem {
    const cur = get('SELECT * FROM todos WHERE id = ?', id)
    if (!cur) {
        throw new Error('To-do item does not exist')
    }
    const nextDone = done !== undefined ? done : !cur.done
    run('UPDATE todos SET done = ?, done_at = ? WHERE id = ?', nextDone ? 1 : 0, nextDone ? now() : null, id)
    bus.emitEvent({ type: 'todos-changed' })
    return rowToTodo(get('SELECT * FROM todos WHERE id = ?', id)!)
}

export function deleteTodo(id: number): void {
    run('DELETE FROM todos WHERE id = ?', id)
    bus.emitEvent({ type: 'todos-changed' })
}

export function clearCompletedTodos(): number {
    const n = get<{ n: number }>('SELECT COUNT(*) n FROM todos WHERE done = 1')?.n || 0
    if (n > 0) {
        run('DELETE FROM todos WHERE done = 1')
        bus.emitEvent({ type: 'todos-changed' })
    }
    return n
}
