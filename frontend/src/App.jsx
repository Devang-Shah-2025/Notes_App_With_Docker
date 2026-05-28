import { useEffect, useState } from 'react';

const emptyForm = {
  title: '',
  description: '',
  status: 'idea',
  priority: 'medium',
  tags: '',
  dueDate: '',
  favorite: false
};

const statusOrder = ['idea', 'active', 'done'];
const statusLabels = {
  idea: 'Idea',
  active: 'Active',
  done: 'Done'
};
const priorityLabels = {
  low: 'Low',
  medium: 'Medium',
  high: 'High'
};

function formatDate(value) {
  if (!value) {
    return 'No due date';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'No due date';
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }).format(date);
}

function formatRelative(value) {
  if (!value) {
    return 'No deadline';
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'No deadline';
  }

  const diff = date.getTime() - Date.now();
  const days = Math.round(diff / (1000 * 60 * 60 * 24));

  if (days === 0) {
    return 'Due today';
  }

  if (days > 0) {
    return `Due in ${days} day${days === 1 ? '' : 's'}`;
  }

  const overdue = Math.abs(days);
  return `${overdue} day${overdue === 1 ? '' : 's'} overdue`;
}

function taskCounts(tasks) {
  return tasks.reduce(
    (accumulator, task) => {
      accumulator.total += 1;
      accumulator[task.status] += 1;
      if (task.priority === 'high') {
        accumulator.high += 1;
      }
      if (task.favorite) {
        accumulator.favorites += 1;
      }
      return accumulator;
    },
    { total: 0, idea: 0, active: 0, done: 0, high: 0, favorites: 0 }
  );
}

function getPriorityRank(priority) {
  if (priority === 'high') return 0;
  if (priority === 'medium') return 1;
  return 2;
}

