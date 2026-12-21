import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Bell,
  Bug,
  CheckCircle2,
  CircleDot,
  Command,
  Download,
  FolderPlus,
  Kanban,
  LayoutDashboard,
  ListFilter,
  LoaderCircle,
  LogIn,
  LogOut,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  User,
  UserPlus,
  X,
  Zap,
} from 'lucide-react'
import {
  addComment,
  bulkUpdateIssues,
  createIssue,
  createProject,
  createSprint,
  deleteComment,
  deleteIssue,
  deleteSprint,
  fetchMe,
  fetchTeamMembers,
  getIssues,
  getNotifications,
  getProjects,
  getSprints,
  getStoredToken,
  markAllNotificationsRead,
  markNotificationRead,
  setStoredToken,
  updateIssue,
  updateSprint,
} from './services/issues'
import { DashboardOverview } from './components/DashboardOverview'
import { IssueTable } from './components/IssueTable'
import { KanbanBoard } from './components/KanbanBoard'
import { IssueModal } from './components/IssueModal'
import { IssueDetailDrawer } from './components/IssueDetailDrawer'
import { AuthModal } from './components/AuthModal'
import { ProjectModal } from './components/ProjectModal'
import { NotificationsPopover } from './components/NotificationsPopover'
import { CommandPalette } from './components/CommandPalette'
import { TeamManagement } from './components/TeamManagement'
import { SprintsView } from './components/SprintsView'
import {
  DEFAULT_TEAM,
  exportIssuesToCsv,
  getErrorMessage,
  getInitials,
  getIssueKey,
  PRIORITIES,
  PRIORITY_RANK,
  SORT_OPTIONS,
  STATUSES,
  toDateInput,
  TYPES,
} from './utils/issues'
import './App.css'

const TEAM_STORAGE_KEY = 'devtrack_team_members'
const USER_STORAGE_KEY = 'devtrack_current_user'

