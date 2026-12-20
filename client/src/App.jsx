import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowUpRight,
  Bug,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  Clock3,
  LayoutDashboard,
  ListFilter,
  LoaderCircle,
  Menu,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { createIssue, deleteIssue, getIssues, updateIssue } from './services/issues'
import './App.css'

const STATUSES = ['Open', 'In Progress', 'Resolved']
const PRIORITIES = ['Low', 'Medium', 'High']
const emptyDraft = { title: '', description: '', priority: 'Medium', status: 'Open' }

function formatDate(value) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(
    new Date(value),
  )
}

function getErrorMessage(error) {
  return error.response?.data?.message || 'Something went wrong. Please try again.'
}

function IssueTable({ issues, onOpen, onStatusChange }) {
  if (!issues.length) {
    return (
      <div className="empty-state">
        <span className="empty-icon"><Bug size={22} /></span>
        <h3>No issues to show</h3>
        <p>Try adjusting your filters, or create an issue to get started.</p>
      </div>
    )
  }

  return (
    <div className="table-scroll">
      <table className="issue-table">
        <thead>
          <tr>
            <th>Issue</th>
            <th>Status</th>
            <th>Priority</th>
            <th>Last updated</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {issues.map((issue) => (
            <tr key={issue._id}>
              <td>
                <button className="issue-title" onClick={() => onOpen(issue)} type="button">
                  <span>{issue.title}</span>
                  <small>#{issue._id.slice(-6).toUpperCase()}</small>
                </button>
              </td>
              <td>
                <label className={`status-select status-${issue.status.toLowerCase().replaceAll(' ', '-')}`}>
                  <span className="status-dot" />
                  <select
                    aria-label={`Change status for ${issue.title}`}
                    value={issue.status}
                    onChange={(event) => onStatusChange(issue, event.target.value)}
                  >
                    {STATUSES.map((status) => <option key={status}>{status}</option>)}
                  </select>
                  <ChevronDown aria-hidden="true" size={13} />
                </label>
              </td>
              <td><span className={`priority priority-${issue.priority.toLowerCase()}`}>{issue.priority}</span></td>
              <td className="date-cell">{formatDate(issue.updatedAt)}</td>
              <td>
                <button className="icon-button row-open" onClick={() => onOpen(issue)} type="button" aria-label={`View ${issue.title}`}>
                  <ArrowUpRight size={17} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function IssueModal({ mode, issue, draft, setDraft, onClose, onSubmit, onEdit, onDelete, saving }) {
  const isForm = mode === 'create' || mode === 'edit'
  const title = mode === 'create' ? 'Create an issue' : mode === 'edit' ? 'Edit issue' : issue?.title

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section aria-labelledby="modal-title" aria-modal="true" className="modal" role="dialog">
        <div className="modal-header">
          <div>
            <span className="eyebrow">{isForm ? 'ISSUE DETAILS' : `ISSUE #${issue._id.slice(-6).toUpperCase()}`}</span>
            <h2 id="modal-title">{title}</h2>
          </div>
          <button className="icon-button" onClick={onClose} type="button" aria-label="Close dialog"><X size={19} /></button>
        </div>

        {isForm ? (
          <form className="issue-form" onSubmit={onSubmit}>
            <label>
              Title <span className="required">*</span>
              <input
                autoFocus
                maxLength={120}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                placeholder="A short, clear summary"
                required
                value={draft.title}
              />
            </label>
            <label>
              Description <span className="required">*</span>
              <textarea
                maxLength={5000}
                onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                placeholder="What happened? Include steps to reproduce or useful context."
                required
                rows={5}
                value={draft.description}
              />
            </label>
            <div className="form-grid">
              <label>
                Priority
                <select onChange={(event) => setDraft({ ...draft, priority: event.target.value })} value={draft.priority}>
                  {PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}
                </select>
              </label>
              <label>
                Status
                <select onChange={(event) => setDraft({ ...draft, status: event.target.value })} value={draft.status}>
                  {STATUSES.map((status) => <option key={status}>{status}</option>)}
                </select>
              </label>
            </div>
            <div className="modal-actions">
              <button className="button button-quiet" onClick={onClose} type="button">Cancel</button>
              <button className="button button-primary" disabled={saving} type="submit">
                {saving && <LoaderCircle className="spin" size={16} />}
                {mode === 'create' ? 'Create issue' : 'Save changes'}
              </button>
            </div>
          </form>
        ) : (
          <div className="issue-detail">
            <div className="detail-badges">
              <span className={`status-badge status-${issue.status.toLowerCase().replaceAll(' ', '-')}`}><span className="status-dot" />{issue.status}</span>
              <span className={`priority priority-${issue.priority.toLowerCase()}`}>{issue.priority} priority</span>
            </div>
            <p className="detail-description">{issue.description}</p>
            <div className="detail-dates">
              <span>Created <strong>{formatDate(issue.createdAt)}</strong></span>
              <span>Updated <strong>{formatDate(issue.updatedAt)}</strong></span>
            </div>
            <div className="modal-actions">
              <button className="button button-danger-quiet" onClick={() => onDelete(issue)} type="button"><Trash2 size={16} /> Delete</button>
              <div className="action-spacer" />
              <button className="button button-quiet" onClick={onClose} type="button">Close</button>
              <button className="button button-primary" onClick={() => onEdit(issue)} type="button"><Pencil size={15} /> Edit issue</button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

function App() {
  const [issues, setIssues] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [saving, setSaving] = useState(false)
  const [page, setPage] = useState('dashboard')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [modalMode, setModalMode] = useState(null)
  const [selectedIssue, setSelectedIssue] = useState(null)
  const [draft, setDraft] = useState(emptyDraft)
  const [notice, setNotice] = useState(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const loadIssues = useCallback(async () => {
    try {
      setIssues(await getIssues())
      setLoadError(false)
    } catch (error) {
      setLoadError(true)
      setNotice({ type: 'error', text: getErrorMessage(error) })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    getIssues()
      .then((items) => {
        if (!active) return
        setIssues(items)
        setLoadError(false)
      })
      .catch((error) => {
        if (!active) return
        setLoadError(true)
        setNotice({ type: 'error', text: getErrorMessage(error) })
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  async function retryLoadingIssues() {
    setLoading(true)
    await loadIssues()
  }

  const filteredIssues = useMemo(() => {
    const term = search.trim().toLowerCase()
    return issues.filter((issue) =>
      (!term || issue.title.toLowerCase().includes(term)) &&
      (!statusFilter || issue.status === statusFilter) &&
      (!priorityFilter || issue.priority === priorityFilter),
    )
  }, [issues, priorityFilter, search, statusFilter])

  const counts = useMemo(() => ({
    total: issues.length,
    open: issues.filter((issue) => issue.status === 'Open').length,
    inProgress: issues.filter((issue) => issue.status === 'In Progress').length,
    resolved: issues.filter((issue) => issue.status === 'Resolved').length,
  }), [issues])

  function showNotice(type, text) {
    setNotice({ type, text })
    window.setTimeout(() => setNotice(null), 4000)
  }

  function openCreate() {
    setDraft(emptyDraft)
    setSelectedIssue(null)
    setModalMode('create')
  }

  function openEdit(issue) {
    setDraft({ title: issue.title, description: issue.description, priority: issue.priority, status: issue.status })
    setSelectedIssue(issue)
    setModalMode('edit')
  }

  async function submitIssue(event) {
    event.preventDefault()
    const payload = {
      ...draft,
      title: draft.title.trim(),
      description: draft.description.trim(),
    }
    if (!payload.title || !payload.description) {
      showNotice('error', 'Title and description cannot be empty.')
      return
    }

    setSaving(true)
    try {
      const savedIssue = modalMode === 'create'
        ? await createIssue(payload)
        : await updateIssue(selectedIssue._id, payload)
      setIssues((current) => modalMode === 'create'
        ? [savedIssue, ...current]
        : current.map((issue) => issue._id === savedIssue._id ? savedIssue : issue))
      setModalMode(null)
      setSelectedIssue(null)
      setPage('issues')
      showNotice('success', modalMode === 'create' ? 'Issue created successfully.' : 'Issue updated successfully.')
    } catch (error) {
      showNotice('error', getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  async function changeStatus(issue, status) {
    try {
      const updated = await updateIssue(issue._id, { status })
      setIssues((current) => current.map((item) => item._id === updated._id ? updated : item))
      showNotice('success', 'Issue status updated.')
    } catch (error) {
      showNotice('error', getErrorMessage(error))
    }
  }

  async function removeIssue(issue) {
    if (!window.confirm(`Delete "${issue.title}"? This action cannot be undone.`)) return
    try {
      await deleteIssue(issue._id)
      setIssues((current) => current.filter((item) => item._id !== issue._id))
      setModalMode(null)
      setSelectedIssue(null)
      showNotice('success', 'Issue deleted.')
    } catch (error) {
      showNotice('error', getErrorMessage(error))
    }
  }

  function openDetails(issue) {
    setSelectedIssue(issue)
    setModalMode('details')
  }

  const shownIssues = page === 'dashboard' ? issues.slice(0, 5) : filteredIssues

  return (
    <div className="app-shell">
      <aside className={sidebarOpen ? 'sidebar sidebar-open' : 'sidebar'}>
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setPage('dashboard') }}>
          <span className="brand-mark"><Bug size={20} strokeWidth={2.2} /></span>
          <span>dev<span className="brand-accent">track</span><small>ISSUE MANAGEMENT</small></span>
        </a>
        <div className="nav-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          <button className={page === 'dashboard' ? 'nav-item active' : 'nav-item'} onClick={() => { setPage('dashboard'); setSidebarOpen(false) }} type="button">
            <LayoutDashboard size={18} /> Overview
          </button>
          <button className={page === 'issues' ? 'nav-item active' : 'nav-item'} onClick={() => { setPage('issues'); setSidebarOpen(false) }} type="button">
            <ListFilter size={18} /> All issues <span className="nav-count">{counts.total}</span>
          </button>
        </nav>
        <div className="sidebar-bottom">
          <div className="workspace-card">
            <span className="workspace-avatar">D</span>
            <span><strong>DevTrack team</strong><small>Personal workspace</small></span>
            <ChevronDown size={15} />
          </div>
          <p>Simple, focused issue tracking for your team.</p>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu icon-button" onClick={() => setSidebarOpen((open) => !open)} type="button" aria-label="Toggle navigation" aria-expanded={sidebarOpen}><Menu size={20} /></button>
          <div className="breadcrumb"><span>Workspace</span><span className="breadcrumb-sep">/</span><strong>{page === 'dashboard' ? 'Overview' : 'All issues'}</strong></div>
          <div className="topbar-right">
            <span className="today-date">{new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date())}</span>
            <span className="user-avatar" aria-label="User profile">P</span>
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div>
              <span className="eyebrow">{page === 'dashboard' ? 'YOUR WORKSPACE' : 'ISSUE TRACKER'}</span>
              <h1>{page === 'dashboard' ? 'Good work starts here.' : 'All issues'}</h1>
              <p>{page === 'dashboard' ? 'A clear view of what needs attention.' : 'Track, prioritize, and keep every issue moving.'}</p>
            </div>
            <button className="button button-primary create-button" onClick={openCreate} type="button"><Plus size={17} /> New issue</button>
          </div>

          {notice && (
            <div className={`notice notice-${notice.type}`} role="status">
              {notice.type === 'success' ? <CheckCircle2 size={17} /> : <CircleDot size={17} />}
              <span>{notice.text}</span>
              <button className="notice-close" onClick={() => setNotice(null)} type="button" aria-label="Dismiss message"><X size={15} /></button>
            </div>
          )}

          {page === 'dashboard' && (
            <>
              <section className="metrics" aria-label="Issue summary">
                <article className="metric-card">
                  <div className="metric-top"><span>Total issues</span><span className="metric-icon purple"><ListFilter size={17} /></span></div>
                  <strong>{loading ? '…' : loadError ? '—' : counts.total}</strong><small>Across your workspace</small>
                </article>
                <article className="metric-card">
                  <div className="metric-top"><span>Open</span><span className="metric-icon blue"><CircleDot size={17} /></span></div>
                  <strong>{loading ? '…' : loadError ? '—' : counts.open}</strong><small>Ready to be picked up</small>
                </article>
                <article className="metric-card">
                  <div className="metric-top"><span>In progress</span><span className="metric-icon amber"><Clock3 size={17} /></span></div>
                  <strong>{loading ? '…' : loadError ? '—' : counts.inProgress}</strong><small>Currently being worked on</small>
                </article>
                <article className="metric-card">
                  <div className="metric-top"><span>Resolved</span><span className="metric-icon green"><CheckCircle2 size={17} /></span></div>
                  <strong>{loading ? '…' : loadError ? '—' : counts.resolved}</strong><small>Completed and closed</small>
                </article>
              </section>

              <section className="panel recent-panel">
                <div className="panel-heading">
                  <div><h2>Recent issues</h2><p>Your latest updates, all in one place.</p></div>
                  <button className="text-button" onClick={() => setPage('issues')} type="button">View all <ArrowUpRight size={15} /></button>
                </div>
                {loading ? <div className="loading-state"><LoaderCircle className="spin" size={21} /> Loading issues…</div> : loadError ? (
                  <div className="connection-error"><p>Issues couldn’t be loaded from the server.</p><button className="button button-quiet" onClick={retryLoadingIssues} type="button">Try again</button></div>
                ) : (
                  <IssueTable issues={shownIssues} onOpen={openDetails} onStatusChange={changeStatus} />
                )}
              </section>

              <div className="dashboard-footnote">
                <span className={loadError ? 'online-dot offline' : 'online-dot'} />
                {loading ? 'Connecting to the issue API…' : loadError ? 'Unable to load issue data' : 'Issue data is synced with the database'}
              </div>
            </>
          )}

          {page === 'issues' && (
            <section className="panel issues-panel">
              <div className="filter-toolbar">
                <label className="search-field">
                  <Search size={17} />
                  <input aria-label="Search issues by title" onChange={(event) => setSearch(event.target.value)} placeholder="Search issues…" value={search} />
                </label>
                <label className="filter-field">
                  <span>Status</span>
                  <select aria-label="Filter by status" onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
                    <option value="">All statuses</option>
                    {STATUSES.map((status) => <option key={status}>{status}</option>)}
                  </select>
                </label>
                <label className="filter-field">
                  <span>Priority</span>
                  <select aria-label="Filter by priority" onChange={(event) => setPriorityFilter(event.target.value)} value={priorityFilter}>
                    <option value="">All priorities</option>
                    {PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}
                  </select>
                </label>
                {(search || statusFilter || priorityFilter) && (
                  <button className="clear-filters" onClick={() => { setSearch(''); setStatusFilter(''); setPriorityFilter('') }} type="button">
                    <X size={14} /> Clear
                  </button>
                )}
              </div>
              <div className="table-summary">
                <span>{loading ? 'Loading issues…' : `${filteredIssues.length} ${filteredIssues.length === 1 ? 'issue' : 'issues'}`}</span>
                {loading && <LoaderCircle className="spin" size={16} />}
              </div>
              {!loading && (loadError
                ? <div className="connection-error"><p>Issues couldn’t be loaded from the server.</p><button className="button button-quiet" onClick={retryLoadingIssues} type="button">Try again</button></div>
                : <IssueTable issues={filteredIssues} onOpen={openDetails} onStatusChange={changeStatus} />)}
            </section>
          )}

          {loading && page === 'dashboard' && <span className="sr-only">Loading issue summary</span>}
        </div>
      </main>

      {modalMode && (
        <IssueModal
          draft={draft}
          issue={selectedIssue}
          mode={modalMode}
          onClose={() => setModalMode(null)}
          onDelete={removeIssue}
          onEdit={openEdit}
          onSubmit={submitIssue}
          saving={saving}
          setDraft={setDraft}
        />
      )}
    </div>
  )
}

export default App
