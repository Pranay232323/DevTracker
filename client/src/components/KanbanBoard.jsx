import { useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  MessageSquare,
  Plus,
} from 'lucide-react'
import { IssueTypeBadge } from './IssueTypeBadge'
import { formatDate, getInitials, getIssueKey, isOverdue, STATUSES } from '../utils/issues'

const COLUMN_META = {
  Open: { subtitle: 'Ready to pick up', className: 'col-open' },
  'In Progress': { subtitle: 'Actively being worked on', className: 'col-in-progress' },
  Resolved: { subtitle: 'Completed and verified', className: 'col-resolved' },
}

export function KanbanBoard({ issues, onOpen, onStatusChange, onCreateWithStatus }) {
  const [draggingId, setDraggingId] = useState(null)
  const [dragOverCol, setDragOverCol] = useState(null)

  function handleDragStart(event, issueId) {
    setDraggingId(issueId)
    event.dataTransfer.setData('text/plain', issueId)
    event.dataTransfer.effectAllowed = 'move'
  }

  function handleDragEnd() {
    setDraggingId(null)
    setDragOverCol(null)
  }

  function handleDrop(event, targetStatus) {
    event.preventDefault()
    const id = event.dataTransfer.getData('text/plain') || draggingId
    setDragOverCol(null)
    setDraggingId(null)
    if (!id) return
    const issue = issues.find((item) => item._id === id)
    if (issue && issue.status !== targetStatus) {
      onStatusChange(issue, targetStatus)
    }
  }

  return (
    <div className="kanban-board">
      {STATUSES.map((status, colIndex) => {
        const columnIssues = issues.filter((issue) => issue.status === status)
        const meta = COLUMN_META[status]
        const isOver = dragOverCol === status

        return (
          <section
            key={status}
            className={`kanban-column ${meta.className} ${isOver ? 'drag-over' : ''}`}
            onDragOver={(event) => {
              event.preventDefault()
              if (dragOverCol !== status) setDragOverCol(status)
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) {
                setDragOverCol(null)
              }
            }}
            onDrop={(event) => handleDrop(event, status)}
          >
            <header className="kanban-column-header">
              <div>
                <div className="kanban-column-title">
                  <span className={`status-dot status-${status.toLowerCase().replaceAll(' ', '-')}`} />
                  <h3>{status}</h3>
                  <span className="kanban-count">{columnIssues.length}</span>
                </div>
                <p>{meta.subtitle}</p>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => onCreateWithStatus(status)}
                title={`Add issue to ${status}`}
                aria-label={`Add issue to ${status}`}
              >
                <Plus size={16} />
              </button>
            </header>

            <div className="kanban-cards">
              {columnIssues.map((issue) => {
                const overdue = isOverdue(issue)
                const commentCount = issue.comments?.length || 0
                return (
                  <article
                    key={issue._id}
                    className={`kanban-card priority-border-${issue.priority.toLowerCase()} ${draggingId === issue._id ? 'dragging' : ''}`}
                    draggable
                    onDragStart={(event) => handleDragStart(event, issue._id)}
                    onDragEnd={handleDragEnd}
                  >
                    <div className="kanban-card-top">
                      <span className="kanban-key">{getIssueKey(issue)}</span>
                      <span className={`priority priority-${issue.priority.toLowerCase()}`}>
                        {issue.priority}
                      </span>
                    </div>

                    <button
                      type="button"
                      className="kanban-card-title"
                      onClick={() => onOpen(issue)}
                    >
                      {issue.title}
                    </button>

                    <div className="kanban-card-tags">
                      <IssueTypeBadge type={issue.type || 'Bug'} />
                      {(issue.labels || []).slice(0, 2).map((label) => (
                        <span className="label-chip" key={label}>{label}</span>
                      ))}
                    </div>

                    <div className="kanban-card-footer">
                      <div className="kanban-card-meta">
                        {issue.assignee ? (
                          <span className="mini-avatar" title={`Assigned to ${issue.assignee}`}>
                            {getInitials(issue.assignee)}
                          </span>
                        ) : (
                          <span className="mini-avatar unassigned" title="Unassigned">?</span>
                        )}
                        {commentCount > 0 && (
                          <span className="comment-count">
                            <MessageSquare size={11} /> {commentCount}
                          </span>
                        )}
                        {issue.dueDate && (
                          <span className={overdue ? 'due-pill overdue' : 'due-pill'}>
                            {overdue ? <AlertTriangle size={10} /> : <Calendar size={10} />}
                            {formatDate(issue.dueDate).replace(/, \d{4}$/, '')}
                          </span>
                        )}
                      </div>
                      <div className="kanban-move-buttons">
                        {colIndex > 0 && (
                          <button
                            type="button"
                            className="move-btn"
                            title={`Move to ${STATUSES[colIndex - 1]}`}
                            aria-label={`Move ${issue.title} to ${STATUSES[colIndex - 1]}`}
                            onClick={() => onStatusChange(issue, STATUSES[colIndex - 1])}
                          >
                            <ArrowLeft size={12} />
                          </button>
                        )}
                        {colIndex < STATUSES.length - 1 && (
                          <button
                            type="button"
                            className="move-btn"
                            title={`Move to ${STATUSES[colIndex + 1]}`}
                            aria-label={`Move ${issue.title} to ${STATUSES[colIndex + 1]}`}
                            onClick={() => onStatusChange(issue, STATUSES[colIndex + 1])}
                          >
                            <ArrowRight size={12} />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}

              {!columnIssues.length && (
                <div className="kanban-empty">
                  Drop an issue here or click + to add one.
                </div>
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}
