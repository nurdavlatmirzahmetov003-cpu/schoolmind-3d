// 07-кезең: Мектеп баға журналы API клиенті, CSV экспорты және басып шығаруға дайын есеп көмекшілері.
import { API_BASE, getToken } from './api'
import { buildActorFromProfile } from './liveApi'

function resolveActor(profile, roleOverride) {
  if (roleOverride === 'admin') {
    return { id: profile?.id || 'admin', name: profile?.name || 'Әкімші', role: 'admin' }
  }
  const base = buildActorFromProfile(profile)
  if (base) return base
  if (roleOverride === 'teacher') return { id: 'teacher-gulnaz', name: 'Гүлназ Серік', role: 'teacher' }
  if (roleOverride === 'parent') return { id: 'parent-gulmira', name: 'Гүлмира Қайратқызы', role: 'parent' }
  if (roleOverride === 'student') return { id: 'stu-asel', name: 'Әсел Нұрлан', role: 'student' }
  return null
}

function buildHeaders(profile, roleOverride, hasBody = false) {
  const tok = getToken()
  let adminTok = ''
  try { adminTok = sessionStorage.getItem('sezim_admin_token') || '' } catch { /* */ }
  const actor = resolveActor(profile, roleOverride)
  return {
    ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
    ...(roleOverride === 'admin' && adminTok ? { Authorization: 'Bearer ' + adminTok } : tok ? { Authorization: 'Bearer ' + tok } : {}),
    ...(actor ? { 'X-Ayala-Actor': encodeURIComponent(JSON.stringify(actor)) } : {}),
  }
}

export async function journalApi(path, body, { method, profile, roleOverride } = {}) {
  const res = await fetch(API_BASE + path, {
    method: method || (body ? 'POST' : 'GET'),
    headers: buildHeaders(profile, roleOverride, !!body),
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw Object.assign(new Error(data.error || `HTTP ${res.status}`), {
      status: res.status,
      code: data.code || '',
      currentVersion: data.currentVersion,
    })
  }
  return data
}

export async function downloadJournalCsv(params = {}, { profile, roleOverride, filename = 'ayala-baga-zhurnaly.csv' } = {}) {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v && v !== 'all'),
  ).toString()
  const res = await fetch(`${API_BASE}/api/journal/export${qs ? '?' + qs : ''}`, {
    headers: buildHeaders(profile, roleOverride, false),
  })
  if (!res.ok) throw new Error('Экспорт жасау мүмкін болмады')
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