function App() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [health, setHealth] = useState('checking');
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [sortMode, setSortMode] = useState('featured');

  useEffect(() => {
    const controller = new AbortController();

    async function bootstrap() {
      try {
        const [healthResponse, tasksResponse] = await Promise.all([
          fetch('/api/health', { signal: controller.signal }),
          fetch('/api/tasks', { signal: controller.signal })
        ]);

        if (healthResponse.ok) {
          setHealth('connected');
        } else {
          setHealth('degraded');
        }

        if (!tasksResponse.ok) {
          throw new Error('Failed to load tasks.');
        }

        const data = await tasksResponse.json();
        setTasks(data);
      } catch (loadError) {
        if (loadError.name !== 'AbortError') {
          setError(loadError.message || 'Unable to load the workspace.');
          setHealth('offline');
        }
      } finally {
        setLoading(false);
      }
    }

    bootstrap();

    return () => controller.abort();
  }, []);

  const stats = taskCounts(tasks);

  const filteredTasks = tasks
    .filter((task) => {
      const query = search.trim().toLowerCase();
      const matchesSearch =
        !query ||
        task.title.toLowerCase().includes(query) ||
        task.description.toLowerCase().includes(query) ||
        task.tags.some((tag) => tag.toLowerCase().includes(query));
      const matchesStatus = statusFilter === 'all' || task.status === statusFilter;
      const matchesPriority = priorityFilter === 'all' || task.priority === priorityFilter;

      return matchesSearch && matchesStatus && matchesPriority;
    })
    .sort((left, right) => {
      if (sortMode === 'recent') {
        return new Date(right.createdAt) - new Date(left.createdAt);
      }

      if (sortMode === 'deadline') {
        const leftTime = left.dueDate ? new Date(left.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        const rightTime = right.dueDate ? new Date(right.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
        return leftTime - rightTime;
      }

      if (sortMode === 'priority') {
        return getPriorityRank(left.priority) - getPriorityRank(right.priority);
      }

      if (left.favorite !== right.favorite) {
        return right.favorite - left.favorite;
      }

      if (left.status !== right.status) {
        return statusOrder.indexOf(left.status) - statusOrder.indexOf(right.status);
      }

      const leftTime = left.dueDate ? new Date(left.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      const rightTime = right.dueDate ? new Date(right.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      return leftTime - rightTime;
    });

  async function refreshTasks() {
    const response = await fetch('/api/tasks');
    if (!response.ok) {
      throw new Error('Failed to refresh tasks.');
    }
    const data = await response.json();
    setTasks(data);
  }

  function startNewTask() {
    setEditingId(null);
    setForm(emptyForm);
    setError('');
  }

  function beginEdit(task) {
    setEditingId(task._id);
    setForm({
      title: task.title,
      description: task.description || '',
      status: task.status,
      priority: task.priority,
      tags: task.tags.join(', '),
      dueDate: task.dueDate ? new Date(task.dueDate).toISOString().slice(0, 10) : '',
      favorite: Boolean(task.favorite)
    });
    setError('');
  }

  function handleFieldChange(event) {
    const { name, type, value, checked } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value
    }));
  }

  async function submitTask(event) {
    event.preventDefault();
    if (!form.title.trim()) {
      setError('Give the task a title before saving.');
      return;
    }

    setSaving(true);
    setError('');

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      status: form.status,
      priority: form.priority,
      tags: form.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
      dueDate: form.dueDate || null,
      favorite: form.favorite
    };

    try {
      const response = await fetch(editingId ? `/api/tasks/${editingId}` : '/api/tasks', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.message || 'Unable to save the task.');
      }

      const saved = await response.json();
      if (editingId) {
        setTasks((current) => current.map((task) => (task._id === saved._id ? saved : task)));
      } else {
        setTasks((current) => [saved, ...current]);
      }

      startNewTask();
    } catch (saveError) {
      setError(saveError.message || 'Unable to save the task.');
    } finally {
      setSaving(false);
    }
  }

  async function removeTask(id) {
    if (!window.confirm('Delete this task?')) {
      return;
    }

    try {
      const response = await fetch(`/api/tasks/${id}`, { method: 'DELETE' });
      if (!response.ok && response.status !== 204) {
        throw new Error('Failed to delete the task.');
      }
      setTasks((current) => current.filter((task) => task._id !== id));
      if (editingId === id) {
        startNewTask();
      }
    } catch (deleteError) {
      setError(deleteError.message || 'Failed to delete the task.');
    }
  }

  async function patchTask(id, updates) {
    const response = await fetch(`/api/tasks/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.message || 'Failed to update the task.');
    }

    return response.json();
  }

  async function toggleFavorite(task) {
    try {
      const updated = await patchTask(task._id, { favorite: !task.favorite });
      setTasks((current) => current.map((entry) => (entry._id === updated._id ? updated : entry)));
    } catch (toggleError) {
      setError(toggleError.message || 'Could not update favorite state.');
    }
  }

  async function advanceStatus(task) {
    const nextStatus = statusOrder[(statusOrder.indexOf(task.status) + 1) % statusOrder.length];

    try {
      const updated = await patchTask(task._id, { status: nextStatus });
      setTasks((current) => current.map((entry) => (entry._id === updated._id ? updated : entry)));
    } catch (statusError) {
      setError(statusError.message || 'Could not update task status.');
    }
  }

  return (
    <div className="app-shell">
      <div className="orb orb-one" />
      <div className="orb orb-two" />
      <div className="grain" />

      <main className="app-frame">
        <section className="hero panel">
          <div className="hero-copy">
            <div className="eyebrow">MongoDB + Docker Workspace</div>
            <h1>Atlas Board</h1>
            <p>
              A crisp task workspace for planning work, tracking progress, and keeping MongoDB data
              in sync through a polished API-driven interface.
            </p>
          </div>

          <div className="status-pill-row">
            <span className={`status-pill ${health}`}>{health}</span>
            <span className="subtle-note">Backend connected through /api</span>
          </div>
        </section>

        <section className="stats-grid">
          <article className="stat-card panel">
            <span>Total</span>
            <strong>{stats.total}</strong>
            <small>all tracked tasks</small>
          </article>
          <article className="stat-card panel">
            <span>Active</span>
            <strong>{stats.active}</strong>
            <small>currently in motion</small>
          </article>
          <article className="stat-card panel">
            <span>Done</span>
            <strong>{stats.done}</strong>
            <small>completed items</small>
          </article>
          <article className="stat-card panel">
            <span>Urgent</span>
            <strong>{stats.high}</strong>
            <small>high priority items</small>
          </article>
        </section>

        <section className="content-grid">
          <aside className="composer panel">
            <div className="panel-header">
              <div>
                <div className="panel-kicker">Create or edit</div>
                <h2>{editingId ? 'Update task' : 'New task'}</h2>
              </div>
              <button type="button" className="ghost-button" onClick={startNewTask}>
                Clear
              </button>
            </div>

            <form className="task-form" onSubmit={submitTask}>
              <label>
                Title
                <input name="title" value={form.title} onChange={handleFieldChange} placeholder="Plan the release" />
              </label>

              <label>
                Description
                <textarea
                  name="description"
                  value={form.description}
                  onChange={handleFieldChange}
                  placeholder="Add the context, blockers, or the next action."
                  rows="5"
                />
              </label>

              <div className="field-grid">
                <label>
                  Status
                  <select name="status" value={form.status} onChange={handleFieldChange}>
                    <option value="idea">Idea</option>
                    <option value="active">Active</option>
                    <option value="done">Done</option>
                  </select>
                </label>

                <label>
                  Priority
                  <select name="priority" value={form.priority} onChange={handleFieldChange}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </label>
              </div>

              <label>
                Tags
                <input
                  name="tags"
                  value={form.tags}
                  onChange={handleFieldChange}
                  placeholder="frontend, docker, launch"
                />
              </label>

              <div className="field-grid">
                <label>
                  Due date
                  <input type="date" name="dueDate" value={form.dueDate} onChange={handleFieldChange} />
                </label>

                <label className="checkbox-row">
                  <input type="checkbox" name="favorite" checked={form.favorite} onChange={handleFieldChange} />
                  Mark as favorite
                </label>
              </div>

              {error ? <div className="error-banner">{error}</div> : null}

              <button className="primary-button" type="submit" disabled={saving}>
                {saving ? 'Saving...' : editingId ? 'Update task' : 'Create task'}
              </button>
            </form>
          </aside>

          <section className="board panel">
            <div className="panel-header board-header">
              <div>
                <div className="panel-kicker">Workspace board</div>
                <h2>Tasks</h2>
              </div>
              <div className="toolbar-meta">
                <span>{filteredTasks.length} visible</span>
                <span>{stats.favorites} favorites</span>
              </div>
            </div>

            <div className="filters">
              <input
                className="search-input"
                type="search"
                placeholder="Search tasks, notes, or tags"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />

              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                <option value="all">All statuses</option>
                <option value="idea">Idea</option>
                <option value="active">Active</option>
                <option value="done">Done</option>
              </select>

              <select value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)}>
                <option value="all">All priorities</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>

              <select value={sortMode} onChange={(event) => setSortMode(event.target.value)}>
                <option value="featured">Featured</option>
                <option value="recent">Most recent</option>
                <option value="deadline">Deadline</option>
                <option value="priority">Priority</option>
              </select>
            </div>

            {loading ? <div className="empty-state">Loading the board...</div> : null}

            {!loading && filteredTasks.length === 0 ? (
              <div className="empty-state">
                <h3>No tasks match your filters.</h3>
                <p>Create a new task or clear the filters to see the seeded workspace.</p>
              </div>
            ) : null}

            <div className="task-grid">
              {filteredTasks.map((task) => (
                <article className={`task-card panel tone-${task.priority}`} key={task._id}>
                  <div className="task-topline">
                    <span className={`badge status-${task.status}`}>{statusLabels[task.status]}</span>
                    <button
                      type="button"
                      className={`favorite-button ${task.favorite ? 'active' : ''}`}
                      onClick={() => toggleFavorite(task)}
                      aria-label="Toggle favorite"
                    >
                      {task.favorite ? 'Favorite' : 'Save'}
                    </button>
                  </div>

                  <h3>{task.title}</h3>
                  <p>{task.description || 'No description added yet.'}</p>

                  <div className="meta-row">
                    <span className={`priority-badge priority-${task.priority}`}>{priorityLabels[task.priority]} priority</span>
                    <span>{formatRelative(task.dueDate)}</span>
                  </div>

                  <div className="tag-row">
                    {task.tags.map((tag) => (
                      <span className="tag" key={tag}>
                        {tag}
                      </span>
                    ))}
                  </div>

                  <div className="task-footer">
                    <span className="date-label">Due {formatDate(task.dueDate)}</span>
                    <div className="action-row">
                      <button type="button" className="ghost-button" onClick={() => beginEdit(task)}>
                        Edit
                      </button>
                      <button type="button" className="ghost-button" onClick={() => advanceStatus(task)}>
                        Advance
                      </button>
                      <button type="button" className="danger-button" onClick={() => removeTask(task._id)}>
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </section>
      </main>
    </div>
  );
}

export default App;
