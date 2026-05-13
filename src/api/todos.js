const BASE_URL = 'https://dummyjson.com/todos'

function toNumber(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n : undefined
}

async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  })

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`API Error ${res.status}: ${text || res.statusText}`)
  }

  
  return res.json()
}

export async function getTodos() {
  const data = await apiFetch(`${BASE_URL}?limit=50`)
  
  return data.todos || []
}

export async function addTodo({ title }) {
  const body = {
    
    todo: {
      todo: String(title ?? '').trim(),
      completed: false,
      userId: 1,
    },
  }

  const data = await apiFetch(`${BASE_URL}/add`, {
    method: 'POST',
    body: JSON.stringify(body.todo),
  })

   return data
}

export async function toggleTodo({ id, completed }) {
  const body = {
    completed: Boolean(completed),
  }

  
  const data = await apiFetch(`${BASE_URL}/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })

  return data
}

export async function deleteTodo({ id }) {
  
  const data = await apiFetch(`${BASE_URL}/${id}`, {
    method: 'DELETE',
  })
  return data
}

export async function searchTodos({ query }) {
  const q = String(query ?? '').trim()
  if (!q) return getTodos()

  const data = await apiFetch(`${BASE_URL}/search?q=${encodeURIComponent(q)}`)
  return data.todos || []
}

export function normalizeTodo(t) {
  return {
    id: toNumber(t?.id) ?? t?.id,
    todo: String(t?.todo ?? ''),
    completed: Boolean(t?.completed),
    userId: toNumber(t?.userId) ?? t?.userId,
  }
}