export function openPrintableReport(report) {
  if (!report) return
  const esc = (s) => String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const rows = (report.academicResults || []).map(r => `
    <tr>
      <td><b>${esc(r.lessonCode)} · ${esc(r.lessonTitle)}</b><br><small>${esc(r.term)}</small></td>
      <td><b>${esc(r.score)}</b><br><small>${esc(r.breakdown)}</small></td>
      <td>${esc(r.feedback || '—')}</td>
      <td>${esc(r.publishedByName || '—')}<br><small>${r.publishedAt ? new Date(r.publishedAt).toLocaleString('kk-KZ') : '—'}</small></td>
      <td><code>${esc(r.receiptId || '—')}</code></td>
    </tr>
  `).join('')
  const mastery = (report.objectiveMastery || []).map(m => `
    <li><b>${esc(m.code)}</b> (${esc(m.lessonCode)}) — ${esc(m.statusLabel)}${m.percent !== null ? ` (${m.percent}%)` : ''}: ${esc(m.text)}</li>
  `).join('')
  const html = `<!doctype html><html lang="kk"><head><meta charset="utf-8" />
    <title>Оқу үлгерімі есебі — ${esc(report.studentName)}</title>
    <style>
      body { font-family: "Segoe UI", Arial, sans-serif; color: #17324D; margin: 28px; line-height: 1.5; }
      h1 { font-size: 22px; margin: 0 0 6px; }
      h2 { font-size: 16px; margin: 22px 0 8px; border-bottom: 1px solid #D5E5F2; padding-bottom: 4px; }
      .meta { color: #526B7E; font-size: 13px; margin-bottom: 16px; }
      table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 13px; }
      th, td { border: 1px solid #D5E5F2; padding: 8px 10px; text-align: left; vertical-align: top; }
      th { background: #F1F7FC; }
      .box { background: #F7FAFE; border: 1px solid #D5E5F2; border-radius: 10px; padding: 12px 14px; margin-top: 10px; font-size: 13px; }
      .priv { background: #ECFDF5; border-color: #A7F3D0; color: #065F46; }
      ul { margin: 8px 0; padding-left: 20px; font-size: 13px; }
      @media print { button { display: none; } }
    </style></head><body>
    <button onclick="window.print()" style="float:right;padding:8px 14px;border-radius:8px;border:1px solid #0284C7;background:#0284C7;color:#fff;font-weight:700;cursor:pointer">🖨️ Басып шығару / PDF</button>
    <h1>Ayala AI · Оқу үлгерімі есебі</h1>
    <div class="meta">Оқушы: <b>${esc(report.studentName)}</b> · ${esc(report.className)} · Құрастырылды: ${new Date(report.generatedAt).toLocaleString('kk-KZ')}</div>

    <h2>1. Академиялық нәтижелер (жарияланған бағалар)</h2>
    ${rows ? `<table><thead><tr><th>Сабақ</th><th>Баға</th><th>Мұғалім пікірі</th><th>Жариялаған</th><th>Растама</th></tr></thead><tbody>${rows}</tbody></table>`
      : '<p>Әзірге жарияланған академиялық бағалар жоқ.</p>'}

    <h2>2. Практикалық белсенділік</h2>
    <div class="box">
      Тағайындалған тапсырмалар: <b>${report.practiceEngagement?.totalAssigned || 0}</b> ·
      Тапсырылды/жарияланды: <b>${report.practiceEngagement?.submittedOrPublished || 0}</b> ·
      Себепті босатылды: <b>${report.practiceEngagement?.excused || 0}</b> ·
      Қайта пысықтауда: <b>${report.practiceEngagement?.pendingRevision || 0}</b> ·
      Барлық әрекеттер: <b>${report.practiceEngagement?.totalAttempts || 0}</b>
    </div>

    <h2>3. Оқу мақсаттарын меңгеру</h2>
    <ul>${mastery}</ul>

    <h2>4. Қосымша эмоциялық қолдау саясаты</h2>
    <div class="box priv">${esc(report.optionalSupportPolicy?.note)}</div>
  </body></html>`
  const w = window.open('', '_blank', 'width=920,height=740')
  if (w) { w.document.write(html); w.document.close() }
}

export const STATUS_BADGE_META = {
  not_started: { label: 'Басталмады', icon: '⚪', cls: 'st-none' },
  in_progress: { label: 'Орындалуда', icon: '🔵', cls: 'st-prog' },
  submitted: { label: 'Тапсырылды', icon: '📥', cls: 'st-sub' },
  late: { label: 'Кешіктірілді', icon: '⏰', cls: 'st-late' },
  returned: { label: 'Қайта пысықтау', icon: '↩️', cls: 'st-ret' },
  excused: { label: 'Себепті босатылды', icon: '🛡️', cls: 'st-exc' },
  reviewed: { label: 'Жоба сақталды', icon: '📝', cls: 'st-rev' },
  published: { label: 'Жарияланды', icon: '✅', cls: 'st-pub' },
}

const KK_MONTHS_SHORT = ['қаң', 'ақп', 'нау', 'сәу', 'мам', 'мау', 'шіл', 'там', 'қыр', 'қаз', 'қар', 'жел']

export function fmtKkDate(iso) {
  if (!iso) return '—'
  try {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return String(iso)
    const dd = String(d.getDate()).padStart(2, '0')
    const mm = KK_MONTHS_SHORT[d.getMonth()] || String(d.getMonth() + 1)
    const hh = String(d.getHours()).padStart(2, '0')
    const mi = String(d.getMinutes()).padStart(2, '0')
    return `${dd} ${mm}, ${hh}:${mi}`
  } catch { return String(iso) }
}
