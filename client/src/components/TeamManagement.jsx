import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  Ban,
  CheckCircle2,
  Copy,
  Eye,
  History,
  LoaderCircle,
  Lock,
  Mail,
  RefreshCw,
  Search,
  Send,
  Shield,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  Webhook,
  X,
} from 'lucide-react'
import {
  createInvite,
  fetchAuditLogs,
  fetchIntegrationSettings,
  fetchInvites,
  fetchTeamMembers,
  revokeInvite,
  sendTestWebhook,
  updateIntegrationSettings,
  updateTeamMemberRole,
} from '../services/issues'
import { formatDate, formatRelative, getErrorMessage, getInitials } from '../utils/issues'

const ROLE_OPTIONS = ['Admin', 'Member', 'Viewer']

const ROLE_DESCRIPTIONS = {
  Admin: 'Full access, including team role administration, invites, audit logs, and integrations.',
  Member: 'Can create, update, comment on, and manage issues, sprints, and projects.',
  Viewer: 'Read-only access to browse issues, boards, sprints, and dashboards without modifying data.',
}

function getRoleBadgeClass(role) {
  if (role === 'Admin') return 'role-badge role-admin'
  if (role === 'Viewer') return 'role-badge role-viewer'
  return 'role-badge role-member'
}

export function TeamManagement({ currentUser, onMembersChanged }) {
  const [activeTab, setActiveTab] = useState('members') // members | invites | audit | integrations

  // Members state
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [pendingChange, setPendingChange] = useState(null)
  const [updatingId, setUpdatingId] = useState('')

  // Invites state
  const [invites, setInvites] = useState([])
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('Member')
  const [inviteTitle, setInviteTitle] = useState('Developer')
  const [creatingInvite, setCreatingInvite] = useState(false)
  const [latestInviteUrl, setLatestInviteUrl] = useState('')

  // Audit state
  const [auditLogs, setAuditLogs] = useState([])
  const [auditFilter, setAuditFilter] = useState('')
  const [auditLoading, setAuditLoading] = useState(false)

  // Integrations state
  const [settings, setSettings] = useState({
    workspaceName: 'DevTrack Workspace',
    webhookEnabled: false,
    webhookUrl: '',
    githubAutoResolve: true,
  })
  const [savingSettings, setSavingSettings] = useState(false)
  const [testingWebhook, setTestingWebhook] = useState(false)

  const [feedback, setFeedback] = useState(null)

  useEffect(() => {
    let active = true
    Promise.all([
      fetchTeamMembers(),
      fetchInvites().catch(() => []),
      fetchIntegrationSettings().catch(() => null),
    ])
      .then(([users, inviteItems, integrationSettings]) => {
        if (!active) return
        setMembers(Array.isArray(users) ? users : [])
        setInvites(Array.isArray(inviteItems) ? inviteItems : [])
        if (integrationSettings) setSettings(integrationSettings)
        setLoadError('')
      })
      .catch((error) => {
        if (!active) return
        setLoadError(getErrorMessage(error))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (activeTab !== 'audit') return
    let active = true
    fetchAuditLogs(auditFilter ? { targetType: auditFilter, limit: 100 } : { limit: 100 })
      .then((logs) => {
        if (active) setAuditLogs(Array.isArray(logs) ? logs : [])
      })
      .catch((error) => {
        if (active) setFeedback({ type: 'error', text: getErrorMessage(error) })
      })
      .finally(() => {
        if (active) setAuditLoading(false)
      })
    return () => {
      active = false
    }
  }, [activeTab, auditFilter])

  useEffect(() => {
    if (!pendingChange) return
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !updatingId) {
        setPendingChange(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [pendingChange, updatingId])

  async function refreshMembers() {
    setLoading(true)
    setLoadError('')
    try {
      const [users, inviteItems] = await Promise.all([
        fetchTeamMembers(),
        fetchInvites().catch(() => []),
      ])
      setMembers(Array.isArray(users) ? users : [])
      setInvites(Array.isArray(inviteItems) ? inviteItems : [])
    } catch (error) {
      setLoadError(getErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }

  async function refreshAudit() {
    setAuditLoading(true)
    try {
      const logs = await fetchAuditLogs(auditFilter ? { targetType: auditFilter, limit: 100 } : { limit: 100 })
      setAuditLogs(Array.isArray(logs) ? logs : [])
    } catch (error) {
      setFeedback({ type: 'error', text: getErrorMessage(error) })
    } finally {
      setAuditLoading(false)
    }
  }

  const counts = useMemo(
    () => ({
      total: members.length,
      admins: members.filter((m) => m.role === 'Admin').length,
      members: members.filter((m) => m.role === 'Member').length,
      viewers: members.filter((m) => m.role === 'Viewer').length,
      pendingInvites: invites.filter((i) => i.status === 'pending').length,
    }),
    [members, invites],
  )

  const filteredMembers = useMemo(() => {
    const term = search.trim().toLowerCase()
    return members.filter((member) => {
      const matchesRole = !roleFilter || member.role === roleFilter
      const matchesSearch =
        !term ||
        (member.name || '').toLowerCase().includes(term) ||
        (member.email || '').toLowerCase().includes(term) ||
        (member.title || '').toLowerCase().includes(term)
      return matchesRole && matchesSearch
    })
  }, [members, search, roleFilter])

  const hasFilters = Boolean(search || roleFilter)

  function handleRoleSelect(member, nextRole) {
    if (!nextRole || nextRole === member.role) return
    if (String(member._id) === String(currentUser?._id) && nextRole !== 'Admin') {
      setFeedback({
        type: 'error',
        text: 'You cannot remove your own Admin access. Ask another Admin to update your role.',
      })
      return
    }
    setFeedback(null)
    setPendingChange({ member, nextRole })
  }

  async function confirmRoleChange() {
    if (!pendingChange) return
    const { member, nextRole } = pendingChange
    setUpdatingId(member._id)
    try {
      const updated = await updateTeamMemberRole(member._id, nextRole)
      setMembers((current) => current.map((item) => (item._id === updated._id ? updated : item)))
      setPendingChange(null)
      setFeedback({
        type: 'success',
        text: `Updated ${updated.name}'s role from ${member.role} to ${updated.role}.`,
      })
      onMembersChanged?.(updated)
    } catch (error) {
      setPendingChange(null)
      setFeedback({ type: 'error', text: getErrorMessage(error) })
    } finally {
      setUpdatingId('')
    }
  }

  async function handleCreateInvite(event) {
    event.preventDefault()
    if (!inviteEmail.trim()) return
    setCreatingInvite(true)
    setFeedback(null)
    try {
      const result = await createInvite({
        email: inviteEmail.trim(),
        role: inviteRole,
        title: inviteTitle.trim() || 'Developer',
      })
      setInvites((prev) => [result.invite, ...prev.filter((i) => i.email !== result.invite.email || i.status !== 'pending')])
      setLatestInviteUrl(result.inviteUrl)
      setInviteEmail('')
      setFeedback({ type: 'success', text: `Invite created for ${result.invite.email} (${result.invite.role}).` })
    } catch (error) {
      setFeedback({ type: 'error', text: getErrorMessage(error) })
    } finally {
      setCreatingInvite(false)
    }
  }

  async function handleRevokeInvite(invite) {
    try {
      const updated = await revokeInvite(invite._id)
      setInvites((prev) => prev.map((item) => (item._id === updated._id ? updated : item)))
      setFeedback({ type: 'success', text: `Revoked invite for ${invite.email}.` })
    } catch (error) {
      setFeedback({ type: 'error', text: getErrorMessage(error) })
    }
  }

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text)
      setFeedback({ type: 'success', text: `${label} copied to clipboard.` })
    } catch {
      setFeedback({ type: 'error', text: 'Could not copy automatically. Please copy it manually.' })
    }
  }

  async function handleSaveSettings(event) {
    event.preventDefault()
    setSavingSettings(true)
    setFeedback(null)
    try {
      const saved = await updateIntegrationSettings(settings)
      setSettings(saved)
      setFeedback({ type: 'success', text: 'Integration settings saved.' })
    } catch (error) {
      setFeedback({ type: 'error', text: getErrorMessage(error) })
    } finally {
      setSavingSettings(false)
    }
  }

  async function handleTestWebhook() {
    setTestingWebhook(true)
    setFeedback(null)
    try {
      const result = await sendTestWebhook()
      setFeedback(
        result.delivered
          ? { type: 'success', text: 'Test webhook delivered successfully.' }
          : { type: 'error', text: 'Webhook could not be delivered. Check the URL and ensure webhooks are enabled.' },
      )
    } catch (error) {
      setFeedback({ type: 'error', text: getErrorMessage(error) })
    } finally {
      setTestingWebhook(false)
    }
  }

  const githubWebhookUrl = `${window.location.origin}/api/integrations/github`

  return (
    <div className="team-page">
      <div className="metrics">
        <div className="metric-card">
          <div className="metric-top">
            <span>Total members</span>
            <span className="metric-icon purple"><Users size={16} /></span>
          </div>
          <strong>{counts.total}</strong>
          <small>{counts.pendingInvites} pending invites</small>
        </div>
        <div className="metric-card">
          <div className="metric-top">
            <span>Admins</span>
            <span className="metric-icon blue"><ShieldCheck size={16} /></span>
          </div>
          <strong>{counts.admins}</strong>
          <small>Full workspace access</small>
        </div>
        <div className="metric-card">
          <div className="metric-top">
            <span>Members</span>
            <span className="metric-icon green"><UserCheck size={16} /></span>
          </div>
          <strong>{counts.members}</strong>
          <small>Standard read &amp; write</small>
        </div>
        <div className="metric-card">
          <div className="metric-top">
            <span>Viewers</span>
            <span className="metric-icon amber"><Eye size={16} /></span>
          </div>
          <strong>{counts.viewers}</strong>
          <small>Read-only access</small>
        </div>
      </div>

      <div className="admin-tabs" role="tablist" aria-label="Administration sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'members'}
          className={activeTab === 'members' ? 'drawer-tab active' : 'drawer-tab'}
          onClick={() => setActiveTab('members')}
        >
          <Users size={14} /> Members <span>{counts.total}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'invites'}
          className={activeTab === 'invites' ? 'drawer-tab active' : 'drawer-tab'}
          onClick={() => setActiveTab('invites')}
        >
          <UserPlus size={14} /> Invites <span>{counts.pendingInvites}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'audit'}
          className={activeTab === 'audit' ? 'drawer-tab active' : 'drawer-tab'}
          onClick={() => {
            setAuditLoading(true)
            setActiveTab('audit')
          }}
        >
          <History size={14} /> Audit log
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'integrations'}
          className={activeTab === 'integrations' ? 'drawer-tab active' : 'drawer-tab'}
          onClick={() => setActiveTab('integrations')}
        >
          <Webhook size={14} /> Integrations
        </button>
      </div>

      {feedback && (
        <div className={`notice notice-${feedback.type}`} role="status">
          {feedback.type === 'success' ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
          <span>{feedback.text}</span>
          <button
            className="notice-close"
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {activeTab === 'members' && (
        <>
          <section className="panel issues-panel">
            <div className="filter-toolbar">
              <label className="search-field">
                <Search size={17} />
                <input
                  aria-label="Search team members"
                  placeholder="Search by name, email, or title…"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
              <label className="filter-field">
                <span>Role</span>
                <select
                  aria-label="Filter by role"
                  value={roleFilter}
                  onChange={(event) => setRoleFilter(event.target.value)}
                >
                  <option value="">All roles</option>
                  {ROLE_OPTIONS.map((role) => (
                    <option key={role} value={role}>{role}</option>
                  ))}
                </select>
              </label>
              {hasFilters && (
                <button
                  type="button"
                  className="clear-filters"
                  onClick={() => {
                    setSearch('')
                    setRoleFilter('')
                  }}
                >
                  <X size={14} /> Clear
                </button>
              )}
              <button
                type="button"
                className="button button-quiet btn-xs"
                onClick={refreshMembers}
                disabled={loading}
                aria-label="Refresh team members"
              >
                <RefreshCw size={13} className={loading ? 'spin' : undefined} />
                <span>Refresh</span>
              </button>
            </div>

            {loading ? (
              <div className="loading-state">
                <LoaderCircle className="spin" size={21} /> Loading team members…
              </div>
            ) : loadError ? (
              <div className="connection-error">
                <p>{loadError}</p>
                <button type="button" className="button button-quiet" onClick={refreshMembers}>
                  Try again
                </button>
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon"><Users size={20} /></span>
                <h3>{hasFilters ? 'No matching team members' : 'No team members found'}</h3>
                <p>{hasFilters ? 'Try clearing your search or role filter.' : 'Registered accounts will appear here automatically.'}</p>
              </div>
            ) : (
              <>
                <div className="table-summary">
                  <span>{`${filteredMembers.length} ${filteredMembers.length === 1 ? 'member' : 'members'}`}</span>
                  {hasFilters && <span className="filtered-badge">Filtered view</span>}
                </div>
                <div className="table-scroll">
                  <table className="issue-table team-table">
                    <thead>
                      <tr>
                        <th>Member</th>
                        <th>Email</th>
                        <th>Title</th>
                        <th>Current role</th>
                        <th>Registered</th>
                        <th>Manage role</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredMembers.map((member) => {
                        const isSelf = String(member._id) === String(currentUser?._id)
                        const isUpdating = updatingId === member._id
                        return (
                          <tr key={member._id} className={isSelf ? 'team-row-self' : undefined}>
                            <td data-label="Member">
                              <div className="team-member-cell">
                                <span
                                  className="mini-avatar team-avatar"
                                  style={member.avatarColor ? { background: member.avatarColor, color: '#fff' } : undefined}
                                >
                                  {getInitials(member.name)}
                                </span>
                                <div className="team-member-name">
                                  <strong>{member.name}</strong>
                                  {isSelf && <span className="self-pill">You</span>}
                                </div>
                              </div>
                            </td>
                            <td data-label="Email" className="team-email-cell">{member.email || '—'}</td>
                            <td data-label="Title">{member.title || 'Developer'}</td>
                            <td data-label="Current role">
                              <span className={getRoleBadgeClass(member.role)}>
                                {member.role === 'Admin' ? <Shield size={11} /> : member.role === 'Viewer' ? <Eye size={11} /> : <UserCheck size={11} />}
                                {member.role}
                              </span>
                            </td>
                            <td data-label="Registered" className="date-cell">{formatDate(member.createdAt)}</td>
                            <td data-label="Manage role">
                              <div className="role-control-cell">
                                {isUpdating ? (
                                  <span className="role-saving">
                                    <LoaderCircle className="spin" size={14} /> Updating…
                                  </span>
                                ) : (
                                  <>
                                    <select
                                      className="role-select"
                                      aria-label={`Change role for ${member.name}`}
                                      value={member.role}
                                      disabled={isSelf || Boolean(updatingId)}
                                      title={isSelf ? 'You cannot remove your own Admin access.' : `Change role for ${member.name}`}
                                      onChange={(event) => handleRoleSelect(member, event.target.value)}
                                    >
                                      {ROLE_OPTIONS.map((role) => (
                                        <option key={role} value={role}>{role}</option>
                                      ))}
                                    </select>
                                    {isSelf && (
                                      <span className="role-lock-note" title="You cannot remove your own Admin access.">
                                        <Lock size={12} /> Protected
                                      </span>
                                    )}
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          <div className="role-guide panel">
            <div className="panel-heading compact">
              <div>
                <h2>Role permissions</h2>
                <p>Access rules are enforced on the server for every protected request.</p>
              </div>
            </div>
            <div className="role-guide-grid">
              {ROLE_OPTIONS.map((role) => (
                <div key={role} className="role-guide-item">
                  <span className={getRoleBadgeClass(role)}>
                    {role === 'Admin' ? <Shield size={11} /> : role === 'Viewer' ? <Eye size={11} /> : <UserCheck size={11} />}
                    {role}
                  </span>
                  <p>{ROLE_DESCRIPTIONS[role]}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {activeTab === 'invites' && (
        <div className="admin-stack">
          <section className="panel admin-card">
            <div className="panel-heading compact">
              <div>
                <h2>Invite a team member</h2>
                <p>Generate a one-time invite link with a pre-assigned role (expires in 7 days).</p>
              </div>
            </div>
            <form className="invite-form" onSubmit={handleCreateInvite}>
              <label>
                Email address
                <input
                  type="email"
                  required
                  placeholder="teammate@company.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
              </label>
              <label>
                Role
                <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}>
                  {ROLE_OPTIONS.map((role) => (
                    <option key={role} value={role}>{role}</option>
                  ))}
                </select>
              </label>
              <label>
                Display title
                <input
                  maxLength={60}
                  placeholder="e.g. QA Engineer"
                  value={inviteTitle}
                  onChange={(e) => setInviteTitle(e.target.value)}
                />
              </label>
              <button type="submit" className="button button-primary" disabled={creatingInvite}>
                {creatingInvite ? <LoaderCircle className="spin" size={14} /> : <Mail size={14} />}
                Create invite
              </button>
            </form>

            {latestInviteUrl && (
              <div className="invite-link-box">
                <div>
                  <small>One-time invite link (copy and share now — stored hashed in DB):</small>
                  <code>{latestInviteUrl}</code>
                </div>
                <button
                  type="button"
                  className="button button-quiet btn-xs"
                  onClick={() => copyText(latestInviteUrl, 'Invite link')}
                >
                  <Copy size={13} /> Copy
                </button>
              </div>
            )}
          </section>

          <section className="panel issues-panel">
            <div className="panel-heading compact">
              <div>
                <h2>Sent invitations</h2>
                <p>Track pending, accepted, expired, and revoked team invites.</p>
              </div>
            </div>
            {invites.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon"><Mail size={20} /></span>
                <h3>No invitations yet</h3>
                <p>Invite teammates above to onboard them with the right role from day one.</p>
              </div>
            ) : (
              <div className="table-scroll">
                <table className="issue-table team-table">
                  <thead>
                    <tr>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Title</th>
                      <th>Status</th>
                      <th>Invited by</th>
                      <th>Expires</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {invites.map((invite) => (
                      <tr key={invite._id}>
                        <td data-label="Email" className="team-email-cell">{invite.email}</td>
                        <td data-label="Role"><span className={getRoleBadgeClass(invite.role)}>{invite.role}</span></td>
                        <td data-label="Title">{invite.title}</td>
                        <td data-label="Status">
                          <span className={`invite-status invite-${invite.status}`}>{invite.status}</span>
                        </td>
                        <td data-label="Invited by">{invite.invitedByName}</td>
                        <td data-label="Expires" className="date-cell">{formatDate(invite.expiresAt)}</td>
                        <td data-label="Action">
                          {invite.status === 'pending' && (
                            <button
                              type="button"
                              className="button button-danger-quiet btn-xs"
                              onClick={() => handleRevokeInvite(invite)}
                            >
                              <Ban size={12} /> Revoke
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === 'audit' && (
        <section className="panel issues-panel">
          <div className="filter-toolbar">
            <label className="filter-field">
              <span>Event type</span>
              <select
                value={auditFilter}
                onChange={(e) => {
                  setAuditLoading(true)
                  setAuditFilter(e.target.value)
                }}
              >
                <option value="">All events</option>
                <option value="user">Users &amp; roles</option>
                <option value="invite">Invites</option>
                <option value="project">Projects</option>
                <option value="issue">Issues</option>
                <option value="sprint">Sprints</option>
                <option value="integration">Integrations</option>
              </select>
            </label>
            <div className="action-spacer" />
            <button type="button" className="button button-quiet btn-xs" onClick={refreshAudit} disabled={auditLoading}>
              <RefreshCw size={13} className={auditLoading ? 'spin' : undefined} />
              <span>Refresh</span>
            </button>
          </div>

          {auditLoading ? (
            <div className="loading-state">
              <LoaderCircle className="spin" size={20} /> Loading audit log…
            </div>
          ) : auditLogs.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon"><History size={20} /></span>
              <h3>No audit events recorded</h3>
              <p>Security and workspace actions (role changes, invites, deletions) appear here.</p>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="issue-table team-table">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Actor</th>
                    <th>Action</th>
                    <th>Summary</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log._id}>
                      <td data-label="When" className="date-cell">{formatRelative(log.createdAt)}</td>
                      <td data-label="Actor"><strong>{log.actor}</strong></td>
                      <td data-label="Action"><code className="audit-action-code">{log.action}</code></td>
                      <td data-label="Summary">{log.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeTab === 'integrations' && (
        <div className="admin-stack">
          <section className="panel admin-card">
            <div className="panel-heading compact">
              <div>
                <h2>Slack / Teams / Discord webhook</h2>
                <p>Receive automated alerts on high-priority bugs, role changes, and PR auto-resolutions.</p>
              </div>
            </div>
            <form className="issue-form admin-form" onSubmit={handleSaveSettings}>
              <label>
                Workspace name
                <input
                  maxLength={80}
                  value={settings.workspaceName}
                  onChange={(e) => setSettings({ ...settings, workspaceName: e.target.value })}
                />
              </label>
              <label>
                Outbound webhook URL
                <input
                  type="url"
                  placeholder="https://hooks.slack.com/services/..."
                  value={settings.webhookUrl}
                  onChange={(e) => setSettings({ ...settings, webhookUrl: e.target.value })}
                />
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={settings.webhookEnabled}
                  onChange={(e) => setSettings({ ...settings, webhookEnabled: e.target.checked })}
                />
                <span>Enable outbound webhook delivery</span>
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={settings.githubAutoResolve}
                  onChange={(e) => setSettings({ ...settings, githubAutoResolve: e.target.checked })}
                />
                <span>Auto-move issues when linked GitHub PRs open or merge</span>
              </label>
              <div className="modal-actions">
                <button
                  type="button"
                  className="button button-quiet"
                  disabled={testingWebhook || !settings.webhookUrl}
                  onClick={handleTestWebhook}
                >
                  {testingWebhook ? <LoaderCircle className="spin" size={14} /> : <Send size={14} />}
                  Send test event
                </button>
                <div className="action-spacer" />
                <button type="submit" className="button button-primary" disabled={savingSettings}>
                  {savingSettings && <LoaderCircle className="spin" size={14} />}
                  Save settings
                </button>
              </div>
            </form>
          </section>

          <section className="panel admin-card">
            <div className="panel-heading compact">
              <div>
                <h2>GitHub Pull Request webhook</h2>
                <p>Configure this endpoint in GitHub → Settings → Webhooks to auto-link PRs using issue keys like <code>WEB-1</code>.</p>
              </div>
            </div>
            <div className="invite-link-box">
              <div>
                <small>POST endpoint (set optional <code>GITHUB_WEBHOOK_SECRET</code> in <code>server/.env</code> for HMAC-SHA256 verification):</small>
                <code>{githubWebhookUrl}</code>
              </div>
              <button
                type="button"
                className="button button-quiet btn-xs"
                onClick={() => copyText(githubWebhookUrl, 'Webhook URL')}
              >
                <Copy size={13} /> Copy
              </button>
            </div>
          </section>
        </div>
      )}

      {pendingChange && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => event.target === event.currentTarget && !updatingId && setPendingChange(null)}
        >
          <section className="modal role-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="role-confirm-title">
            <div className="modal-header">
              <div>
                <span className="eyebrow">CONFIRM ROLE CHANGE</span>
                <h2 id="role-confirm-title">Update access for {pendingChange.member.name}?</h2>
              </div>
              <button
                type="button"
                className="icon-button"
                aria-label="Cancel role change"
                disabled={Boolean(updatingId)}
                onClick={() => setPendingChange(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="role-confirm-body">
              <div className="role-change-preview">
                <span className={getRoleBadgeClass(pendingChange.member.role)}>{pendingChange.member.role}</span>
                <ArrowRight size={15} />
                <span className={getRoleBadgeClass(pendingChange.nextRole)}>{pendingChange.nextRole}</span>
              </div>
              <p className="role-confirm-desc">
                <strong>{pendingChange.member.name}</strong> ({pendingChange.member.email}) will immediately receive{' '}
                <strong>{pendingChange.nextRole}</strong> permissions: {ROLE_DESCRIPTIONS[pendingChange.nextRole]}
              </p>
              {pendingChange.nextRole === 'Admin' && (
                <div className="notice notice-warning">
                  <ShieldCheck size={16} />
                  <span>Admins can view all member emails, invite users, read audit logs, and change roles.</span>
                </div>
              )}
              <div className="modal-actions">
                <button
                  type="button"
                  className="button button-quiet"
                  disabled={Boolean(updatingId)}
                  onClick={() => setPendingChange(null)}
                >
                  Cancel
                </button>
                <div className="action-spacer" />
                <button
                  type="button"
                  className="button button-primary"
                  disabled={Boolean(updatingId)}
                  onClick={confirmRoleChange}
                >
                  {updatingId && <LoaderCircle className="spin" size={14} />}
                  Confirm change
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
