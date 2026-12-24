// 12-кезең: Жоба иесінің (Owner) AI/Медиа API клиенті.
// ҚАУІПСІЗДІК: ownerToken тек React жадында сақталады (localStorage/sessionStorage-ке ЕШҚАШАН жазылмайды!).

import { API_BASE } from './api'

async function reqOwner(path, { actor, ownerToken = '', body = null } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (actor) {
    headers['X-Ayala-Actor'] = encodeURIComponent(JSON.stringify({
      id: actor.id || 'user',
      name: actor.name || 'Пайдаланушы',
      role: actor.role || 'student',
      classId: actor.classId || '',
    }))
  }
  if (ownerToken) headers['X-Ayala-Owner-Token'] = ownerToken

  const r = await fetch(`${API_BASE}${path}`, {
    method: body ? 'POST' : 'GET',
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) {
    const err = new Error(data.error || `HTTP ${r.status}`)
    err.status = r.status
    err.code = data.code || 'API_ERROR'
    throw err
  }
  return data
}

export const ownerAuth = ({ actor, passphrase = '' }) =>
  reqOwner('/api/owner/auth', { actor, body: { passphrase } })

export const ownerOverview = ({ actor }) =>
  reqOwner('/api/owner/overview', { actor })

export const ownerConnectKey = ({ actor, ownerToken, providerType, environment, apiKey, enableVideo }) =>
  reqOwner('/api/owner/credential/connect', {
    actor,
    ownerToken,
    body: { providerType, environment, apiKey, enableVideo },
  })

export const ownerDisconnectKey = ({ actor, ownerToken }) =>
  reqOwner('/api/owner/credential/disconnect', { actor, ownerToken, body: {} })

export const ownerUpdateBudget = ({ actor, policy }) =>
  reqOwner('/api/owner/budget', { actor, body: { policy } })

export const ownerCreateJob = ({ actor, lessonId, durationSec, transcriptLines, idempotencyKey, isDemoWorkspace = false }) =>
  reqOwner('/api/owner/media/jobs', {
    actor,
    body: { lessonId, durationSec, transcriptLines, idempotencyKey, isDemoWorkspace },
  })

export const ownerRegenLine = ({ actor, jobId, lineIndex, newText }) =>
  reqOwner('/api/owner/media/regenerate-line', {
    actor,
    body: { jobId, lineIndex, newText },
  })

export const ownerCancelJob = ({ actor, jobId }) =>
  reqOwner('/api/owner/media/cancel', { actor, body: { jobId } })

export const ownerPublishJob = ({ actor, jobId }) =>
  reqOwner('/api/owner/media/publish', { actor, body: { jobId } })

export const fetchCachedLessonMedia = (lessonId) =>
  reqOwner(`/api/media/lesson?lessonId=${encodeURIComponent(lessonId)}`)
