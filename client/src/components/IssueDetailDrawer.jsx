import { useState } from 'react'
import {
  AlertTriangle,
  Calendar,
  History,
  LoaderCircle,
  MessageSquare,
  Pencil,
  Send,
  Trash2,
  X,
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
  TYPES,
} from '../utils/issues'

export function IssueDetailDrawer({
  issue,
  team,
  currentUser,
  onClose,
  onEdit,
  onDelete,
  onQuickUpdate,
  onAddComment,
  onDeleteComment,
}) {
  const [tab, setTab] = useState('comments')
  const [commentText, setCommentText] = useState('')
  const [submittingComment, setSubmittingComment] = useState(false)

  if (!issue) return null

  const overdue = isOverdue(issue)
  const comments = issue.comments || []
  const activity = [...(issue.activity || [])].reverse()

  async function handleCommentSubmit(event) {
    event.preventDefault()
    const trimmed = commentText.trim()
    if (!trimmed) return
    setSubmittingComment(true)
    try {
      await onAddComment(issue._id, trimmed)
      setCommentText('')
    } finally {
      setSubmittingComment(false)
    }
  }

  return (
    <div
      className="drawer-backdrop"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <aside className="detail-drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
        <header className="drawer-header">
          <div className="drawer-header-top">
            <div className="drawer-id-row">
              <IssueTypeBadge type={issue.type || 'Bug'} />
              <span className="drawer-key">{getIssueKey(issue)}</span>
              {issue.project?.name && (
                <span className="env-badge" style={{ borderLeft: `3px solid ${issue.project.color || '#6256cf'}` }}>
                  {issue.project.name}
                </span>
              )}
              {issue.environment && <span className="env-badge">{issue.environment}</span>}
              {overdue && (
                <span className="due-pill overdue">
                  <AlertTriangle size={11} /> Overdue
                </span>
              )}
            </div>
            <div className="drawer-header-actions">
              <button
                className="icon-button"
                onClick={() => onEdit(issue)}
                type="button"
                title="Edit issue"
                aria-label="Edit issue"
              >
                <Pencil size={16} />
              </button>
              <button
                className="icon-button danger-hover"
                onClick={() => onDelete(issue)}
                type="button"
                title="Delete issue"
                aria-label="Delete issue"
              >
                <Trash2 size={16} />
              </button>
              <button
                className="icon-button"
                onClick={onClose}
                type="button"
                aria-label="Close issue details"
              >
                <X size={19} />
              </button>
            </div>
          </div>
          <h2 id="drawer-title">{issue.title}</h2>
        </header>

        <div className="drawer-body">
          <div className="drawer-controls-grid">
            <label>
              <span>Status</span>
              <select
                value={issue.status}
                onChange={(event) => onQuickUpdate(issue, { status: event.target.value })}
              >
                {STATUSES.map((status) => <option key={status}>{status}</option>)}
              </select>
            </label>
            <label>
              <span>Priority</span>
              <select
                value={issue.priority}
                onChange={(event) => onQuickUpdate(issue, { priority: event.target.value })}
              >
                {PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}
              </select>
            </label>
            <label>
              <span>Type</span>
              <select
                value={issue.type || 'Bug'}
                onChange={(event) => onQuickUpdate(issue, { type: event.target.value })}
              >
                {TYPES.map((type) => <option key={type}>{type}</option>)}
              </select>
            </label>
            <label>
              <span>Assignee</span>
              <select
                value={issue.assignee || ''}
                onChange={(event) => onQuickUpdate(issue, { assignee: event.target.value })}
              >
                <option value="">Unassigned</option>
                {team.map((member) => <option key={member} value={member}>{member}</option>)}
                {issue.assignee && !team.includes(issue.assignee) && (
                  <option value={issue.assignee}>{issue.assignee}</option>
                )}
              </select>
            </label>
          </div>

          <section className="drawer-section">
            <h3>Description</h3>
            <p className="detail-description">{issue.description}</p>
          </section>

          {issue.stepsToReproduce && (
            <section className="drawer-section repro-box">
              <h3>Steps to reproduce</h3>
              <p className="detail-description">{issue.stepsToReproduce}</p>
            </section>
          )}

          {(issue.labels?.length > 0) && (
            <section className="drawer-section">
              <h3>Labels</h3>
              <div className="label-list">
                {issue.labels.map((label) => (
                  <span className="label-chip" key={label}>{label}</span>
                ))}
              </div>
            </section>
          )}

          <div className="detail-meta-strip">
            <div>
              <span>Reporter</span>
              <strong>{issue.reporter || '—'}</strong>
            </div>
            <div>
              <span>Due date</span>
              <strong className={overdue ? 'text-danger' : ''}>
                {issue.dueDate ? (
                  <><Calendar size={11} /> {formatDate(issue.dueDate)}</>
                ) : '—'}
              </strong>
            </div>
            <div>
              <span>Created</span>
              <strong>{formatDate(issue.createdAt)}</strong>
            </div>
            <div>
              <span>Updated</span>
              <strong>{formatRelative(issue.updatedAt)}</strong>
            </div>
          </div>

          <div className="drawer-tabs">
            <button
              type="button"
              className={tab === 'comments' ? 'drawer-tab active' : 'drawer-tab'}
              onClick={() => setTab('comments')}
            >
              <MessageSquare size={14} /> Comments <span>{comments.length}</span>
            </button>
            <button
              type="button"
              className={tab === 'activity' ? 'drawer-tab active' : 'drawer-tab'}
              onClick={() => setTab('activity')}
            >
              <History size={14} /> Activity <span>{activity.length}</span>
            </button>
          </div>

          {tab === 'comments' ? (
            <div className="comments-panel">
              <form className="comment-form" onSubmit={handleCommentSubmit}>
                <span className="mini-avatar">{getInitials(currentUser)}</span>
                <div className="comment-input-wrap">
                  <textarea
                    rows={2}
                    maxLength={2000}
                    placeholder={`Comment as ${currentUser}...`}
                    value={commentText}
                    onChange={(event) => setCommentText(event.target.value)}
                  />
                  <div className="comment-form-footer">
                    <small>Commenting as <strong>{currentUser}</strong></small>
                    <button
                      type="submit"
                      className="button button-primary btn-xs"
                      disabled={submittingComment || !commentText.trim()}
                    >
                      {submittingComment ? <LoaderCircle className="spin" size={12} /> : <Send size={12} />}
                      Post
                    </button>
                  </div>
                </div>
              </form>

              <div className="comment-list">
                {comments.length === 0 ? (
                  <p className="muted-empty">No comments yet. Start the discussion above.</p>
                ) : (
                  comments.map((comment) => (
                    <article className="comment-item" key={comment._id}>
                      <span className="mini-avatar">{getInitials(comment.author)}</span>
                      <div className="comment-content">
                        <div className="comment-head">
                          <strong>{comment.author}</strong>
                          <small>{formatRelative(comment.createdAt)}</small>
                          <button
                            type="button"
                            className="comment-delete"
                            title="Delete comment"
                            aria-label="Delete comment"
                            onClick={() => onDeleteComment(issue._id, comment._id)}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                        <p>{comment.text}</p>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </div>
          ) : (
            <ol className="activity-timeline">
              {activity.length === 0 ? (
                <p className="muted-empty">No recorded activity yet.</p>
              ) : (
                activity.map((entry, idx) => (
                  <li key={entry._id || idx}>
                    <span className="timeline-dot" />
                    <div>
                      <p><strong>{entry.actor || 'Team Member'}</strong> {entry.action}</p>
                      <small>{formatRelative(entry.createdAt)}</small>
                    </div>
                  </li>
                ))
              )}
            </ol>
          )}
        </div>
      </aside>
    </div>
  )
}
