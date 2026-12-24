// 03-кезең: 45 минуттық сабақ күйін сақтау (жеке жаттығу vs тірі сынып сессиясы бөлек сақталады)
// және құралдардан/зертханалардан дәл сол сабақ пен кезеңге оралу контексті (Web + Android Back).

const SESSIONS_KEY = 'ayala_class_sessions_v1'
const RETURN_KEY = 'ayala_lesson_return_ctx_v1'

function safeStorage(kind = 'local') {
  try {
    return kind === 'session' ? globalThis.sessionStorage : globalThis.localStorage
  } catch {
    return null
  }
}

export function contextKey(lessonId, mode = 'class', sessionId = 'practice') {
  const safeMode = mode === 'individual' ? 'individual' : 'class'
  const safeSess = String(sessionId || 'practice').trim() || 'practice'
  return `${lessonId}::${safeMode}::${safeSess}`
}

function readAllSessions() {
  const st = safeStorage('local')
  if (!st) return {}
  try {
    return JSON.parse(st.getItem(SESSIONS_KEY) || '{}') || {}
  } catch {
    return {}
  }
}

function writeAllSessions(all) {
  const st = safeStorage('local')
  if (!st) return
  try {
    const entries = Object.entries(all)
      .sort((a, b) => (b[1]?.updatedAt || 0) - (a[1]?.updatedAt || 0))
      .slice(0, 30)
    st.setItem(SESSIONS_KEY, JSON.stringify(Object.fromEntries(entries)))
  } catch {
    // Сақтау орны толы болса, тыныш өтеміз
  }
}

export function loadClassCheckpoint(lessonId, mode = 'class', sessionId = 'practice') {
  const all = readAllSessions()
  return all[contextKey(lessonId, mode, sessionId)] || null
}

export function saveClassCheckpoint(lessonId, mode = 'class', sessionId = 'practice', patch = {}) {
  const all = readAllSessions()
  const key = contextKey(lessonId, mode, sessionId)
  const prev = all[key] || {
    lessonId,
    mode,
    sessionId,
    stageIdx: 0,
    startedAt: Date.now(),
  }
  const next = {
    ...prev,
    ...patch,
    lessonId,
    mode,
    sessionId,
    updatedAt: Date.now(),
    savedLocally: true,
  }
  all[key] = next
  writeAllSessions(all)
  return next
}

export function clearClassCheckpoint(lessonId, mode = 'class', sessionId = 'practice') {
  const all = readAllSessions()
  delete all[contextKey(lessonId, mode, sessionId)]
  writeAllSessions(all)
}

export function listClassCheckpoints(lessonId) {
  const all = readAllSessions()
  return Object.values(all).filter(x => !lessonId || x.lessonId === lessonId)
}

// ---- Құрал/ойын/зертханадан сабаққа оралу контексті ----
export function setReturnContext(ctx) {
  if (!ctx?.lessonId || !ctx?.href) return
  const payload = JSON.stringify({
    lessonId: ctx.lessonId,
    title: ctx.title || '',
    mode: ctx.mode || 'class',
    sessionId: ctx.sessionId || 'practice',
    stageIdx: Number.isFinite(ctx.stageIdx) ? ctx.stageIdx : 0,
    stageLabel: ctx.stageLabel || '',
    href: ctx.href,
    at: Date.now(),
  })
  try { safeStorage('session')?.setItem(RETURN_KEY, payload) } catch { /* */ }
  try { safeStorage('local')?.setItem(RETURN_KEY, payload) } catch { /* */ }
  try { globalThis.dispatchEvent?.(new Event('ayala:return-ctx')) } catch { /* */ }
}

export function getReturnContext() {
  for (const kind of ['session', 'local']) {
    try {
      const raw = safeStorage(kind)?.getItem(RETURN_KEY)
      if (!raw) continue
      const parsed = JSON.parse(raw)
      if (parsed?.lessonId && parsed?.href && Date.now() - (parsed.at || 0) < 4 * 3600000) {
        return parsed
      }
    } catch { /* */ }
  }
  return null
}

export function clearReturnContext() {
  try { safeStorage('session')?.removeItem(RETURN_KEY) } catch { /* */ }
  try { safeStorage('local')?.removeItem(RETURN_KEY) } catch { /* */ }
  try { globalThis.dispatchEvent?.(new Event('ayala:return-ctx')) } catch { /* */ }
}

export function returnToLesson() {
  const ctx = getReturnContext()
  if (!ctx) return false
  clearReturnContext()
  if (typeof globalThis.location !== 'undefined') {
    const target = ctx.href.startsWith('#') ? ctx.href : '#' + ctx.href
    globalThis.location.hash = target.slice(1)
  }
  return true
}
