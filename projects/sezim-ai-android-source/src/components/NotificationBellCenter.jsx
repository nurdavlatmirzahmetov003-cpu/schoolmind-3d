// 10-кезең: Серверлік хабарламалар орталығы (қоңырауша) — оқылды күйі веб пен Android арасында синхрондалады.
import { useCallback, useEffect, useState } from 'react'
import { Bell, Check, CheckCheck, Settings2, AlertTriangle, ExternalLink, X } from 'lucide-react'
import { useApp } from '../lib/store'
import { uiSound } from '../lib/fx'
import { hubApi } from '../lib/hubApi'
import { fmtSchoolTime } from '../lib/activityApi'

const CAT_TABS = [
  ['all', 'Барлығы'],
  ['assignments', 'Тапсырма'],
  ['grades', 'Баға'],
  ['praise', 'Мақтау'],
  ['reminders', 'Еске салу'],
  ['class_activity', 'Сынып'],
  ['administration', 'Әкімшілік'],
]

export default function NotificationBellCenter() {
  const { s } = useApp()
  const [open, setOpen] = useState(false)
  const [showPrefs, setShowPrefs] = useState(false)
  const [cat, setCat] = useState('all')
  const [data, setData] = useState({ unreadCount: 0, items: [], prefs: null })
  const [staleMsg, setStaleMsg] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!s?.profile?.onboarded) return
    try {
      const r = await hubApi(`/api/notifications?category=${encodeURIComponent(cat)}`, null, { profile: s.profile })
      setData(r)
    } catch { /* офлайн немесе анонимді күй */ }
  }, [cat, s?.profile])

  useEffect(() => {
    load()
    const id = setInterval(load, 15000)
    return () => clearInterval(id)
  }, [load])

  useEffect(() => {
    if (!open) return
    load()
    const onDown = (e) => { if (!e.target.closest?.('[data-bell-center]')) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    addEventListener('pointerdown', onDown)
    addEventListener('keydown', onKey)
    return () => { removeEventListener('pointerdown', onDown); removeEventListener('keydown', onKey) }
  }, [open, load])

  const markRead = async (id, all = false) => {
    setBusy(true)
    try {
      const r = await hubApi('/api/notifications/read', { id, all }, { profile: s.profile })
      setData(r)
      uiSound('tap')
    } catch { /* */ } finally { setBusy(false) }
  }

  const openItem = async (item) => {
    setStaleMsg(null)
    if (!item.read) markRead(item.id, false)
    try {
      const res = await hubApi(`/api/notifications/resolve?id=${encodeURIComponent(item.id)}`, null, { profile: s.profile })
      if (res.ok && res.href) {
        setOpen(false)
        location.hash = res.href.replace(/^#/, '')
      } else {
        setStaleMsg({ text: res.message || 'Сілтеме қолжетімсіз.', fallbackHref: res.fallbackHref })
      }
    } catch {
      if (item.href) { setOpen(false); location.hash = item.href.replace(/^#/, '') }
    }
  }

  const togglePref = async (key, val, isCategory = true) => {
    try {
      const body = isCategory
        ? { categories: { [key]: val } }
        : { [key]: val }
      const r = await hubApi('/api/notifications/prefs', body, { profile: s.profile })
      setData(prev => ({ ...prev, prefs: r.prefs }))
      load()
    } catch { /* */ }
  }

  const unread = data.unreadCount || 0

  return (
    <div className="relative" data-bell-center>
      <style>{CSS}</style>
      <button
        type="button"
        onClick={() => { uiSound('open'); setOpen(v => !v); setStaleMsg(null) }}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={unread > 0 ? `Хабарламалар: ${unread} оқылмаған` : 'Хабарламалар: оқылмаған жоқ'}
        className="relative w-[44px] h-[44px] lg:w-11 lg:h-11 rounded-full grid place-items-center hover:bg-white transition"
        data-bell-btn
      >
        <Bell size={23} strokeWidth={1.9} className="text-[var(--ink)]" />
        {unread > 0 && (
          <span className="nbc-badge" data-bell-unread>{unread > 99 ? '99+' : unread}</span>
        )}
      </button>

      {open && (
        <div role="dialog" aria-label="Хабарламалар орталығы" className="nbc-pop" data-bell-dialog>
          <div className="nbc-head">
            <div>
              <b>🔔 Хабарламалар</b>
              <small>{unread > 0 ? `${unread} оқылмаған` : 'Барлығы оқылды'}</small>
            </div>
            <div className="nbc-hacts">
              {unread > 0 && (
                <button type="button" className="nbc-ibtn" disabled={busy} onClick={() => markRead(null, true)} title="Барлығын оқылды ету">
                  <CheckCheck size={15} /><span>Бәрі оқылды</span>
                </button>
              )}
              <button type="button" className={`nbc-ibtn ${showPrefs ? 'on' : ''}`} onClick={() => setShowPrefs(v => !v)} aria-label="Хабарлама баптаулары" title="Баптаулар">
                <Settings2 size={15} />
              </button>
              <button type="button" className="nbc-ibtn" onClick={() => setOpen(false)} aria-label="Жабу"><X size={15} /></button>
            </div>
          </div>

          {showPrefs ? (
            <div className="nbc-prefs">
              <b>Санаттар және дыбыс баптаулары</b>
              <div className="nbc-plist">
                {Object.entries(data.categories || {}).map(([k, lbl]) => (
                  <label key={k}>
                    <input
                      type="checkbox"
                      checked={data.prefs?.categories?.[k] !== false}
                      onChange={e => togglePref(k, e.target.checked, true)}
                    />
                    <span>{lbl}</span>
                  </label>
                ))}
                <hr />
                <label>
                  <input type="checkbox" checked={data.prefs?.sound !== false} onChange={e => togglePref('sound', e.target.checked, false)} />
                  <span>Дыбыстық белгі</span>
                </label>
                <label>
                  <input type="checkbox" checked={data.prefs?.motion !== false} onChange={e => togglePref('motion', e.target.checked, false)} />
                  <span>Анимациялы көрсету</span>
                </label>
              </div>
            </div>
          ) : (
            <>
              <div className="nbc-cats" role="tablist" aria-label="Хабарлама санаты">
                {CAT_TABS.map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={cat === k}
                    className={`nbc-cat ${cat === k ? 'on' : ''}`}
                    onClick={() => { uiSound('tap'); setCat(k); setStaleMsg(null) }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              {staleMsg && (
                <div role="alert" className="nbc-stale">
                  <AlertTriangle size={15} />
                  <div>
                    <span>{staleMsg.text}</span>
                    {staleMsg.fallbackHref && (
                      <a href={staleMsg.fallbackHref} onClick={() => setOpen(false)}>Баға журналын ашу →</a>
                    )}
                  </div>
                </div>
              )}

              <div className="nbc-list">
                {!data.items?.length ? (
                  <p className="nbc-empty">Бұл санатта хабарлама жоқ — бәрі тыныш!</p>
                ) : (
                  data.items.map(it => (
                    <article key={it.id} className={`nbc-item ${it.read ? 'is-read' : 'is-unread'}`} data-notif-id={it.id}>
                      <button type="button" className="nbc-item-btn" onClick={() => openItem(it)}>
                        <div className="nbc-it-top">
                          <span className="nbc-cat-tag">{it.categoryLabel}</span>
                          <span className="nbc-sender">{it.senderName} · {it.senderRoleLabel}</span>
                          <time>{fmtSchoolTime(it.createdAt)}</time>
                        </div>
                        <b>{it.title}</b>
                        <p>{it.preview}</p>
                        <span className="nbc-open-hint"><ExternalLink size={11} />Ашу</span>
                      </button>
                      {!it.read && (
                        <button
                          type="button"
                          className="nbc-mark"
                          onClick={(e) => { e.stopPropagation(); markRead(it.id, false) }}
                          aria-label="Оқылды деп белгілеу"
                          title="Оқылды"
                        >
                          <Check size={14} />
                        </button>
                      )}
                    </article>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

const CSS = `
.nbc-badge { position: absolute; top: 3px; right: 2px; min-width: 19px; height: 19px; padding: 0 5px; border-radius: 999px; background: #DC2626; color: #fff; font-size: 11px; font-weight: 900; display: grid; place-items: center; box-shadow: 0 0 0 2px #fff; }
.nbc-pop { position: fixed; right: 12px; top: calc(max(env(safe-area-inset-top, 0px), 10px) + 64px); width: min(390px, calc(100vw - 24px)); max-height: 78vh; display: grid; grid-template-rows: auto auto 1fr; gap: 8px; padding: 12px; border-radius: 22px; background: #fff; border: 1.5px solid #C8DFF2; box-shadow: 0 22px 54px -14px rgba(14, 42, 68, .38); z-index: 95; color: #17324D; }
@media (min-width: 640px) { .nbc-pop { position: absolute; right: 0; top: calc(100% + 8px); } }
.nbc-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding-bottom: 8px; border-bottom: 1px solid #E2EEF8; }
.nbc-head b { display: block; font-size: 15px; font-weight: 900; }
.nbc-head small { font-size: 11.5px; color: #5B7387; font-weight: 700; }
.nbc-hacts { display: flex; gap: 5px; align-items: center; }
.nbc-ibtn { display: inline-flex; align-items: center; gap: 4px; padding: 5px 8px; border-radius: 10px; border: 1px solid #D3E4F2; background: #F8FBFF; color: #1E3A54; font-size: 11.5px; font-weight: 800; cursor: pointer; }
.nbc-ibtn.on { background: #0284C7; border-color: #0284C7; color: #fff; }
.nbc-cats { display: flex; gap: 5px; overflow-x: auto; padding-bottom: 2px; }
.nbc-cat { flex: 0 0 auto; padding: 4px 9px; border-radius: 999px; border: 1px solid #D3E4F2; background: #F8FBFF; color: #365268; font-size: 11.5px; font-weight: 800; cursor: pointer; }
.nbc-cat.on { background: #0284C7; border-color: #0284C7; color: #fff; }
.nbc-stale { display: flex; gap: 8px; align-items: flex-start; padding: 9px 11px; border-radius: 12px; background: #FFF7ED; border: 1px solid #FDBA74; color: #9A3412; font-size: 12px; font-weight: 700; }
.nbc-stale a { display: block; margin-top: 3px; color: #0284C7; text-decoration: underline; }
.nbc-list { overflow-y: auto; display: grid; gap: 7px; max-height: 54vh; padding-right: 2px; }
.nbc-item { display: flex; align-items: flex-start; gap: 6px; padding: 9px 10px; border-radius: 14px; border: 1px solid #DCEAF6; background: #F8FBFF; }
.nbc-item.is-unread { background: #EFF8FF; border-color: #7DD3FC; }
.nbc-item.is-read { opacity: .82; background: #fff; }
.nbc-item-btn { flex: 1; text-align: left; border: none; background: transparent; padding: 0; cursor: pointer; display: grid; gap: 3px; color: inherit; }
.nbc-it-top { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; font-size: 10.5px; color: #546E82; }
.nbc-cat-tag { padding: 1px 6px; border-radius: 999px; background: #E0F2FE; color: #0369A1; font-weight: 800; }
.nbc-sender { font-weight: 700; }
.nbc-item-btn b { font-size: 13px; color: #0F2940; }
.nbc-item-btn p { margin: 0; font-size: 12px; color: #3A556A; line-height: 1.4; }
.nbc-open-hint { display: inline-flex; align-items: center; gap: 3px; font-size: 11px; font-weight: 800; color: #0284C7; }
.nbc-mark { width: 28px; height: 28px; border-radius: 9px; border: 1px solid #BAE6FD; background: #fff; color: #0284C7; display: grid; place-items: center; cursor: pointer; flex-shrink: 0; }
.nbc-empty { text-align: center; padding: 24px 10px; color: #64748B; font-size: 13px; font-weight: 600; margin: 0; }
.nbc-prefs { display: grid; gap: 8px; padding: 4px; font-size: 13px; }
.nbc-plist { display: grid; gap: 6px; }
.nbc-plist label { display: flex; align-items: center; gap: 8px; font-size: 12.5px; font-weight: 700; }
.nbc-plist hr { border: none; border-top: 1px solid #E2EEF8; margin: 4px 0; }
`
