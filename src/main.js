import './style.css'
import { supabase } from './supabase'

const columns = [
    { key: 'todo', label: 'To Do' },
    { key: 'in_progress', label: 'In Progress' },
    { key: 'in_review', label: 'In Review' },
    { key: 'done', label: 'Done' },
]

let tasks = []
let draggedTaskId = null
let currentUser = null

init()

async function init() {
    document.body.innerHTML = `
    <div class="page">
      <h1>Loading...</h1>
      <p class="subtitle">Creating guest session...</p>
    </div>
  `

    const { data: sessionData } = await supabase.auth.getSession()

    if (sessionData.session?.user) {
        currentUser = sessionData.session.user
    } else {
        const { data, error } = await supabase.auth.signInAnonymously()
        if (error) {
            document.body.innerHTML = `
        <div class="page">
          <h1>Auth Error</h1>
          <pre>${error.message}</pre>
        </div>
      `
            return
        }
        currentUser = data.user
    }

    await fetchTasks()
}

async function fetchTasks() {
    const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('user_id', currentUser.id)
        .order('title', { ascending: true })

    if (error) {
        document.body.innerHTML = `
      <div class="page">
        <h1>Error loading tasks</h1>
        <pre>${error.message}</pre>
      </div>
    `
        return
    }

    tasks = data || []
    renderBoard()
}

function renderBoard() {
    const boardHtml = columns.map((column) => {
        const columnTasks = tasks.filter((task) => task.status === column.key)

        return `
      <section class="column drop-zone" data-status="${column.key}">
        <h2>${column.label} (${columnTasks.length})</h2>
        <div class="column-body">
          ${columnTasks.length
                ? columnTasks.map((task) => `
                <article class="card" draggable="true" data-id="${task.id}">
                  <div class="card-top">
                    <div>
                      <h3>${task.title}</h3>
                      <p>${task.description ?? ''}</p>
                    </div>
                    <button class="delete-btn" onclick="deleteTask('${task.id}')">Delete</button>
                  </div>
                  <span class="badge priority-${task.priority ?? 'normal'}">${task.priority ?? 'normal'}</span>
                </article>
              `).join('')
                : `<p class="empty">No tasks yet</p>`
            }
        </div>
      </section>
    `
    }).join('')

    document.body.innerHTML = `
    <div class="page">
      <header class="topbar">
        <div>
          <h1>Task Board</h1>
          <p class="subtitle">Guest session active</p>
        </div>
      </header>

      <form id="task-form" class="task-form">
        <input name="title" placeholder="Task title" required />
        <input name="description" placeholder="Description" />
        <select name="priority">
          <option value="low">Low</option>
          <option value="normal" selected>Normal</option>
          <option value="high">High</option>
        </select>
        <button type="submit">Add Task</button>
      </form>

      <main class="board">
        ${boardHtml}
      </main>
    </div>
  `

    attachDragEvents()
    attachFormEvents()
}

function attachDragEvents() {
    const cards = document.querySelectorAll('.card')
    const zones = document.querySelectorAll('.drop-zone')

    cards.forEach((card) => {
        card.addEventListener('dragstart', () => {
            draggedTaskId = card.dataset.id
            card.classList.add('dragging')
        })

        card.addEventListener('dragend', () => {
            card.classList.remove('dragging')
        })
    })

    zones.forEach((zone) => {
        zone.addEventListener('dragover', (e) => {
            e.preventDefault()
            zone.classList.add('drag-over')
        })

        zone.addEventListener('dragleave', () => {
            zone.classList.remove('drag-over')
        })

        zone.addEventListener('drop', async () => {
            zone.classList.remove('drag-over')
            if (!draggedTaskId) return

            const newStatus = zone.dataset.status
            await moveTask(draggedTaskId, newStatus)
            draggedTaskId = null
        })
    })
}

function attachFormEvents() {
    const form = document.getElementById('task-form')

    form.addEventListener('submit', async (e) => {
        e.preventDefault()

        const formData = new FormData(form)

        const newTask = {
            title: formData.get('title'),
            description: formData.get('description'),
            priority: formData.get('priority'),
            status: 'todo',
            user_id: currentUser.id,
        }

        const { error } = await supabase.from('tasks').insert([newTask])

        if (error) {
            alert(`Failed to add task: ${error.message}`)
            return
        }

        form.reset()
        fetchTasks()
    })
}

async function moveTask(taskId, newStatus) {
    const task = tasks.find((t) => String(t.id) === String(taskId))
    if (!task || task.status === newStatus) return

    const oldStatus = task.status
    task.status = newStatus
    renderBoard()

    const { error } = await supabase
        .from('tasks')
        .update({ status: newStatus })
        .eq('id', taskId)
        .eq('user_id', currentUser.id)

    if (error) {
        task.status = oldStatus
        renderBoard()
        alert(`Failed to move task: ${error.message}`)
    }
}

window.deleteTask = async (id) => {
    const { error } = await supabase
        .from('tasks')
        .delete()
        .eq('id', id)
        .eq('user_id', currentUser.id)

    if (error) {
        alert(`Failed to delete task: ${error.message}`)
        return
    }

    fetchTasks()
}