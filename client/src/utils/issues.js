export const STATUSES = ['Open', 'In Progress', 'Resolved']
export const PRIORITIES = ['Low', 'Medium', 'High']
export const TYPES = ['Bug', 'Feature', 'Task', 'Improvement']
export const ENVIRONMENTS = ['', 'Production', 'Staging', 'Development', 'Local']
export const SORT_OPTIONS = [
  { value: 'updated', label: 'Recently updated' },
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'priority', label: 'Highest priority' },
  { value: 'dueDate', label: 'Due date' },
]

export const DEFAULT_TEAM = ['Pranay', 'Ananya', 'Rohan', 'Meera']
export const SPRINT_STATUSES = ['Planned', 'Active', 'Completed']

export function formatFileSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export const PRIORITY_RANK = { High: 3, Medium: 2, Low: 1 }

export function formatDate(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(
    new Date(value),
  )
}

export function formatRelative(value) {
  if (!value) return ''
  const diffMs = Date.now() - new Date(value).getTime()
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return formatDate(value)
}

export function isOverdue(issue) {
  if (!issue?.dueDate || issue.status === 'Resolved') return false
  const due = new Date(issue.dueDate)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return due < today
}

export function toDateInput(value) {
  if (!value) return ''
  return new Date(value).toISOString().slice(0, 10)
}

export function getInitials(name) {
  if (!name || !name.trim()) return '?'
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

export function getErrorMessage(error) {
  return error.response?.data?.message || 'Something went wrong. Please try again.'
}

export function getIssueKey(issue) {
  if (!issue) return ''
  return issue.issueKey || `#${issue._id.slice(-6).toUpperCase()}`
}

export function exportIssuesToCsv(issues) {
  const headers = [
    'ID',
    'Project',
    'Title',
    'Type',
    'Status',
    'Priority',
    'Assignee',
    'Reporter',
    'Environment',
    'Labels',
    'Due Date',
    'Created',
    'Updated',
    'Description',
  ]
  const escapeCell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`
  const rows = issues.map((issue) => [
    getIssueKey(issue),
    issue.project?.name || '',
    issue.title,
    issue.type || 'Bug',
    issue.status,
    issue.priority,
    issue.assignee || 'Unassigned',
    issue.reporter || '',
    issue.environment || '',
    (issue.labels || []).join('; '),
    issue.dueDate ? toDateInput(issue.dueDate) : '',
    toDateInput(issue.createdAt),
    toDateInput(issue.updatedAt),
    issue.description,
  ])

  const csv = [headers, ...rows].map((row) => row.map(escapeCell).join(',')).join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `devtrack-issues-${toDateInput(new Date())}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
