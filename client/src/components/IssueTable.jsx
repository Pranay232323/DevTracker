import {
  AlertTriangle,
  ArrowUpRight,
  Bug,
  Calendar,
  ChevronDown,
  MessageSquare,
} from 'lucide-react'
import { IssueTypeBadge } from './IssueTypeBadge'
import {
  formatDate,
  formatRelative,
  getInitials,
  getIssueKey,
  isOverdue,
  PRIORITIES,
  STATUSES,
} from '../utils/issues'

export function IssueTable({
  issues,
  onOpen,
  onStatusChange,
  onPriorityChange,
  selectedIds = [],
  onToggleSelect,
  onToggleSelectAll,
}) {
  const selectable = Boolean(onToggleSelect && onToggleSelectAll)
  const allSelected = selectable && issues.length > 0 && issues.every((i) => selectedIds.includes(i._id))

  if (!issues.length) {
    return (
      <div className="empty-state">
        <span className="empty-icon"><Bug size={22} /></span>
        <h3>No issues to show</h3>
        <p>Try adjusting your search or filters, or create a new issue to get started.</p>
      </div>
    )
  }

  return (
    <div className="table-scroll">
      <table className="issue-table">
        <thead>
          <tr>
            {selectable && (
              <th className="check-col">
                <input
                  type="checkbox"
                  aria-label="Select all visible issues"
                  checked={allSelected}
                  onChange={(e) => onToggleSelectAll(e.target.checked)}
                />
              </th>
            )}
            <th>Issue</th>
            <th>Status</th>
            <th>Priority</th>
            <th>Assignee</th>
            <th>Due</th>
            <th>Updated</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {issues.map((issue) => {
            const overdue = isOverdue(issue)
            const commentCount = issue.comments?.length || 0
            const isSelected = selectedIds.includes(issue._id)
            return (
              <tr key={issue._id} className={isSelected ? 'row-selected' : ''}>
                {selectable && (
                  <td className="check-col">
                    <input
                      type="checkbox"
                      aria-label={`Select ${issue.title}`}
                      checked={isSelected}
                      onChange={() => onToggleSelect(issue._id)}
                    />
                  </td>
                )}
                <td>
                  <div className="issue-cell">
                    <button className="issue-title" onClick={() => onOpen(issue)} type="button">
                      <IssueTypeBadge type={issue.type || 'Bug'} compact />
                      <small className="issue-key-tag">{getIssueKey(issue)}</small>
                      <span className="issue-title-text">{issue.title}</span>
                    </button>
                    {((issue.labels && issue.labels.length > 0) || commentCount > 0) && (
                      <div className="issue-meta-row">
                        {(issue.labels || []).slice(0, 3).map((label) => (
                          <span className="label-chip" key={label}>{label}</span>
                        ))}
                        {issue.labels?.length > 3 && (
                          <span className="label-chip muted">+{issue.labels.length - 3}</span>
                        )}
                        {commentCount > 0 && (
                          <span className="comment-count" title={`${commentCount} comments`}>
                            <MessageSquare size={11} /> {commentCount}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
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
                <td>
                  <label className={`priority-select priority-${issue.priority.toLowerCase()}`}>
                    <select
                      aria-label={`Change priority for ${issue.title}`}
                      value={issue.priority}
                      onChange={(event) => onPriorityChange(issue, event.target.value)}
                    >
                      {PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}
                    </select>
                    <ChevronDown aria-hidden="true" size={12} />
                  </label>
                </td>
                <td>
                  {issue.assignee ? (
                    <span className="assignee-chip">
                      <span className="mini-avatar">{getInitials(issue.assignee)}</span>
                      <span>{issue.assignee}</span>
                    </span>
                  ) : (
                    <span className="unassigned-label">Unassigned</span>
                  )}
                </td>
                <td className="date-cell">
                  {issue.dueDate ? (
                    <span className={overdue ? 'due-pill overdue' : 'due-pill'}>
                      {overdue ? <AlertTriangle size={11} /> : <Calendar size={11} />}
                      {formatDate(issue.dueDate)}
                    </span>
                  ) : (
                    <span className="muted-dash">—</span>
                  )}
                </td>
                <td className="date-cell" title={formatDate(issue.updatedAt)}>
                  {formatRelative(issue.updatedAt)}
                </td>
                <td>
                  <button
                    className="icon-button row-open"
                    onClick={() => onOpen(issue)}
                    type="button"
                    aria-label={`View ${issue.title}`}
                  >
                    <ArrowUpRight size={17} />
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
