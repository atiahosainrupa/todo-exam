import React, { useEffect, useMemo, useState } from 'react'
import {
  addTodo,
  deleteTodo,
  getTodos,
  normalizeTodo,
  toggleTodo,
  
} from './api/todos'


const FILTERS = {
  all: 'all',
  active: 'active',
  completed: 'completed',
}

function uid(prefix = 't') {
  return `${prefix}_${Math.random().toString(16).slice(2)}_${Date.now()}`
}

const App = () => {
  const [todos, setTodos] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [title, setTitle] = useState('')
  const [filter, setFilter] = useState(FILTERS.all)
  const [query, setQuery] = useState('')

  const [editingId, setEditingId] = useState(null)
  const [editingText, setEditingText] = useState('')

  const [saving, setSaving] = useState(false)

  const [optimistic, setOptimistic] = useState({}) 

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        setLoading(true)
        setError('')
        const list = await getTodos()
        if (!alive) return
        setTodos(list.map(normalizeTodo))
      } catch (e) {
        if (!alive) return
        setError(e?.message || 'Something went wrong')
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    let alive = true
    const run = async () => {
      if (!query.trim()) return
      try {
        setLoading(true)
        setError('')
        const list = await searchTodos({ query })
        if (!alive) return
        setTodos(list.map(normalizeTodo))
      } catch (e) {
        if (!alive) return
        setError(e?.message || 'Search failed')
      } finally {
        if (alive) setLoading(false)
      }
    }

    const t = setTimeout(run, 350)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [query])

  const visibleTodos = useMemo(() => {
    const filtered = todos.filter((t) => {
      if (filter === FILTERS.active) return !t.completed
      if (filter === FILTERS.completed) return t.completed
      return true
    })

    return filtered
  }, [todos, filter])

  async function handleAdd(e) {
    e.preventDefault()
    const text = title.trim()
    if (!text) return

    try {
      setSaving(true)
      setError('')

      
      const tempId = uid('temp')
      const optimisticTodo = { id: tempId, todo: text, completed: false, userId: 1 }
      setTodos((prev) => [optimisticTodo, ...prev])
      setTitle('')

      const created = await addTodo({ title: text })
      const normalized = normalizeTodo(created?.todo ?? created)

      
      setTodos((prev) =>
        prev.map((t) => (t.id === tempId ? { ...t, id: normalized.id, userId: normalized.userId } : t)),
      )
    } catch (e2) {
      setError(e2?.message || 'Add failed')
      
      setTodos((prev) => prev.filter((t) => !String(t.id).startsWith('temp_')))
      setTitle(text)
    } finally {
      setSaving(false)
    }
  }

  async function handleToggle(t) {
    const id = t.id
    const nextCompleted = !t.completed

    try {
      setOptimistic((m) => ({ ...m, [id]: true }))
      
      setTodos((prev) => prev.map((x) => (x.id === id ? { ...x, completed: nextCompleted } : x)))

      await toggleTodo({ id, completed: nextCompleted })
    } catch (e) {
      setError(e?.message || 'Update failed')
      
      setTodos((prev) => prev.map((x) => (x.id === id ? { ...x, completed: t.completed } : x)))
    } finally {
      setOptimistic((m) => ({ ...m, [id]: false }))
    }
  }

  async function handleDelete(t) {
    const id = t.id
    try {
      setSaving(true)
      setError('')
      
      setTodos((prev) => prev.filter((x) => x.id !== id))
      await deleteTodo({ id })
    } catch (e) {
      setError(e?.message || 'Delete failed')
      
      try {
        const list = await getTodos()
        setTodos(list.map(normalizeTodo))
      } catch {
        
      }
    } finally {
      setSaving(false)
    }
  }

  async function handleUpdateTodo(t, nextText) {
    const id = t.id
    const next = String(nextText ?? '').trim()
    if (!next) return

    const previous = t.todo
    try {
      setSaving(true)
      setError('')
      
      setTodos((prev) => prev.map((x) => (x.id === id ? { ...x, todo: next } : x)))

      const updated = await updateTodo({ id, todo: next })
      const normalized = normalizeTodo(updated?.todo ?? updated)

      setTodos((prev) => prev.map((x) => (x.id === id ? { ...x, todo: normalized.todo } : x)))
    } catch (e) {
      setError(e?.message || 'Edit failed')
      setTodos((prev) => prev.map((x) => (x.id === id ? { ...x, todo: previous } : x)))
    } finally {
      setSaving(false)
    }
  }


  return (
    <div className="page">
      <div className="card">
        <header className="header">
          <h1>Todo</h1>
          <div className="meta">DummyJSON API integrated</div>
        </header>

        <form onSubmit={handleAdd} className="addRow">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add a todo..."
            className="input"
            disabled={loading || saving}
          />
          <button className="btn" type="submit" disabled={loading || saving || !title.trim()}>
            {saving ? 'Saving…' : 'Add'}
          </button>
        </form>

        <div className="controls">
          <div className="segmented" role="tablist" aria-label="filters">
            <button
              type="button"
              className={filter === FILTERS.all ? 'seg active' : 'seg'}
              onClick={() => {
                setFilter(FILTERS.all)
                setQuery('')
              }}
            >
              All
            </button>
            <button
              type="button"
              className={filter === FILTERS.active ? 'seg active' : 'seg'}
              onClick={() => {
                setFilter(FILTERS.active)
                setQuery('')
              }}
            >
              Active
            </button>
            <button
              type="button"
              className={filter === FILTERS.completed ? 'seg active' : 'seg'}
              onClick={() => {
                setFilter(FILTERS.completed)
                setQuery('')
              }}
            >
              Completed
            </button>
          </div>
        </div>



        {error ? <div className="error">{error}</div> : null}

        <div className="list">
          {loading && todos.length === 0 ? (
            <div className="empty">Loading…</div>
          ) : visibleTodos.length === 0 ? (
            <div className="empty">No todos found.</div>
          ) : (
            visibleTodos.map((t) => (
              <div key={t.id} className={t.completed ? 'row done' : 'row'}>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(t.completed)}
                    onChange={() => handleToggle(t)}
                    disabled={loading || saving || optimistic[t.id]}
                  />
                  <span className="box" />
                </label>

                <div className="text">
                  {editingId === t.id ? (
                    <input
                      className="input"
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleUpdateTodo(t, editingText)
                        if (e.key === 'Escape') {
                          setEditingId(null)
                          setEditingText('')
                        }
                      }}
                      disabled={loading || saving}
                      autoFocus
                    />
                  ) : (
                    <div className="title">{t.todo}</div>
                  )}
                  <div className="sub">ID: {t.id}</div>
                </div>

                {editingId === t.id ? (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      className="iconBtn"
                      type="button"
                      disabled={loading || saving}
                      onClick={() => handleUpdateTodo(t, editingText)}
                      title="Save"
                      aria-label="save"
                    >
                      ✓
                    </button>
                    <button
                      className="iconBtn"
                      type="button"
                      disabled={loading || saving}
                      onClick={() => {
                        setEditingId(null)
                        setEditingText('')
                      }}
                      title="Cancel"
                      aria-label="cancel"
                    >
                      ⟲
                    </button>
                  </div>
                ) : (
                  <button
                    className="iconBtn"
                    type="button"
                    onClick={() => {
                      setEditingId(t.id)
                      setEditingText(t.todo)
                    }}
                    disabled={loading || saving}
                    aria-label="edit"
                    title="Edit"
                  >
                    ✎
                  </button>
                )}

                <button
                  className="iconBtn"
                  type="button"
                  onClick={() => handleDelete(t)}
                  disabled={loading || saving || editingId === t.id}
                  aria-label="delete"
                  title="Delete"
                >
                  ✕
                </button>
              </div>

            ))
          )}
        </div>

        <footer className="footer">
          <div>
            Total: <b>{todos.length}</b>
          </div>
          <div>
            Showing: <b>{visibleTodos.length}</b>
          </div>
        </footer>
      </div>
    </div>
  )
}

export default App

