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
