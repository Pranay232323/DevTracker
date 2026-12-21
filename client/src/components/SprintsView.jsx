import { useState } from 'react'
import {
  Calendar,
  CheckCircle2,
  LoaderCircle,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Zap,
} from 'lucide-react'
import { formatDate, getIssueKey } from '../utils/issues'

export function SprintsView({
  sprints,
  issues,
  projects,
  activeProjectId,
  isReadOnly,
  onCreateSprint,
  onUpdateSprint,
  onDeleteSprint,
  onOpenIssue,
}) {
  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState('')
  const [goal, setGoal] = useState('')
  const [project, setProject] = useState(activeProjectId || '')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [saving, setSaving] = useState(false)

  const scopedSprints = activeProjectId
    ? sprints.filter((s) => String(s.project?._id || s.project || '') === activeProjectId)
    : sprints

  async function handleSubmit(event) {
    event.preventDefault()
    if (!name.trim()) return
    setSaving(true)
    try {
      await onCreateSprint({
        name: name.trim(),
        goal: goal.trim(),
        project: project || null,
        startDate: startDate || null,
        endDate: endDate || null,
      })
      setName('')
      setGoal('')
      setStartDate('')
      setEndDate('')
      setShowForm(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="sprints-page">
      <div className="sprints-header-bar">
        <div className="sprints-summary-pills">
          <span className="sprint-pill">
            <strong>{scopedSprints.filter((s) => s.status === 'Active').length}</strong> Active
          </span>
          <span className="sprint-pill">
            <strong>{scopedSprints.filter((s) => s.status === 'Planned').length}</strong> Planned
          </span>
          <span className="sprint-pill">
            <strong>{scopedSprints.filter((s) => s.status === 'Completed').length}</strong> Completed
          </span>
        </div>
        {!isReadOnly && (
          <button
            type="button"
            className="button button-primary"
            onClick={() => {
              setProject(activeProjectId || '')
              setShowForm((open) => !open)
            }}
          >
            <Plus size={15} /> {showForm ? 'Cancel' : 'New sprint'}
          </button>
        )}
      </div>

      {showForm && (
        <section className="panel admin-card">
          <div className="panel-heading compact">
            <div>
              <h2>Create a new sprint</h2>
              <p>Group related issues into a time-boxed cycle and track story points.</p>
            </div>
          </div>
          <form className="issue-form admin-form" onSubmit={handleSubmit}>
            <div className="form-grid">
              <label>
                Sprint name <span className="required">*</span>
                <input
                  required
                  maxLength={80}
                  placeholder="e.g. Sprint 14 — Auth Hardening"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label>
                Project
                <select value={project} onChange={(e) => setProject(e.target.value)}>
                  <option value="">All projects</option>
                  {projects.map((p) => (
                    <option key={p._id} value={p._id}>{p.key} — {p.name}</option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Sprint goal
              <input
                maxLength={400}
                placeholder="What should be shipped by the end of this cycle?"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
              />
            </label>
            <div className="form-grid">
              <label>
                Start date
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </label>
              <label>
                End date
                <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </label>
            </div>
            <div className="modal-actions">
              <button type="button" className="button button-quiet" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <div className="action-spacer" />
              <button type="submit" className="button button-primary" disabled={saving}>
                {saving && <LoaderCircle className="spin" size={14} />}
                Create sprint
              </button>
            </div>
          </form>
        </section>
      )}

      {scopedSprints.length === 0 ? (
        <section className="panel empty-state">
          <span className="empty-icon"><Zap size={20} /></span>
          <h3>No sprints yet</h3>
          <p>Create your first sprint to plan issues, assign story points, and monitor delivery progress.</p>
        </section>
      ) : (
        <div className="sprints-grid">
          {scopedSprints.map((sprint) => {
            const sprintIssues = issues.filter(
              (i) => String(i.sprint?._id || i.sprint || '') === sprint._id,
            )
            const total = sprintIssues.length
            const resolved = sprintIssues.filter((i) => i.status === 'Resolved').length
            const ptsTotal = sprintIssues.reduce((sum, i) => sum + (Number(i.estimate) || 0), 0)
            const ptsDone = sprintIssues
              .filter((i) => i.status === 'Resolved')
              .reduce((sum, i) => sum + (Number(i.estimate) || 0), 0)
            const pct = total ? Math.round((resolved / total) * 100) : 0

            return (
              <article key={sprint._id} className="panel sprint-card">
                <div className="sprint-card-head">
                  <div>
                    <div className="sprint-title-row">
                      <h3>{sprint.name}</h3>
                      <span className={`sprint-status sprint-${sprint.status.toLowerCase()}`}>
                        {sprint.status}
                      </span>
                      {sprint.project?.key && (
                        <span
                          className="env-badge"
                          style={{ borderLeft: `3px solid ${sprint.project.color || '#6256cf'}` }}
                        >
                          {sprint.project.key}
                        </span>
                      )}
                    </div>
                    {sprint.goal && <p className="sprint-goal">{sprint.goal}</p>}
                    {(sprint.startDate || sprint.endDate) && (
                      <small className="sprint-dates">
                        <Calendar size={12} /> {formatDate(sprint.startDate)} → {formatDate(sprint.endDate)}
                      </small>
                    )}
                  </div>
                  {!isReadOnly && (
                    <div className="sprint-actions">
                      {sprint.status === 'Planned' && (
                        <button
                          type="button"
                          className="button button-quiet btn-xs"
                          onClick={() => onUpdateSprint(sprint._id, { status: 'Active' })}
                        >
                          <Play size={12} /> Start
                        </button>
                      )}
                      {sprint.status === 'Active' && (
                        <button
                          type="button"
                          className="button button-primary btn-xs"
                          onClick={() => onUpdateSprint(sprint._id, { status: 'Completed' })}
                        >
                          <CheckCircle2 size={12} /> Complete
                        </button>
                      )}
                      {sprint.status === 'Completed' && (
                        <button
                          type="button"
                          className="button button-quiet btn-xs"
                          onClick={() => onUpdateSprint(sprint._id, { status: 'Active' })}
                        >
                          <RotateCcw size={12} /> Reopen
                        </button>
                      )}
                      <button
                        type="button"
                        className="icon-button danger-hover"
                        title="Delete sprint"
                        aria-label={`Delete sprint ${sprint.name}`}
                        onClick={() => onDeleteSprint(sprint)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>

                <div className="sprint-progress">
                  <div className="progress-label">
                    <span>{resolved} of {total} issues resolved</span>
                    <strong>{pct}% {ptsTotal > 0 ? `· ${ptsDone}/${ptsTotal} pts` : ''}</strong>
                  </div>
                  <div className="stacked-bar">
                    <span className="seg seg-resolved" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                {sprintIssues.length === 0 ? (
                  <p className="sprint-empty-issues">
                    No issues assigned to this sprint yet. Edit an issue to add it here.
                  </p>
                ) : (
                  <div className="sprint-issue-list">
                    {sprintIssues.map((issue) => (
                      <button
                        key={issue._id}
                        type="button"
                        className="sprint-issue-row"
                        onClick={() => onOpenIssue(issue)}
                      >
                        <span className="issue-key-tag">{getIssueKey(issue)}</span>
                        <span className="sprint-issue-title">{issue.title}</span>
                        {issue.estimate != null && (
                          <span className="points-pill">{issue.estimate} pts</span>
                        )}
                        <span className={`priority priority-${issue.priority.toLowerCase()}`}>
                          {issue.priority}
                        </span>
                        <span className={`status-badge status-${issue.status.toLowerCase().replace(' ', '-')}`}>
                          {issue.status}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
