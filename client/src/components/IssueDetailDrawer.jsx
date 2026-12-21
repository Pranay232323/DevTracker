import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Calendar,
  ExternalLink,
  GitPullRequest,
  History,
  LoaderCircle,
  MessageSquare,
  Paperclip,
  Pencil,
  Plus,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { IssueTypeBadge } from './IssueTypeBadge'
import {
  addPrLink,
  deleteAttachment,
  deletePrLink,
  getAttachmentUrl,
  listAttachments,
  uploadAttachment,
} from '../services/issues'
import {
  formatDate,
  formatFileSize,
  formatRelative,
  getErrorMessage,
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
  sprints = [],
  currentUser,
  isReadOnly = false,
  onClose,
  onEdit,
  onDelete,
  onQuickUpdate,
  onAddComment,
  onDeleteComment,
  onIssueReplaced,
}) {
  const [tab, setTab] = useState('comments')
  const [commentText, setCommentText] = useState('')
  const [submittingComment, setSubmittingComment] = useState(false)

  // Attachments state
  const [attachments, setAttachments] = useState([])
  const [uploading, setUploading] = useState(false)
  const [drawerError, setDrawerError] = useState('')

  // PR link state
  const [showPrForm, setShowPrForm] = useState(false)
  const [prTitle, setPrTitle] = useState('')
  const [prUrl, setPrUrl] = useState('')
  const [prStatus, setPrStatus] = useState('Open')
  const [savingPr, setSavingPr] = useState(false)

  useEffect(() => {
    if (!issue?._id) return
    let active = true
    listAttachments(issue._id)
      .then((items) => {
        if (active) setAttachments(Array.isArray(items) ? items : [])
      })
      .catch(() => {
        if (active) setAttachments([])
      })
    return () => {
      active = false
    }
  }, [issue?._id])

  if (!issue) return null

  const overdue = isOverdue(issue)
  const comments = issue.comments || []
  const activity = [...(issue.activity || [])].reverse()
  const prLinks = issue.prLinks || []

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

  async function handleFileUpload(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setDrawerError('')

    if (file.size > 2 * 1024 * 1024) {
      setDrawerError('File must be 2 MB or smaller.')
      return
    }

    setUploading(true)
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result || ''))
        reader.onerror = () => reject(new Error('Failed to read file'))
        reader.readAsDataURL(file)
      })
      const created = await uploadAttachment(issue._id, {
        filename: file.name,
        mimeType: file.type || 'text/plain',
        data: dataUrl,
        uploadedBy: currentUser,
      })
      setAttachments((prev) => [created, ...prev])
    } catch (error) {
      setDrawerError(getErrorMessage(error))
    } finally {
      setUploading(false)
    }
  }

  async function handleDeleteAttachment(attachmentId) {
    setDrawerError('')
    try {
      await deleteAttachment(issue._id, attachmentId)
      setAttachments((prev) => prev.filter((item) => item._id !== attachmentId))
    } catch (error) {
      setDrawerError(getErrorMessage(error))
    }
  }

  async function handleAddPrLink(event) {
    event.preventDefault()
    if (!prTitle.trim() || !prUrl.trim()) return
    setSavingPr(true)
    setDrawerError('')
    try {
      const updated = await addPrLink(issue._id, {
        title: prTitle.trim(),
        url: prUrl.trim(),
        status: prStatus,
        actor: currentUser,
      })
      onIssueReplaced?.(updated)
      setPrTitle('')
      setPrUrl('')
      setPrStatus('Open')
      setShowPrForm(false)
    } catch (error) {
      setDrawerError(getErrorMessage(error))
    } finally {
      setSavingPr(false)
    }
  }

  async function handleDeletePrLink(linkId) {
    setDrawerError('')
    try {
      const updated = await deletePrLink(issue._id, linkId)
      onIssueReplaced?.(updated)
    } catch (error) {
      setDrawerError(getErrorMessage(error))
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
              {issue.estimate != null && <span className="points-pill">{issue.estimate} pts</span>}
              {overdue && (
                <span className="due-pill overdue">
                  <AlertTriangle size={11} /> Overdue
                </span>
              )}
            </div>
            <div className="drawer-header-actions">
              {!isReadOnly && (
                <>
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
                </>
              )}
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
          {drawerError && (
            <div className="notice notice-error" role="status">
              <span>{drawerError}</span>
              <button className="notice-close" type="button" onClick={() => setDrawerError('')}>
                <X size={14} />
              </button>
            </div>
          )}

          <div className="drawer-controls-grid">
            <label>
              <span>Status</span>
              <select
                disabled={isReadOnly}
                value={issue.status}
                onChange={(event) => onQuickUpdate(issue, { status: event.target.value })}
              >
                {STATUSES.map((status) => <option key={status}>{status}</option>)}
              </select>
            </label>
            <label>
              <span>Priority</span>
              <select
                disabled={isReadOnly}
                value={issue.priority}
                onChange={(event) => onQuickUpdate(issue, { priority: event.target.value })}
              >
                {PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}
              </select>
            </label>
            <label>
              <span>Type</span>
              <select
                disabled={isReadOnly}
                value={issue.type || 'Bug'}
                onChange={(event) => onQuickUpdate(issue, { type: event.target.value })}
              >
                {TYPES.map((type) => <option key={type}>{type}</option>)}
              </select>
            </label>
            <label>
              <span>Assignee</span>
              <select
                disabled={isReadOnly}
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
            {sprints.length > 0 && (
              <label style={{ gridColumn: '1 / -1' }}>
                <span>Sprint</span>
                <select
                  disabled={isReadOnly}
                  value={issue.sprint?._id || issue.sprint || ''}
                  onChange={(event) => onQuickUpdate(issue, { sprint: event.target.value || null })}
                >
                  <option value="">Backlog (No sprint)</option>
                  {sprints.map((sprint) => (
                    <option key={sprint._id} value={sprint._id}>{sprint.name} ({sprint.status})</option>
                  ))}
                </select>
              </label>
            )}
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

          <section className="drawer-section">
            <div className="drawer-subhead">
              <h3>Linked Pull Requests ({prLinks.length})</h3>
              {!isReadOnly && (
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setShowPrForm((open) => !open)}
                >
                  <Plus size={12} /> {showPrForm ? 'Close' : 'Link PR'}
                </button>
              )}
            </div>
            {showPrForm && (
              <form className="pr-link-form" onSubmit={handleAddPrLink}>
                <input
                  required
                  maxLength={120}
                  placeholder="PR title (e.g. Fix Safari submit handler)"
                  value={prTitle}
                  onChange={(e) => setPrTitle(e.target.value)}
                />
                <div className="pr-link-row">
                  <input
                    required
                    type="url"
                    placeholder="https://github.com/org/repo/pull/42"
                    value={prUrl}
                    onChange={(e) => setPrUrl(e.target.value)}
                  />
                  <select value={prStatus} onChange={(e) => setPrStatus(e.target.value)}>
                    <option value="Open">Open</option>
                    <option value="Merged">Merged</option>
                    <option value="Closed">Closed</option>
                  </select>
                  <button type="submit" className="button button-primary btn-xs" disabled={savingPr}>
                    {savingPr ? <LoaderCircle className="spin" size={12} /> : 'Add'}
                  </button>
                </div>
              </form>
            )}
            {prLinks.length > 0 && (
              <div className="pr-links-list">
                {prLinks.map((link) => (
                  <div key={link._id} className="pr-link-item">
                    <GitPullRequest size={14} className={`pr-icon-${link.status.toLowerCase()}`} />
                    <a href={link.url} target="_blank" rel="noreferrer">
                      <span>{link.title}</span>
                      <ExternalLink size={11} />
                    </a>
                    <span className={`pr-status pr-${link.status.toLowerCase()}`}>{link.status}</span>
                    {!isReadOnly && (
                      <button
                        type="button"
                        className="comment-delete"
                        aria-label="Remove PR link"
                        onClick={() => handleDeletePrLink(link._id)}
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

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
              className={tab === 'attachments' ? 'drawer-tab active' : 'drawer-tab'}
              onClick={() => setTab('attachments')}
            >
              <Paperclip size={14} /> Files <span>{attachments.length}</span>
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
              {!isReadOnly && (
                <form className="comment-form" onSubmit={handleCommentSubmit}>
                  <span className="mini-avatar">{getInitials(currentUser)}</span>
                  <div className="comment-input-wrap">
                    <textarea
                      rows={2}
                      maxLength={2000}
                      placeholder={`Comment as ${currentUser}... (use @Name to notify teammates)`}
                      value={commentText}
                      onChange={(event) => setCommentText(event.target.value)}
                    />
                    <div className="comment-form-footer">
                      <small>Tip: mention teammates with <strong>@Name</strong></small>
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
              )}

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
                          {!isReadOnly && (
                            <button
                              type="button"
                              className="comment-delete"
                              title="Delete comment"
                              aria-label="Delete comment"
                              onClick={() => onDeleteComment(issue._id, comment._id)}
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                        <p>{comment.text}</p>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </div>
          ) : tab === 'attachments' ? (
            <div className="attachments-panel">
              {!isReadOnly && (
                <label className="upload-dropzone">
                  {uploading ? <LoaderCircle className="spin" size={16} /> : <Upload size={16} />}
                  <span>{uploading ? 'Uploading…' : 'Upload screenshot or log (PNG, JPG, WebP, GIF, TXT, JSON · max 2 MB)'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,text/plain,application/json"
                    disabled={uploading}
                    onChange={handleFileUpload}
                    hidden
                  />
                </label>
              )}
              {attachments.length === 0 ? (
                <p className="muted-empty">No files attached yet.</p>
              ) : (
                <div className="attachments-grid">
                  {attachments.map((att) => {
                    const url = getAttachmentUrl(issue._id, att._id)
                    const isImage = att.mimeType.startsWith('image/')
                    return (
                      <div key={att._id} className="attachment-card">
                        {isImage && (
                          <a href={url} target="_blank" rel="noreferrer" className="attachment-thumb">
                            <img src={url} alt={att.filename} />
                          </a>
                        )}
                        <div className="attachment-meta">
                          <a href={url} target="_blank" rel="noreferrer" className="attachment-name">
                            {att.filename}
                          </a>
                          <small>{formatFileSize(att.size)} · {att.uploadedBy}</small>
                        </div>
                        {!isReadOnly && (
                          <button
                            type="button"
                            className="comment-delete"
                            aria-label={`Delete ${att.filename}`}
                            onClick={() => handleDeleteAttachment(att._id)}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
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
