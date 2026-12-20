import axios from 'axios'

const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || '/api'}`.replace(/\/$/, ''),
})

export async function getIssues() {
  const { data } = await api.get('/issues')
  return data.issues
}

export async function createIssue(issue) {
  const { data } = await api.post('/issues', issue)
  return data.issue
}

export async function updateIssue(id, changes) {
  const { data } = await api.patch(`/issues/${id}`, changes)
  return data.issue
}

export async function deleteIssue(id) {
  await api.delete(`/issues/${id}`)
}
