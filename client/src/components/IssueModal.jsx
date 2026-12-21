import { useState } from 'react'
import { LoaderCircle, Plus, X } from 'lucide-react'
import { ENVIRONMENTS, PRIORITIES, STATUSES, TYPES } from '../utils/issues'

export function IssueModal({
  mode,
  draft,
  setDraft,
  team,
  projects = [],
  sprints = [],
  onClose,
  onSubmit,
  saving,
}) {
  const [labelInput, setLabelInput] = useState('')
  const isCreate = mode === 'create'

  function addLabel() {
    const cleaned = labelInput.trim().toLowerCase().slice(0, 24)
    if (!cleaned) return
    const current = draft.labels || []
    if (!current.includes(cleaned) && current.length < 8) {
      setDraft({ ...draft, labels: [...current, cleaned] })
    }
    setLabelInput('')
  }

  function removeLabel(label) {
    setDraft({ ...draft, labels: (draft.labels || []).filter((item) => item !== label) })
  }

  function handleLabelKeyDown(event) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      addLabel()
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section aria-labelledby="modal-title" aria-modal="true" className="modal modal-wide" role="dialog">
        <div className="modal-header">
          <div>
            <span className="eyebrow">{isCreate ? 'NEW ISSUE' : 'EDIT ISSUE'}</span>
            <h2 id="modal-title">{isCreate ? 'Report a new issue' : 'Update issue details'}</h2>
          </div>
          <button className="icon-button" onClick={onClose} type="button" aria-label="Close dialog">
            <X size={19} />
          </button>
        </div>

        <form className="issue-form" onSubmit={onSubmit}>
          <label>
            Title <span className="required">*</span>
            <input
              autoFocus
              maxLength={120}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              placeholder="e.g., Login button does not respond on Safari"
              required
              value={draft.title}
            />
          </label>

          <label>
            Description <span className="required">*</span>
            <textarea
              maxLength={5000}
              onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              placeholder="Describe the problem, expected behavior, and impact..."
              required
              rows={4}
              value={draft.description}
            />
          </label>

          <div className="form-grid-3">
            <label>
              Project
              <select
                onChange={(event) => setDraft({ ...draft, project: event.target.value })}
                value={draft.project || ''}
              >
                <option value="">No project</option>
                {projects.map((proj) => (
                  <option key={proj._id} value={proj._id}>{proj.key} — {proj.name}</option>
                ))}
              </select>
            </label>
            <label>
              Type
              <select
                onChange={(event) => setDraft({ ...draft, type: event.target.value })}
                value={draft.type}
              >
                {TYPES.map((type) => <option key={type}>{type}</option>)}
              </select>
            </label>
            <label>
              Priority
              <select
                onChange={(event) => setDraft({ ...draft, priority: event.target.value })}
                value={draft.priority}
              >
                {PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}
              </select>
            </label>
            <label>
              Status
              <select
                onChange={(event) => setDraft({ ...draft, status: event.target.value })}
                value={draft.status}
              >
                {STATUSES.map((status) => <option key={status}>{status}</option>)}
              </select>
            </label>
          </div>

          <div className="form-grid-3">
            <label>
              Assignee
              <select
                onChange={(event) => setDraft({ ...draft, assignee: event.target.value })}
                value={draft.assignee}
              >
                <option value="">Unassigned</option>
                {team.map((member) => <option key={member} value={member}>{member}</option>)}
                {draft.assignee && !team.includes(draft.assignee) && (
                  <option value={draft.assignee}>{draft.assignee}</option>
                )}
              </select>
            </label>
            <label>
              Environment
              <select
                onChange={(event) => setDraft({ ...draft, environment: event.target.value })}
                value={draft.environment}
              >
                {ENVIRONMENTS.map((env) => (
                  <option key={env || 'none'} value={env}>{env || 'Not specified'}</option>
                ))}
              </select>
            </label>
            <label>
              Due date
              <input
                type="date"
                value={draft.dueDate || ''}
                onChange={(event) => setDraft({ ...draft, dueDate: event.target.value })}
              />
            </label>
          </div>

          <div className="form-grid">
            <label>
              Sprint / Cycle
              <select
                value={draft.sprint || ''}
                onChange={(event) => setDraft({ ...draft, sprint: event.target.value })}
              >
                <option value="">Backlog (No sprint)</option>
                {sprints.map((sprint) => (
                  <option key={sprint._id} value={sprint._id}>
                    {sprint.name} ({sprint.status})
                  </option>
                ))}
              </select>
            </label>
            <label>
              Story points <span className="field-hint">(0–100)</span>
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                placeholder="e.g. 3"
                value={draft.estimate ?? ''}
                onChange={(event) => setDraft({ ...draft, estimate: event.target.value })}
              />
            </label>
          </div>

          <label>
            Labels <span className="field-hint">(up to 8, press Enter or comma to add)</span>
            <div className="label-editor">
              {(draft.labels || []).map((label) => (
                <span className="label-chip editable" key={label}>
                  {label}
                  <button
                    type="button"
                    aria-label={`Remove label ${label}`}
                    onClick={() => removeLabel(label)}
                  >
                    <X size={11} />
                  </button>
                </span>
              ))}
              {(draft.labels || []).length < 8 && (
                <div className="label-input-row">
                  <input
                    maxLength={24}
                    placeholder="auth, mobile, api..."
                    value={labelInput}
                    onChange={(event) => setLabelInput(event.target.value)}
                    onKeyDown={handleLabelKeyDown}
                  />
                  <button
                    type="button"
                    className="button button-quiet btn-xs"
                    onClick={addLabel}
                  >
                    <Plus size={12} /> Add
                  </button>
                </div>
              )}
            </div>
          </label>

          {draft.type === 'Bug' && (
            <label>
              Steps to reproduce <span className="field-hint">(optional, helps devs fix faster)</span>
              <textarea
                maxLength={3000}
                onChange={(event) => setDraft({ ...draft, stepsToReproduce: event.target.value })}
                placeholder={'1. Go to...\n2. Click on...\n3. Observe the error...'}
                rows={3}
                value={draft.stepsToReproduce || ''}
              />
            </label>
          )}

          <div className="modal-actions">
            <button className="button button-quiet" onClick={onClose} type="button">Cancel</button>
            <button className="button button-primary" disabled={saving} type="submit">
              {saving && <LoaderCircle className="spin" size={16} />}
              {isCreate ? 'Create issue' : 'Save changes'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
