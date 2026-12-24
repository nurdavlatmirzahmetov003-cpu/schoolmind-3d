// 13-кезең: 4 рөлді оқшауланған ДЕМО API клиенті (/api/demo/*)
import { API_BASE } from './api.js'

async function reqDemo(path, body = null) {
  const r = await fetch(`${API_BASE}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) {
    const err = new Error(data.error || `HTTP ${r.status}`)
    err.status = r.status
    err.code = data.code || 'DEMO_API_ERROR'
    throw err
  }
  return data
}

export const fetchDemoState = ({ role = 'student', childId = 'stu-asel', ownerPreview = false } = {}) =>
  reqDemo(`/api/demo/state?role=${encodeURIComponent(role)}&childId=${encodeURIComponent(childId)}${ownerPreview ? '&ownerPreview=1' : ''}`)

export const postDemoStudentSubmit = (payload = {}) => reqDemo('/api/demo/student-submit', payload)
export const postDemoTeacherGrade = (payload = {}) => reqDemo('/api/demo/teacher-grade', payload)
export const postDemoParentPraise = (payload = {}) => reqDemo('/api/demo/parent-praise', payload)
export const postDemoAdminDraft = (payload = {}) => reqDemo('/api/demo/admin-draft', payload)
export const postDemoReset = () => reqDemo('/api/demo/reset', {})
