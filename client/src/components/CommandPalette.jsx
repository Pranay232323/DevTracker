import { useMemo, useState } from 'react'
import { FolderKanban, Kanban, LayoutDashboard, ListFilter, Plus, Search, ShieldCheck, User, Zap } from 'lucide-react'
import { IssueTypeBadge } from './IssueTypeBadge'
import { getIssueKey } from '../utils/issues'

export function CommandPalette({
  issues,
  projects,
  isAdmin = false,
  onClose,
  onNavigate,
  onSelectProject,
  onOpenIssue,
  onCreateIssue,
}) {
  const [query, setQuery] = useState('')

  const matchingIssues = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return issues.slice(0, 5)
    return issues
      .filter((issue) =>
        getIssueKey(issue).toLowerCase().includes(term) ||
        issue.title.toLowerCase().includes(term) ||
        (issue.assignee || '').toLowerCase().includes(term) ||
        (issue.labels || []).some((l) => l.includes(term)),
      )
      .slice(0, 7)
  }, [issues, query])

  const actions = [
    { label: 'New issue', icon: Plus, run: () => onCreateIssue('Open') },
    { label: 'Go to Overview', icon: LayoutDashboard, run: () => onNavigate('dashboard') },
    { label: 'Go to All issues', icon: ListFilter, run: () => onNavigate('issues') },
    { label: 'Go to My tasks', icon: User, run: () => onNavigate('mine') },
    { label: 'Go to Kanban board', icon: Kanban, run: () => onNavigate('board') },
    { label: 'Go to Sprints', icon: Zap, run: () => onNavigate('sprints') },
    ...(isAdmin
      ? [{ label: 'Go to Team & roles', icon: ShieldCheck, run: () => onNavigate('team') }]
      : []),
  ].filter((a) => !query.trim() || a.label.toLowerCase().includes(query.trim().toLowerCase()))

  return (
    <div
      className="modal-backdrop palette-backdrop"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="command-palette" role="dialog" aria-modal="true" aria-label="Quick command palette">
        <div className="palette-input-row">
          <Search size={17} />
          <input
            autoFocus
            placeholder="Jump to an issue, project, or action…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && onClose()}
          />
          <kbd>ESC</kbd>
        </div>

        <div className="palette-body">
          {actions.length > 0 && (
            <div className="palette-group">
              <span className="palette-label">Quick actions</span>
              {actions.map((action) => {
                const Icon = action.icon
                return (
                  <button
                    type="button"
                    key={action.label}
                    className="palette-item"
                    onClick={() => { action.run(); onClose() }}
                  >
                    <Icon size={15} />
                    <span>{action.label}</span>
                  </button>
                )
              })}
            </div>
          )}

          {projects.length > 0 && !query.trim() && (
            <div className="palette-group">
              <span className="palette-label">Projects</span>
              <button
                type="button"
                className="palette-item"
                onClick={() => { onSelectProject(''); onClose() }}
              >
                <FolderKanban size={15} />
                <span>All projects</span>
              </button>
              {projects.map((proj) => (
                <button
                  type="button"
                  key={proj._id}
                  className="palette-item"
                  onClick={() => { onSelectProject(proj._id); onClose() }}
                >
                  <span className="project-dot" style={{ background: proj.color }} />
                  <span>{proj.name}</span>
                  <small className="palette-meta">{proj.key}</small>
                </button>
              ))}
            </div>
          )}

          <div className="palette-group">
            <span className="palette-label">Issues</span>
            {matchingIssues.length === 0 ? (
              <p className="palette-empty">No matching issues found.</p>
            ) : (
              matchingIssues.map((issue) => (
                <button
                  type="button"
                  key={issue._id}
                  className="palette-item"
                  onClick={() => { onOpenIssue(issue); onClose() }}
                >
                  <IssueTypeBadge type={issue.type || 'Bug'} compact />
                  <small className="palette-meta">{getIssueKey(issue)}</small>
                  <span className="palette-issue-title">{issue.title}</span>
                  <span className={`priority priority-${issue.priority.toLowerCase()}`}>{issue.priority}</span>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
