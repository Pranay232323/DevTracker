import { useState } from 'react'
import { Bug, LoaderCircle, LogIn, MailCheck, UserPlus, X } from 'lucide-react'
import { acceptInvite, loginAccount, registerAccount } from '../services/issues'
import { getErrorMessage } from '../utils/issues'

export function AuthModal({ initialInviteToken = '', onAuthenticated, onClose }) {
  const [mode, setMode] = useState(initialInviteToken ? 'invite' : 'login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [title, setTitle] = useState('Developer')
  const [inviteToken, setInviteToken] = useState(initialInviteToken)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      let result
      if (mode === 'login') {
        result = await loginAccount({ email, password })
      } else if (mode === 'invite') {
        result = await acceptInvite({ token: inviteToken, name, password })
      } else {
        result = await registerAccount({ name, email, password, title })
      }
      onAuthenticated(result.token, result.user)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.target === event.currentTarget && onClose?.()}
    >
      <section className="modal auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <div className="modal-header">
          <div className="auth-brand-row">
            <span className="brand-mark"><Bug size={18} /></span>
            <div>
              <span className="eyebrow">DEVTRACK ACCOUNT</span>
              <h2 id="auth-title">
                {mode === 'login' ? 'Sign in to your team' : mode === 'invite' ? 'Accept your invite' : 'Create your account'}
              </h2>
            </div>
          </div>
          {onClose && (
            <button className="icon-button" onClick={onClose} type="button" aria-label="Close">
              <X size={18} />
            </button>
          )}
        </div>

        <div className="auth-tabs auth-tabs-3">
          <button
            type="button"
            className={mode === 'login' ? 'auth-tab active' : 'auth-tab'}
            onClick={() => { setMode('login'); setError('') }}
          >
            <LogIn size={14} /> Sign in
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'auth-tab active' : 'auth-tab'}
            onClick={() => { setMode('register'); setError('') }}
          >
            <UserPlus size={14} /> Register
          </button>
          <button
            type="button"
            className={mode === 'invite' ? 'auth-tab active' : 'auth-tab'}
            onClick={() => { setMode('invite'); setError('') }}
          >
            <MailCheck size={14} /> Invite
          </button>
        </div>

        {error && <div className="notice notice-error auth-error">{error}</div>}

        <form className="issue-form" onSubmit={handleSubmit}>
          {mode === 'invite' && (
            <label>
              Invite token <span className="required">*</span>
              <input
                required
                placeholder="Paste the invite token from your Admin"
                value={inviteToken}
                onChange={(e) => setInviteToken(e.target.value)}
              />
            </label>
          )}

          {(mode === 'register' || mode === 'invite') && (
            <div className={mode === 'register' ? 'form-grid' : undefined}>
              <label>
                Full name <span className="required">*</span>
                <input
                  required
                  maxLength={60}
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              {mode === 'register' && (
                <label>
                  Role / Title
                  <input
                    maxLength={60}
                    placeholder="e.g. QA Engineer"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </label>
              )}
            </div>
          )}

          {mode !== 'invite' && (
            <label>
              Email <span className="required">*</span>
              <input
                type="email"
                required
                autoFocus
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
          )}

          <label>
            Password <span className="required">*</span>
            <input
              type="password"
              required
              minLength={6}
              placeholder="Minimum 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

          {mode === 'login' && (
            <p className="auth-hint">
              Seeded demo account: <strong>pranay@devtrack.dev</strong> / <strong>password123</strong>
            </p>
          )}

          <div className="modal-actions">
            {onClose && (
              <button type="button" className="button button-quiet" onClick={onClose}>
                Continue as guest
              </button>
            )}
            <div className="action-spacer" />
            <button type="submit" className="button button-primary" disabled={submitting}>
              {submitting && <LoaderCircle className="spin" size={15} />}
              {mode === 'login' ? 'Sign in' : mode === 'invite' ? 'Join workspace' : 'Create account'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
