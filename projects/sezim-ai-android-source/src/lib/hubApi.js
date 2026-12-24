// 10-кезең: Хабарламалар орталығы және мектепті басқару API клиенті + басып шығарылатын тапсырма парағы.
import { API_BASE, getToken } from './api'
import { buildActorFromProfile } from './liveApi'

function resolveActor(profile, roleOverride) {
  if (roleOverride === 'admin') return { id: profile?.id || 'admin', name: profile?.name || 'Әкімші', role: 'admin' }
  const base = buildActorFromProfile(profile)
  if (base) return base
  if (roleOverride === 'teacher') return { id: 'teacher-gulnaz', name: 'Гүлназ Серік', role: 'teacher' }
  if (roleOverride === 'parent') return { id: 'parent-gulmira', name: 'Гүлмира Қайратқызы', role: 'parent' }
  return { id: 'stu-asel', name: 'Әсел Нұрлан', role: 'student' }
}

export async function hubApi(path, body, { method, profile, roleOverride } = {}) {
  const tok = getToken()
  let adminTok = ''
  try { adminTok = sessionStorage.getItem('sezim_admin_token') || '' } catch { /* */ }
  const actor = resolveActor(profile, roleOverride)
  const headers = {
    ...(body ? { 'Content-Type': 'application/json' } : {}),
    ...(roleOverride === 'admin' && adminTok ? { Authorization: 'Bearer ' + adminTok } : tok ? { Authorization: 'Bearer ' + tok } : {}),
    ...(actor ? { 'X-Ayala-Actor': encodeURIComponent(JSON.stringify(actor)) } : {}),
  }
  const res = await fetch(API_BASE + path, {
    method: method || (body ? 'POST' : 'GET'),
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw Object.assign(new Error(data.error || `HTTP ${res.status}`), { status: res.status, code: data.code || '' })
  }
  return data
}

export function openPrintableAssignmentSheet(asg) {
  if (!asg) return
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const html = `<!doctype html><html lang="kk"><head><meta charset="utf-8" />
    <title>Тапсырма парағы — ${esc(asg.title)}</title>
    <style>
      body { font-family: "Segoe UI", Arial, sans-serif; color: #17324D; margin: 28px; line-height: 1.5; }
      h1 { font-size: 20px; margin: 0 0 6px; }
      .meta { font-size: 13px; color: #4A6578; margin-bottom: 14px; }
      .box { border: 1px solid #C5DBEC; border-radius: 10px; padding: 14px; margin-bottom: 14px; }
      .lines { height: 140px; border: 1px dashed #94A3B8; border-radius: 8px; padding: 10px; color: #64748B; font-size: 12px; }
      @media print { button { display: none; } }
    </style></head><body>
    <button onclick="window.print()" style="float:right;padding:8px 14px;border-radius:8px;border:none;background:#0284C7;color:#fff;font-weight:700;cursor:pointer">🖨️ Басып шығару / PDF</button>
    <h1>Ayala AI · Тапсырма парағы (${esc(asg.lessonCode)} · Рев. #${asg.revision})</h1>
    <div class="meta">Сынып: <b>${esc(asg.className)}</b> · Оқу мақсаттары: <b>ОМ ${(asg.objectiveCodes || []).join(', ')}</b> · Мерзімі: ${new Date(asg.dueAt).toLocaleString('kk-KZ')} (${esc(asg.timezone)})</div>
    <div class="box"><b>Тақырып:</b> ${esc(asg.title)}<br><br><b>Нұсқаулық:</b><br>${esc(asg.instructions)}</div>
    <div class="box"><b>Оқушының аты-жөні:</b> _____________________________ &nbsp;&nbsp; <b>Күні:</b> ____________<br><br>
    <div class="lines">Оқушы шешімі / код немесе түсіндірме орны</div></div>
  </body></html>`
  const w = window.open('', '_blank', 'width=860,height=680')
  if (w) { w.document.write(html); w.document.close() }
}
