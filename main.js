import { createClient } from '@supabase/supabase-js'
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabase.config.js'

// ── Supabase client ──────────────────────────────────────────
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

// ── State ────────────────────────────────────────────────────
let todos = []
let currentFilter = 'all'
let currentPriority = 'normal'
let pendingDeleteId = null

// ── DOM refs ─────────────────────────────────────────────────
const taskList     = document.getElementById('task-list')
const emptyState   = document.getElementById('empty-state')
const taskInput    = document.getElementById('task-input')
const addBtn       = document.getElementById('add-btn')
const progressBar  = document.getElementById('progress-bar')
const statsBadge   = document.getElementById('stats-badge')
const greetingEl   = document.getElementById('greeting')
const dateEl       = document.getElementById('date-display')
const toast        = document.getElementById('toast')
const confirmOverlay = document.getElementById('confirm-overlay')
const confirmCancel  = document.getElementById('confirm-cancel')
const confirmOk      = document.getElementById('confirm-ok')

// ── Init ─────────────────────────────────────────────────────
setDateHeader()
loadTodos()
subscribeToChanges()

// ── Date & greeting ──────────────────────────────────────────
function setDateHeader() {
  const now = new Date()
  const hour = now.getHours()
  let greeting = 'Good evening'
  if (hour < 12) greeting = 'Good morning'
  else if (hour < 18) greeting = 'Good afternoon'
  greetingEl.textContent = greeting

  dateEl.textContent = now.toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long'
  })
}

// ── Load todos ───────────────────────────────────────────────
async function loadTodos() {
  const { data, error } = await supabase
    .from('todos')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) {
    showToast('Could not load tasks')
    console.error(error)
    return
  }
  todos = data
  renderAll()
}

// ── Real-time subscription ───────────────────────────────────
function subscribeToChanges() {
  supabase
    .channel('todos-changes')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'todos' }, (payload) => {
      if (payload.eventType === 'INSERT') {
        if (!todos.find(t => t.id === payload.new.id)) {
          todos.unshift(payload.new)
          renderAll()
        }
      } else if (payload.eventType === 'UPDATE') {
        todos = todos.map(t => t.id === payload.new.id ? payload.new : t)
        renderAll()
      } else if (payload.eventType === 'DELETE') {
        todos = todos.filter(t => t.id !== payload.old.id)
        renderAll()
      }
    })
    .subscribe()
}

// ── Add todo ─────────────────────────────────────────────────
addBtn.addEventListener('click', addTodo)
taskInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') addTodo()
})

async function addTodo() {
  const title = taskInput.value.trim()
  if (!title) {
    taskInput.focus()
    taskInput.style.borderColor = '#d64c2a'
    setTimeout(() => { taskInput.style.borderColor = '' }, 1000)
    return
  }

  taskInput.value = ''
  const { data, error } = await supabase
    .from('todos')
    .insert([{ title, priority: currentPriority }])
    .select()
    .single()

  if (error) { showToast('Failed to add task'); console.error(error); return }
  todos.unshift(data)
  renderAll()
  showToast('Task added')
}

// ── Toggle complete ──────────────────────────────────────────
async function toggleTodo(id) {
  const todo = todos.find(t => t.id === id)
  if (!todo) return

  const { error } = await supabase
    .from('todos')
    .update({ completed: !todo.completed })
    .eq('id', id)

  if (error) { showToast('Failed to update task'); return }
  todo.completed = !todo.completed
  renderAll()
}

// ── Delete todo ──────────────────────────────────────────────
function confirmDelete(id) {
  pendingDeleteId = id
  document.getElementById('confirm-msg').textContent = 'Delete this task?'
  confirmOverlay.style.display = 'flex'
}

confirmCancel.addEventListener('click', () => {
  confirmOverlay.style.display = 'none'
  pendingDeleteId = null
})

confirmOk.addEventListener('click', async () => {
  confirmOverlay.style.display = 'none'
  if (!pendingDeleteId) return

  const { error } = await supabase
    .from('todos')
    .delete()
    .eq('id', pendingDeleteId)

  if (error) { showToast('Failed to delete task'); return }
  todos = todos.filter(t => t.id !== pendingDeleteId)
  pendingDeleteId = null
  renderAll()
  showToast('Task deleted')
})

// ── Filter tabs ──────────────────────────────────────────────
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'))
    tab.classList.add('active')
    currentFilter = tab.dataset.filter
    renderAll()
  })
})

// ── Priority buttons ─────────────────────────────────────────
document.querySelectorAll('.pri-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.pri-btn').forEach(b => b.classList.remove('active'))
    btn.classList.add('active')
    currentPriority = btn.dataset.pri
  })
})

// ── Render ───────────────────────────────────────────────────
function renderAll() {
  updateStats()
  const filtered = getFiltered()

  // Remove all task cards (not empty state)
  Array.from(taskList.children).forEach(child => {
    if (!child.id || child.id !== 'empty-state') child.remove()
  })

  if (filtered.length === 0) {
    emptyState.style.display = 'block'
    return
  }
  emptyState.style.display = 'none'

  const fragment = document.createDocumentFragment()
  filtered.forEach(todo => {
    fragment.appendChild(createTaskCard(todo))
  })
  taskList.appendChild(fragment)
}

function getFiltered() {
  switch (currentFilter) {
    case 'active': return todos.filter(t => !t.completed)
    case 'done':   return todos.filter(t => t.completed)
    case 'high':   return todos.filter(t => t.priority === 'high')
    default:       return todos
  }
}

function createTaskCard(todo) {
  const card = document.createElement('div')
  card.className = `task-card${todo.priority === 'high' ? ' high' : ''}${todo.completed ? ' done' : ''}`
  card.dataset.id = todo.id

  const checkbox = document.createElement('div')
  checkbox.className = `checkbox${todo.completed ? ' checked' : ''}`
  checkbox.addEventListener('click', () => toggleTodo(todo.id))

  const body = document.createElement('div')
  body.className = 'task-body'

  const title = document.createElement('div')
  title.className = 'task-title'
  title.textContent = todo.title

  const meta = document.createElement('div')
  meta.className = 'task-meta'

  const created = new Date(todo.created_at)
  const timeStr = created.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  const timeEl = document.createElement('span')
  timeEl.textContent = timeStr
  meta.appendChild(timeEl)

  if (todo.priority === 'high') {
    const badge = document.createElement('span')
    badge.className = 'pri-badge'
    badge.textContent = 'HIGH'
    meta.appendChild(badge)
  }

  body.appendChild(title)
  body.appendChild(meta)

  const delBtn = document.createElement('button')
  delBtn.className = 'delete-btn'
  delBtn.setAttribute('aria-label', 'Delete task')
  delBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none">
    <path d="M3 4h10M6 4V2.5a.5.5 0 01.5-.5h3a.5.5 0 01.5.5V4M5 4l.5 8.5h5L11 4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
  </svg>`
  delBtn.addEventListener('click', () => confirmDelete(todo.id))

  card.appendChild(checkbox)
  card.appendChild(body)
  card.appendChild(delBtn)

  return card
}

// ── Stats & progress ─────────────────────────────────────────
function updateStats() {
  const total = todos.length
  const done = todos.filter(t => t.completed).length
  const remaining = total - done
  const pct = total === 0 ? 0 : Math.round((done / total) * 100)

  progressBar.style.width = pct + '%'
  statsBadge.textContent = remaining === 0 && total > 0
    ? 'All done ✦'
    : `${remaining} left`
}

// ── Toast notification ───────────────────────────────────────
let toastTimer = null
function showToast(msg) {
  toast.textContent = msg
  toast.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2500)
}