function loadStoredTeam() {
  try {
    const raw = window.localStorage.getItem(TEAM_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    if (Array.isArray(parsed) && parsed.length) return parsed
  } catch {
    // ignore storage errors
  }
  return DEFAULT_TEAM
}

function loadStoredUser(team) {
  try {
    const stored = window.localStorage.getItem(USER_STORAGE_KEY)
    if (stored && team.includes(stored)) return stored
  } catch {
    // ignore storage errors
  }
  return team[0] || 'Pranay'
}

const emptyDraft = {
  project: '',
  sprint: '',
  estimate: '',
  title: '',
  description: '',
  type: 'Bug',
  priority: 'Medium',
  status: 'Open',
  assignee: '',
  environment: '',
  stepsToReproduce: '',
  labels: [],
  dueDate: '',
}

function App() {
  const initialInviteToken = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get('invite') || ''
    } catch {
      return ''
    }
  }, [])
  const [authUser, setAuthUser] = useState(null)
  const [showAuthModal, setShowAuthModal] = useState(Boolean(initialInviteToken))
  const [projects, setProjects] = useState([])
  const [sprints, setSprints] = useState([])
  const [activeProjectId, setActiveProjectId] = useState('')
  const [showProjectModal, setShowProjectModal] = useState(false)
  const [creatingProject, setCreatingProject] = useState(false)

  const [issues, setIssues] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [saving, setSaving] = useState(false)

  const [page, setPage] = useState('dashboard') // dashboard | mine | issues | board
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [assigneeFilter, setAssigneeFilter] = useState('')
  const [sortBy, setSortBy] = useState('updated')

  const [selectedIds, setSelectedIds] = useState([])
  const [modalMode, setModalMode] = useState(null) // 'create' | 'edit' | null
  const [selectedIssueId, setSelectedIssueId] = useState(null)
  const [draft, setDraft] = useState(emptyDraft)
  const [notice, setNotice] = useState(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [showNotifs, setShowNotifs] = useState(false)
  const [showPalette, setShowPalette] = useState(false)

  const [team, setTeam] = useState(loadStoredTeam)
  const [guestUser, setGuestUser] = useState(() => loadStoredUser(loadStoredTeam()))
  const [addingMember, setAddingMember] = useState(false)
  const [newMemberName, setNewMemberName] = useState('')

  const currentUser = authUser?.name || guestUser
  const isReadOnly = authUser?.role === 'Viewer'
  const isAdmin = authUser?.role === 'Admin'
  const activePage = page === 'team' && !isAdmin ? 'dashboard' : page

  useEffect(() => {
    try {
      window.localStorage.setItem(TEAM_STORAGE_KEY, JSON.stringify(team))
    } catch {
      // ignore storage errors
    }
  }, [team])

  useEffect(() => {
    try {
      window.localStorage.setItem(USER_STORAGE_KEY, guestUser)
    } catch {
      // ignore storage errors
    }
  }, [guestUser])

  // Keyboard shortcuts: Cmd/Ctrl + K for Command Palette, C for new issue
  useEffect(() => {
    function handleKeyDown(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setShowPalette((open) => !open)
        return
      }
      const tag = event.target?.tagName?.toLowerCase()
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select'
      if (!isTyping && !modalMode && !showAuthModal && !showProjectModal && !showPalette && event.key === 'c') {
        event.preventDefault()
        if (!isReadOnly) {
          setDraft({ ...emptyDraft, project: activeProjectId || projects[0]?._id || '', status: 'Open' })
          setModalMode('create')
        }
      }
      if (event.key === 'Escape') {
        setShowNotifs(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeProjectId, projects, modalMode, showAuthModal, showProjectModal, showPalette, isReadOnly])

  const loadWorkspaceData = useCallback(async () => {
    try {
      const [issueItems, projectItems, teamItems, sprintItems] = await Promise.all([
        getIssues(),
        getProjects().catch(() => []),
        fetchTeamMembers().catch(() => []),
        getSprints().catch(() => []),
      ])
      setIssues(issueItems)
      setProjects(projectItems)
      setSprints(sprintItems)
      if (teamItems.length > 0) {
        setTeam((prev) => Array.from(new Set([...prev, ...teamItems.map((u) => u.name)])))
      }
      setLoadError(false)
    } catch (error) {
      setLoadError(true)
      setNotice({ type: 'error', text: getErrorMessage(error) })
    } finally {
      setLoading(false)
    }
  }, [])

  // Check existing JWT session and load workspace data on boot
  useEffect(() => {
    let active = true
    if (getStoredToken()) {
      fetchMe()
        .then((user) => {
          if (active) setAuthUser(user)
        })
        .catch(() => setStoredToken(null))
    }

    Promise.all([
      getIssues(),
      getProjects().catch(() => []),
      fetchTeamMembers().catch(() => []),
      getSprints().catch(() => []),
    ])
      .then(([issueItems, projectItems, teamItems, sprintItems]) => {
        if (!active) return
        setIssues(issueItems)
        setProjects(projectItems)
        setSprints(sprintItems)
        if (teamItems.length > 0) {
          setTeam((prev) => Array.from(new Set([...prev, ...teamItems.map((u) => u.name)])))
        }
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

  const refreshNotifications = useCallback(async () => {
    try {
      const data = await getNotifications(currentUser)
      setNotifications(data.notifications || [])
      setUnreadCount(data.unreadCount || 0)
    } catch {
      // silent failure for background notifications
    }
  }, [currentUser])

  useEffect(() => {
    let active = true
    getNotifications(currentUser)
      .then((data) => {
        if (!active) return
        setNotifications(data.notifications || [])
        setUnreadCount(data.unreadCount || 0)
      })
      .catch(() => {
        // silent failure for background notifications
      })
    return () => { active = false }
  }, [currentUser, issues.length])

  async function retryLoadingIssues() {
    setLoading(true)
    await loadWorkspaceData()
  }

  function showNotice(type, text) {
    setNotice({ type, text })
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev))
    }, 4000)
  }

  const allAssignees = useMemo(() => {
    const set = new Set(team)
    for (const issue of issues) {
      if (issue.assignee) set.add(issue.assignee)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [team, issues])

  const projectScopedIssues = useMemo(
    () => (activeProjectId ? issues.filter((i) => String(i.project?._id || i.project || '') === activeProjectId) : issues),
    [issues, activeProjectId],
  )

  const myTasks = useMemo(
    () => projectScopedIssues.filter((i) => i.assignee === currentUser && i.status !== 'Resolved'),
    [projectScopedIssues, currentUser],
  )

  const filteredIssues = useMemo(() => {
    const base = page === 'mine' ? projectScopedIssues.filter((i) => i.assignee === currentUser) : projectScopedIssues
    const term = search.trim().toLowerCase()
    const matches = base.filter((issue) => {
      const keyText = getIssueKey(issue).toLowerCase()
      const matchesSearch =
        !term ||
        issue.title.toLowerCase().includes(term) ||
        issue.description.toLowerCase().includes(term) ||
        (issue.assignee || '').toLowerCase().includes(term) ||
        (issue.reporter || '').toLowerCase().includes(term) ||
        (issue.labels || []).some((l) => l.includes(term)) ||
        keyText.includes(term)

      const matchesStatus = !statusFilter || issue.status === statusFilter
      const matchesPriority = !priorityFilter || issue.priority === priorityFilter
      const matchesType = !typeFilter || (issue.type || 'Bug') === typeFilter
      const matchesAssignee =
        page === 'mine' ||
        !assigneeFilter ||
        (assigneeFilter === '__unassigned__' ? !issue.assignee : issue.assignee === assigneeFilter)

      return matchesSearch && matchesStatus && matchesPriority && matchesType && matchesAssignee
    })

    return [...matches].sort((a, b) => {
      if (sortBy === 'newest') return new Date(b.createdAt) - new Date(a.createdAt)
      if (sortBy === 'oldest') return new Date(a.createdAt) - new Date(b.createdAt)
      if (sortBy === 'priority') {
        return (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0) ||
          new Date(b.updatedAt) - new Date(a.updatedAt)
      }
      if (sortBy === 'dueDate') {
        if (!a.dueDate && !b.dueDate) return new Date(b.updatedAt) - new Date(a.updatedAt)
        if (!a.dueDate) return 1
        if (!b.dueDate) return -1
        return new Date(a.dueDate) - new Date(b.dueDate)
      }
      return new Date(b.updatedAt) - new Date(a.updatedAt)
    })
  }, [page, projectScopedIssues, currentUser, search, statusFilter, priorityFilter, typeFilter, assigneeFilter, sortBy])

  const counts = useMemo(() => ({
    total: projectScopedIssues.length,
    open: projectScopedIssues.filter((issue) => issue.status === 'Open').length,
    inProgress: projectScopedIssues.filter((issue) => issue.status === 'In Progress').length,
    resolved: projectScopedIssues.filter((issue) => issue.status === 'Resolved').length,
  }), [projectScopedIssues])

  const selectedIssue = useMemo(
    () => issues.find((item) => item._id === selectedIssueId) || null,
    [issues, selectedIssueId],
  )

  const activeProject = useMemo(
    () => projects.find((p) => p._id === activeProjectId) || null,
    [projects, activeProjectId],
  )

  const hasActiveFilters = Boolean(search || statusFilter || priorityFilter || typeFilter || assigneeFilter)

  function clearFilters() {
    setSearch('')
    setStatusFilter('')
    setPriorityFilter('')
    setTypeFilter('')
    setAssigneeFilter('')
  }

  function applyQuickFilter(preset) {
    clearFilters()
    if (preset.status) setStatusFilter(preset.status)
    if (preset.priority) setPriorityFilter(preset.priority)
    if (preset.type) setTypeFilter(preset.type)
    setPage('issues')
  }

  function openCreate(initialStatus = 'Open') {
    if (isReadOnly) {
      showNotice('error', 'Viewers have read-only access.')
      return
    }
    setDraft({
      ...emptyDraft,
      project: activeProjectId || projects[0]?._id || '',
      status: initialStatus,
    })
    setModalMode('create')
  }

  function openEdit(issue) {
    if (isReadOnly) {
      showNotice('error', 'Viewers have read-only access.')
      return
    }
    setDraft({
      project: issue.project?._id || issue.project || '',
      sprint: issue.sprint?._id || issue.sprint || '',
      estimate: issue.estimate ?? '',
      title: issue.title,
      description: issue.description,
      type: issue.type || 'Bug',
      priority: issue.priority,
      status: issue.status,
      assignee: issue.assignee || '',
      environment: issue.environment || '',
      stepsToReproduce: issue.stepsToReproduce || '',
      labels: issue.labels || [],
      dueDate: issue.dueDate ? toDateInput(issue.dueDate) : '',
    })
    setSelectedIssueId(issue._id)
    setModalMode('edit')
  }

  function openDetails(issue) {
    setSelectedIssueId(issue._id)
  }

  function openIssueById(issueId) {
    if (issues.some((i) => i._id === issueId)) {
      setSelectedIssueId(issueId)
    }
  }

  async function submitIssue(event) {
    event.preventDefault()
    const payload = {
      project: draft.project || null,
      sprint: draft.sprint || null,
      estimate: draft.estimate === '' || draft.estimate === null ? null : Number(draft.estimate),
      title: draft.title.trim(),
      description: draft.description.trim(),
      type: draft.type,
      priority: draft.priority,
      status: draft.status,
      assignee: draft.assignee || '',
      environment: draft.environment || '',
      stepsToReproduce: draft.type === 'Bug' ? (draft.stepsToReproduce || '').trim() : '',
      labels: draft.labels || [],
      dueDate: draft.dueDate || null,
      actor: currentUser,
    }
    if (modalMode === 'create') {
      payload.reporter = currentUser
    }

    if (!payload.title || !payload.description) {
      showNotice('error', 'Title and description cannot be empty.')
      return
    }

    setSaving(true)
    try {
      const savedIssue = modalMode === 'create'
        ? await createIssue(payload)
        : await updateIssue(selectedIssueId, payload)

      setIssues((current) => (
        modalMode === 'create'
          ? [savedIssue, ...current]
          : current.map((issue) => (issue._id === savedIssue._id ? savedIssue : issue))
      ))
      setModalMode(null)
      if (modalMode === 'create') {
        setSelectedIssueId(null)
        if (page === 'dashboard') setPage('issues')
      }
      showNotice('success', modalMode === 'create' ? `Created ${getIssueKey(savedIssue)}.` : 'Issue updated successfully.')
      refreshNotifications()
    } catch (error) {
      showNotice('error', getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  async function quickUpdateIssue(issue, changes, message) {
    try {
      const updated = await updateIssue(issue._id, { ...changes, actor: currentUser })
      setIssues((current) => current.map((item) => (item._id === updated._id ? updated : item)))
      if (message) showNotice('success', message)
      refreshNotifications()
    } catch (error) {
      showNotice('error', getErrorMessage(error))
    }
  }

  async function removeIssue(issue) {
    if (!window.confirm(`Delete "${issue.title}"? This action cannot be undone.`)) return
    try {
      await deleteIssue(issue._id)
      setIssues((current) => current.filter((item) => item._id !== issue._id))
      setSelectedIds((prev) => prev.filter((id) => id !== issue._id))
      setSelectedIssueId(null)
      setModalMode(null)
      showNotice('success', 'Issue deleted.')
    } catch (error) {
      showNotice('error', getErrorMessage(error))
    }
  }

  async function handleBulkAction(action, value) {
    if (!selectedIds.length) return
    if (action === 'delete' && !window.confirm(`Delete ${selectedIds.length} selected issues? This cannot be undone.`)) {
      return
    }
    try {
      const result = await bulkUpdateIssues({ ids: selectedIds, action, value, actor: currentUser })
      if (action === 'delete') {
        setIssues((current) => current.filter((item) => !selectedIds.includes(item._id)))
        showNotice('success', `Deleted ${selectedIds.length} issues.`)
      } else {
        const updatedMap = new Map(result.issues.map((item) => [item._id, item]))
        setIssues((current) => current.map((item) => updatedMap.get(item._id) || item))
        showNotice('success', `Updated ${selectedIds.length} issues.`)
      }
      setSelectedIds([])
    } catch (error) {
      showNotice('error', getErrorMessage(error))
    }
  }

  async function handleAddComment(issueId, text) {
    try {
      const updated = await addComment(issueId, { author: currentUser, text })
      setIssues((current) => current.map((item) => (item._id === updated._id ? updated : item)))
      refreshNotifications()
    } catch (error) {
      showNotice('error', getErrorMessage(error))
    }
  }

  async function handleDeleteComment(issueId, commentId) {
    try {
      const updated = await deleteComment(issueId, commentId)
      setIssues((current) => current.map((item) => (item._id === updated._id ? updated : item)))
      showNotice('success', 'Comment removed.')
    } catch (error) {
      showNotice('error', getErrorMessage(error))
    }
  }

  async function handleCreateProject(payload) {
    setCreatingProject(true)
    try {
      const project = await createProject(payload)
      setProjects((prev) => [...prev, project])
      setActiveProjectId(project._id)
      setShowProjectModal(false)
      showNotice('success', `Created project ${project.key} — ${project.name}.`)
    } catch (error) {
      showNotice('error', getErrorMessage(error))
    } finally {
      setCreatingProject(false)
    }
  }

  function handleAuthenticated(token, user) {
    setStoredToken(token)
    setAuthUser(user)
    setShowAuthModal(false)
    if (window.location.search.includes('invite=')) {
      window.history.replaceState({}, '', window.location.pathname)
    }
    if (user.role !== 'Admin' && page === 'team') {
      setPage('dashboard')
    }
    if (!team.includes(user.name)) {
      setTeam((prev) => [...prev, user.name])
    }
    showNotice('success', `Signed in as ${user.name} (${user.role}).`)
  }

  async function handleCreateSprint(payload) {
    try {
      const sprint = await createSprint(payload)
      setSprints((prev) => [sprint, ...prev])
      showNotice('success', `Created sprint "${sprint.name}".`)
    } catch (error) {
      showNotice('error', getErrorMessage(error))
      throw error
    }
  }

  async function handleUpdateSprint(id, changes) {
    try {
      const updated = await updateSprint(id, changes)
      setSprints((prev) => prev.map((s) => (s._id === updated._id ? { ...s, ...updated } : s)))
      showNotice('success', `Sprint updated to ${updated.status}.`)
    } catch (error) {
      showNotice('error', getErrorMessage(error))
    }
  }

  async function handleDeleteSprint(sprint) {
    if (!window.confirm(`Delete sprint "${sprint.name}"? Issues will move back to Backlog.`)) return
    try {
      await deleteSprint(sprint._id)
      setSprints((prev) => prev.filter((s) => s._id !== sprint._id))
      setIssues((prev) =>
        prev.map((i) => (String(i.sprint?._id || i.sprint || '') === sprint._id ? { ...i, sprint: null } : i)),
      )
      showNotice('success', `Deleted sprint "${sprint.name}".`)
    } catch (error) {
      showNotice('error', getErrorMessage(error))
    }
  }

  function handleSignOut() {
    setStoredToken(null)
    setAuthUser(null)
    if (page === 'team') {
      setPage('dashboard')
    }
    showNotice('success', 'Signed out.')
  }

  function handleAddMember(event) {
    event.preventDefault()
    const cleaned = newMemberName.trim().slice(0, 40)
    if (!cleaned) return
    if (!team.includes(cleaned)) {
      setTeam((prev) => [...prev, cleaned])
    }
    setGuestUser(cleaned)
    setNewMemberName('')
    setAddingMember(false)
    showNotice('success', `Switched active member to ${cleaned}.`)
  }

  function toggleSelect(id) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
  }

  function toggleSelectAll(checked) {
    setSelectedIds(checked ? filteredIssues.map((i) => i._id) : [])
  }

  const pageMeta = {
    dashboard: {
      crumb: 'Overview',
      eyebrow: activeProject ? `${activeProject.key} · PROJECT OVERVIEW` : 'YOUR WORKSPACE',
      title: activeProject ? activeProject.name : 'Good work starts here.',
      subtitle: activeProject?.description || 'Spot blockers fast, track progress, and keep your team aligned.',
    },
    mine: {
      crumb: 'My tasks',
      eyebrow: `ASSIGNED TO ${currentUser.toUpperCase()}`,
      title: 'My tasks',
      subtitle: 'Focus on the issues currently assigned to you.',
    },
    issues: {
      crumb: 'All issues',
      eyebrow: 'ISSUE TRACKER',
      title: activeProject ? `${activeProject.name} issues` : 'All issues',
      subtitle: 'Search, filter, bulk-triage, assign, and export issues.',
    },
    board: {
      crumb: 'Board',
      eyebrow: 'WORKFLOW BOARD',
      title: activeProject ? `${activeProject.key} board` : 'Kanban board',
      subtitle: 'Drag cards between columns to move work from Open to Resolved.',
    },
    sprints: {
      crumb: 'Sprints',
      eyebrow: 'AGILE PLANNING',
      title: activeProject ? `${activeProject.key} sprints` : 'Sprints & cycles',
      subtitle: 'Plan time-boxed cycles, track story points, and monitor delivery progress.',
    },
    team: {
      crumb: 'Team & Roles',
      eyebrow: 'ADMINISTRATION',
      title: 'Team management',
      subtitle: 'Manage roles, invite teammates, inspect audit logs, and configure integrations.',
    },
  }[activePage]

  return (
    <div className="app-shell">
      <aside className={sidebarOpen ? 'sidebar sidebar-open' : 'sidebar'}>
        <a
          className="brand"
          href="#"
          onClick={(event) => {
            event.preventDefault()
            setPage('dashboard')
            setSidebarOpen(false)
          }}
        >
          <span className="brand-mark"><Bug size={20} strokeWidth={2.2} /></span>
          <span>dev<span className="brand-accent">track</span><small>ISSUE MANAGEMENT</small></span>
        </a>

        <div className="nav-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          <button
            className={activePage === 'dashboard' ? 'nav-item active' : 'nav-item'}
            onClick={() => { setPage('dashboard'); setSidebarOpen(false) }}
            type="button"
          >
            <LayoutDashboard size={18} /> Overview
          </button>
          <button
            className={activePage === 'mine' ? 'nav-item active' : 'nav-item'}
            onClick={() => { setPage('mine'); setSelectedIds([]); setSidebarOpen(false) }}
            type="button"
          >
            <User size={18} /> My tasks <span className="nav-count">{myTasks.length}</span>
          </button>
          <button
            className={activePage === 'issues' ? 'nav-item active' : 'nav-item'}
            onClick={() => { setPage('issues'); setSelectedIds([]); setSidebarOpen(false) }}
            type="button"
          >
            <ListFilter size={18} /> All issues <span className="nav-count">{counts.total}</span>
          </button>
          <button
            className={activePage === 'board' ? 'nav-item active' : 'nav-item'}
            onClick={() => { setPage('board'); setSelectedIds([]); setSidebarOpen(false) }}
            type="button"
          >
            <Kanban size={18} /> Board <span className="nav-count">{counts.open + counts.inProgress}</span>
          </button>
          <button
            className={activePage === 'sprints' ? 'nav-item active' : 'nav-item'}
            onClick={() => { setPage('sprints'); setSelectedIds([]); setSidebarOpen(false) }}
            type="button"
          >
            <Zap size={18} /> Sprints <span className="nav-count">{sprints.filter((s) => s.status === 'Active').length}</span>
          </button>
          {isAdmin && (
            <button
              className={activePage === 'team' ? 'nav-item active' : 'nav-item'}
              onClick={() => { setPage('team'); setSelectedIds([]); setSidebarOpen(false) }}
              type="button"
            >
              <ShieldCheck size={18} /> Team &amp; roles
            </button>
          )}
        </nav>

        <div className="nav-section-head">
          <span>PROJECTS</span>
          <button
            type="button"
            className="add-member-toggle"
            title="New project"
            aria-label="New project"
            onClick={() => setShowProjectModal(true)}
          >
            <FolderPlus size={13} />
          </button>
        </div>
        <nav className="side-nav projects-nav" aria-label="Projects">
          <button
            type="button"
            className={activeProjectId === '' ? 'nav-item active' : 'nav-item'}
            onClick={() => { setActiveProjectId(''); setSelectedIds([]); setSidebarOpen(false) }}
          >
            <span className="project-dot" style={{ background: '#9397a9' }} />
            <span>All projects</span>
            <span className="nav-count">{issues.length}</span>
          </button>
          {projects.map((proj) => {
            const projCount = issues.filter((i) => String(i.project?._id || i.project || '') === proj._id).length
            return (
              <button
                key={proj._id}
                type="button"
                className={activeProjectId === proj._id ? 'nav-item active' : 'nav-item'}
                onClick={() => { setActiveProjectId(proj._id); setSelectedIds([]); setSidebarOpen(false) }}
              >
                <span className="project-dot" style={{ background: proj.color || '#6256cf' }} />
                <span className="project-nav-name">{proj.name}</span>
                <span className="nav-count">{projCount}</span>
              </button>
            )
          })}
        </nav>

        <div className="sidebar-bottom">
          {authUser ? (
            <div className="auth-user-card">
              <span className="workspace-avatar" style={{ background: authUser.avatarColor, color: '#fff' }}>
                {getInitials(authUser.name)}
              </span>
              <div className="auth-user-info">
                <strong>{authUser.name}</strong>
                <small>{authUser.role} · {authUser.email}</small>
              </div>
              <button
                type="button"
                className="icon-button"
                title="Sign out"
                aria-label="Sign out"
                onClick={handleSignOut}
              >
                <LogOut size={15} />
              </button>
            </div>
          ) : (
            <div className="team-switcher">
              <div className="team-switcher-head">
                <span>ACTING AS</span>
                <button
                  type="button"
                  className="add-member-toggle"
                  onClick={() => setAddingMember((open) => !open)}
                  title="Add team member"
                  aria-label="Add team member"
                >
                  <UserPlus size={13} />
                </button>
              </div>
              <div className="workspace-card">
                <span className="workspace-avatar">{getInitials(guestUser)}</span>
                <select
                  aria-label="Switch active team member"
                  value={guestUser}
                  onChange={(event) => setGuestUser(event.target.value)}
                >
                  {team.map((member) => (
                    <option key={member} value={member}>{member}</option>
                  ))}
                </select>
              </div>
              {addingMember && (
                <form className="add-member-form" onSubmit={handleAddMember}>
                  <input
                    autoFocus
                    maxLength={40}
                    placeholder="New member name"
                    value={newMemberName}
                    onChange={(event) => setNewMemberName(event.target.value)}
                  />
                  <button type="submit" className="button button-primary btn-xs">Add</button>
                </form>
              )}
              <button
                type="button"
                className="button button-quiet sign-in-cta"
                onClick={() => setShowAuthModal(true)}
              >
                <LogIn size={13} /> Sign in / Register
              </button>
            </div>
          )}
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button
            className="mobile-menu icon-button"
            onClick={() => setSidebarOpen((open) => !open)}
            type="button"
            aria-label="Toggle navigation"
            aria-expanded={sidebarOpen}
          >
            <Menu size={20} />
          </button>
          <div className="breadcrumb">
            <span>{activeProject ? activeProject.key : 'Workspace'}</span>
            <span className="breadcrumb-sep">/</span>
            <strong>{pageMeta.crumb}</strong>
          </div>
          <div className="topbar-right">
            <button
              type="button"
              className="palette-trigger"
              onClick={() => setShowPalette(true)}
              aria-label="Open quick search"
            >
              <Command size={13} />
              <span>Quick jump…</span>
              <kbd>Ctrl K</kbd>
            </button>

            <div className="notif-wrap">
              <button
                type="button"
                className="icon-button notif-bell"
                aria-label="Notifications"
                onClick={() => {
                  setShowNotifs((open) => !open)
                  refreshNotifications()
                }}
              >
                <Bell size={18} />
                {unreadCount > 0 && <span className="notif-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>}
              </button>
              {showNotifs && (
                <NotificationsPopover
                  notifications={notifications}
                  unreadCount={unreadCount}
                  onMarkRead={async (id) => {
                    await markNotificationRead(id)
                    refreshNotifications()
                  }}
                  onMarkAllRead={async () => {
                    await markAllNotificationsRead(currentUser)
                    refreshNotifications()
                  }}
                  onOpenIssueById={openIssueById}
                  onClose={() => setShowNotifs(false)}
                />
              )}
            </div>

            <span
              className="user-avatar"
              style={authUser?.avatarColor ? { background: authUser.avatarColor } : undefined}
              title={authUser ? `${authUser.name} (${authUser.role})` : `Acting as ${currentUser}`}
            >
              {getInitials(currentUser)}
            </span>
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div>
              <span className="eyebrow">{pageMeta.eyebrow}</span>
              <h1>{pageMeta.title}</h1>
              <p>{pageMeta.subtitle}</p>
            </div>
            <div className="heading-actions">
              {(activePage === 'issues' || activePage === 'mine') && filteredIssues.length > 0 && (
                <button
                  className="button button-quiet"
                  type="button"
                  onClick={() => exportIssuesToCsv(filteredIssues)}
                >
                  <Download size={15} /> Export CSV
                </button>
              )}
              {!isReadOnly && activePage !== 'team' && (
                <button
                  className="button button-primary create-button"
                  onClick={() => openCreate('Open')}
                  type="button"
                  title="Shortcut: C"
                >
                  <Plus size={17} /> New issue
                </button>
              )}
            </div>
          </div>

          {notice && (
            <div className={`notice notice-${notice.type}`} role="status">
              {notice.type === 'success' ? <CheckCircle2 size={17} /> : <CircleDot size={17} />}
              <span>{notice.text}</span>
              <button className="notice-close" onClick={() => setNotice(null)} type="button" aria-label="Dismiss message">
                <X size={15} />
              </button>
            </div>
          )}

          {activePage === 'sprints' && (
            <SprintsView
              sprints={sprints}
              issues={projectScopedIssues}
              projects={projects}
              activeProjectId={activeProjectId}
              isReadOnly={isReadOnly}
              onCreateSprint={handleCreateSprint}
              onUpdateSprint={handleUpdateSprint}
              onDeleteSprint={handleDeleteSprint}
              onOpenIssue={openDetails}
            />
          )}

          {activePage === 'team' && isAdmin && (
            <TeamManagement
              currentUser={authUser}
              onMembersChanged={loadWorkspaceData}
            />
          )}

          {activePage === 'dashboard' && (
            <DashboardOverview
              issues={projectScopedIssues}
              counts={counts}
              loading={loading}
              loadError={loadError}
              onRetry={retryLoadingIssues}
              onOpenIssue={openDetails}
              onStatusChange={(issue, status) => quickUpdateIssue(issue, { status }, `Moved to ${status}.`)}
              onPriorityChange={(issue, priority) => quickUpdateIssue(issue, { priority }, `Priority set to ${priority}.`)}
              onQuickFilter={applyQuickFilter}
              onViewAll={() => setPage('issues')}
              onOpenBoard={() => setPage('board')}
            />
          )}

          {(activePage === 'issues' || activePage === 'mine' || activePage === 'board') && (
            <section className={page === 'board' ? 'board-section' : 'panel issues-panel'}>
              <div className={page === 'board' ? 'panel filter-toolbar board-toolbar' : 'filter-toolbar'}>
                <label className="search-field">
                  <Search size={17} />
                  <input
                    aria-label="Search issues"
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search key, title, label, or assignee…"
                    value={search}
                  />
                </label>
                <label className="filter-field">
                  <span>Type</span>
                  <select aria-label="Filter by type" onChange={(event) => setTypeFilter(event.target.value)} value={typeFilter}>
                    <option value="">All</option>
                    {TYPES.map((type) => <option key={type}>{type}</option>)}
                  </select>
                </label>
                {page !== 'board' && (
                  <label className="filter-field">
                    <span>Status</span>
                    <select aria-label="Filter by status" onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
                      <option value="">All</option>
                      {STATUSES.map((status) => <option key={status}>{status}</option>)}
                    </select>
                  </label>
                )}
                <label className="filter-field">
                  <span>Priority</span>
                  <select aria-label="Filter by priority" onChange={(event) => setPriorityFilter(event.target.value)} value={priorityFilter}>
                    <option value="">All</option>
                    {PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}
                  </select>
                </label>
                {page !== 'mine' && (
                  <label className="filter-field">
                    <span>Assignee</span>
                    <select aria-label="Filter by assignee" onChange={(event) => setAssigneeFilter(event.target.value)} value={assigneeFilter}>
                      <option value="">Anyone</option>
                      <option value="__unassigned__">Unassigned</option>
                      {allAssignees.map((person) => <option key={person} value={person}>{person}</option>)}
                    </select>
                  </label>
                )}
                {page !== 'board' && (
                  <label className="filter-field">
                    <span>Sort</span>
                    <select aria-label="Sort issues" onChange={(event) => setSortBy(event.target.value)} value={sortBy}>
                      {SORT_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                    </select>
                  </label>
                )}
                {hasActiveFilters && (
                  <button className="clear-filters" onClick={clearFilters} type="button">
                    <X size={14} /> Clear
                  </button>
                )}
              </div>

              {selectedIds.length > 0 && page !== 'board' && !isReadOnly && (
                <div className="bulk-bar" role="region" aria-label="Bulk actions">
                  <strong>{selectedIds.length} selected</strong>
                  <select
                    aria-label="Bulk set status"
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) handleBulkAction('status', e.target.value)
                      e.target.value = ''
                    }}
                  >
                    <option value="">Set status…</option>
                    {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <select
                    aria-label="Bulk set priority"
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) handleBulkAction('priority', e.target.value)
                      e.target.value = ''
                    }}
                  >
                    <option value="">Set priority…</option>
                    {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                  <select
                    aria-label="Bulk assign"
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) handleBulkAction('assignee', e.target.value === '__none__' ? '' : e.target.value)
                      e.target.value = ''
                    }}
                  >
                    <option value="">Assign to…</option>
                    <option value="__none__">Unassigned</option>
                    {allAssignees.map((person) => <option key={person} value={person}>{person}</option>)}
                  </select>
                  <button
                    type="button"
                    className="button button-danger-quiet btn-xs"
                    onClick={() => handleBulkAction('delete')}
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                  <button type="button" className="clear-filters" onClick={() => setSelectedIds([])}>
                    Cancel
                  </button>
                </div>
              )}

              {loading ? (
                <div className="loading-state"><LoaderCircle className="spin" size={21} /> Loading issues…</div>
              ) : loadError ? (
                <div className="connection-error">
                  <p>Issues couldn’t be loaded from the server.</p>
                  <button className="button button-quiet" onClick={retryLoadingIssues} type="button">Try again</button>
                </div>
              ) : page !== 'board' ? (
                <>
                  <div className="table-summary">
                    <span>{`${filteredIssues.length} ${filteredIssues.length === 1 ? 'issue' : 'issues'}`}</span>
                    {hasActiveFilters && <span className="filtered-badge">Filtered view</span>}
                  </div>
                  <IssueTable
                    issues={filteredIssues}
                    onOpen={openDetails}
                    onStatusChange={(issue, status) => quickUpdateIssue(issue, { status }, `Moved to ${status}.`)}
                    onPriorityChange={(issue, priority) => quickUpdateIssue(issue, { priority }, `Priority set to ${priority}.`)}
                    selectedIds={selectedIds}
                    onToggleSelect={!isReadOnly ? toggleSelect : undefined}
                    onToggleSelectAll={!isReadOnly ? toggleSelectAll : undefined}
                  />
                </>
              ) : (
                <KanbanBoard
                  issues={filteredIssues}
                  onOpen={openDetails}
                  onStatusChange={(issue, status) => quickUpdateIssue(issue, { status }, `Moved to ${status}.`)}
                  onCreateWithStatus={openCreate}
                />
              )}
            </section>
          )}
        </div>
      </main>

      {selectedIssue && !modalMode && (
        <IssueDetailDrawer
          issue={selectedIssue}
          team={allAssignees}
          sprints={sprints}
          currentUser={currentUser}
          isReadOnly={isReadOnly}
          onClose={() => setSelectedIssueId(null)}
          onEdit={openEdit}
          onDelete={removeIssue}
          onQuickUpdate={(issue, changes) => quickUpdateIssue(issue, changes)}
          onAddComment={handleAddComment}
          onDeleteComment={handleDeleteComment}
          onIssueReplaced={(updated) => setIssues((current) => current.map((i) => (i._id === updated._id ? updated : i)))}
        />
      )}

      {modalMode && (
        <IssueModal
          mode={modalMode}
          draft={draft}
          setDraft={setDraft}
          team={allAssignees}
          projects={projects}
          sprints={sprints}
          onClose={() => setModalMode(null)}
          onSubmit={submitIssue}
          saving={saving}
        />
      )}

      {showProjectModal && (
        <ProjectModal
          onClose={() => setShowProjectModal(false)}
          onCreate={handleCreateProject}
          saving={creatingProject}
        />
      )}

      {showAuthModal && (
        <AuthModal
          initialInviteToken={initialInviteToken}
          onAuthenticated={handleAuthenticated}
          onClose={() => setShowAuthModal(false)}
        />
      )}

      {showPalette && (
        <CommandPalette
          issues={issues}
          projects={projects}
          isAdmin={isAdmin}
          onClose={() => setShowPalette(false)}
          onNavigate={setPage}
          onSelectProject={(projectId) => { setActiveProjectId(projectId); setSelectedIds([]) }}
          onOpenIssue={openDetails}
          onCreateIssue={openCreate}
        />
      )}
    </div>
  )
}

export default App
