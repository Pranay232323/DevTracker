import { useState } from 'react'
import { LoaderCircle, X } from 'lucide-react'

const COLORS = ['#6256cf', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899']

export function ProjectModal({ onClose, onCreate, saving }) {
  const [name, setName] = useState('')
  const [key, setKey] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState(COLORS[0])

  function handleNameChange(value) {
    setName(value)
    if (!key) {
      const suggested = value
        .replace(/[^a-zA-Z0-9]/g, '')
        .toUpperCase()
        .slice(0, 3)
      if (suggested.length >= 2 && /^[A-Z]/.test(suggested)) {
        setKey(suggested)
      }
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    onCreate({
      name: name.trim(),
      key: key.trim().toUpperCase(),
      description: description.trim(),
      color,
    })
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="proj-modal-title">
        <div className="modal-header">
          <div>
            <span className="eyebrow">NEW PROJECT</span>
            <h2 id="proj-modal-title">Create a project workspace</h2>
          </div>
          <button className="icon-button" onClick={onClose} type="button" aria-label="Close">
            <X size={19} />
          </button>
        </div>

        <form className="issue-form" onSubmit={handleSubmit}>
          <label>
            Project name <span className="required">*</span>
            <input
              autoFocus
              required
              maxLength={80}
              placeholder="e.g., Payments Service"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
            />
          </label>

          <label>
            Issue key prefix <span className="required">*</span>
            <input
              required
              minLength={2}
              maxLength={6}
              pattern="[A-Za-z][A-Za-z0-9]{1,5}"
              placeholder="e.g., PAY (generates PAY-1, PAY-2...)"
              value={key}
              onChange={(e) => setKey(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
            />
          </label>

          <label>
            Description
            <textarea
              rows={2}
              maxLength={400}
              placeholder="Short summary of what this project covers."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>

          <div>
            <span className="color-picker-label">Project color</span>
            <div className="color-swatches">
              {COLORS.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  aria-label={`Select color ${swatch}`}
                  className={color === swatch ? 'color-swatch active' : 'color-swatch'}
                  style={{ background: swatch }}
                  onClick={() => setColor(swatch)}
                />
              ))}
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="button button-quiet" onClick={onClose}>Cancel</button>
            <button type="submit" className="button button-primary" disabled={saving || key.length < 2}>
              {saving && <LoaderCircle className="spin" size={15} />}
              Create project
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
