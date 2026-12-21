import axios from 'axios'

const TOKEN_KEY = 'devtrack_auth_token'

const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || '/api'}`.replace(/\/$/, ''),
})

api.interceptors.request.use((config) => {
  try {
    const token = window.localStorage.getItem(TOKEN_KEY)
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
  } catch {
    // ignore storage errors
  }
  return config
})

export function getStoredToken() {
  try {
    return window.localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setStoredToken(token) {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token)
    else window.localStorage.removeItem(TOKEN_KEY)
  } catch {
    // ignore storage errors
  }
}

// Auth
export async function registerAccount(payload) {
  const { data } = await api.post('/auth/register', payload)
  return data
}

export async function loginAccount(payload) {
  const { data } = await api.post('/auth/login', payload)
  return data
}

export async function fetchMe() {
  const { data } = await api.get('/auth/me')
  return data.user
}

export async function fetchTeamMembers() {
  const { data } = await api.get('/auth/team')
  return data.users
}

export async function updateTeamMemberRole(id, role) {
  const { data } = await api.patch(`/auth/team/${id}/role`, { role })
  return data.user
}

// Invites
export async function fetchInvites() {
  const { data } = await api.get('/auth/invites')
  return data.invites
}

export async function createInvite(payload) {
  const { data } = await api.post('/auth/invites', payload)
  return data
}

export async function revokeInvite(id) {
  const { data } = await api.delete(`/auth/invites/${id}`)
  return data.invite
}

export async function acceptInvite(payload) {
  const { data } = await api.post('/auth/accept-invite', payload)
  return data
}

// Audit Logs (Admin)
export async function fetchAuditLogs(params = {}) {
  const { data } = await api.get('/audit', { params })
  return data.logs
}

// Integrations (Admin)
export async function fetchIntegrationSettings() {
  const { data } = await api.get('/integrations/settings')
  return data.settings
}

export async function updateIntegrationSettings(payload) {
  const { data } = await api.patch('/integrations/settings', payload)
  return data.settings
}

export async function sendTestWebhook() {
  const { data } = await api.post('/integrations/test-webhook')
  return data
}

// Sprints
export async function getSprints(params = {}) {
  const { data } = await api.get('/sprints', { params })
  return data.sprints
}

export async function createSprint(payload) {
  const { data } = await api.post('/sprints', payload)
  return data.sprint
}

export async function updateSprint(id, changes) {
  const { data } = await api.patch(`/sprints/${id}`, changes)
  return data.sprint
}

export async function deleteSprint(id) {
  await api.delete(`/sprints/${id}`)
}

// Projects
export async function getProjects() {
  const { data } = await api.get('/projects')
  return data.projects
}

export async function createProject(payload) {
  const { data } = await api.post('/projects', payload)
  return data.project
}

export async function deleteProject(id) {
  await api.delete(`/projects/${id}`)
}

// Notifications
export async function getNotifications(recipient) {
  const { data } = await api.get('/notifications', { params: { recipient } })
  return data
}

export async function markNotificationRead(id) {
  const { data } = await api.patch(`/notifications/${id}/read`)
  return data.notification
}

export async function markAllNotificationsRead(recipient) {
  await api.patch('/notifications/read-all', { recipient })
}

// Issues
export async function getIssues(params = {}) {
  const { data } = await api.get('/issues', { params })
  return data.issues
}

export async function getIssueStats(params = {}) {
  const { data } = await api.get('/issues/stats', { params })
  return data.stats
}

export async function getIssue(id) {
  const { data } = await api.get(`/issues/${id}`)
  return data.issue
}

export async function createIssue(issue) {
  const { data } = await api.post('/issues', issue)
  return data.issue
}

export async function updateIssue(id, changes) {
  const { data } = await api.patch(`/issues/${id}`, changes)
  return data.issue
}

export async function bulkUpdateIssues(payload) {
  const { data } = await api.post('/issues/bulk', payload)
  return data
}

export async function deleteIssue(id) {
  await api.delete(`/issues/${id}`)
}

export async function addComment(id, payload) {
  const { data } = await api.post(`/issues/${id}/comments`, payload)
  return data.issue
}

export async function deleteComment(id, commentId) {
  const { data } = await api.delete(`/issues/${id}/comments/${commentId}`)
  return data.issue
}

// Attachments & PR Links
export async function listAttachments(issueId) {
  const { data } = await api.get(`/issues/${issueId}/attachments`)
  return data.attachments
}

export async function uploadAttachment(issueId, payload) {
  const { data } = await api.post(`/issues/${issueId}/attachments`, payload)
  return data.attachment
}

export async function deleteAttachment(issueId, attachmentId) {
  await api.delete(`/issues/${issueId}/attachments/${attachmentId}`)
}

export function getAttachmentUrl(issueId, attachmentId) {
  const base = `${import.meta.env.VITE_API_URL || '/api'}`.replace(/\/$/, '')
  return `${base}/issues/${issueId}/attachments/${attachmentId}`
}

export async function addPrLink(issueId, payload) {
  const { data } = await api.post(`/issues/${issueId}/pr-links`, payload)
  return data.issue
}

export async function deletePrLink(issueId, linkId) {
  const { data } = await api.delete(`/issues/${issueId}/pr-links/${linkId}`)
  return data.issue
}
