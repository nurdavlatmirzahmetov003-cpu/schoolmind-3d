// «Бірге» бөлмесінің ортақ логикасы: сервер (HTTP поллинг) + BroadcastChannel + демо дос.
// Бірге бөлімінің барлық беттері (шолу, чат, сұхбат, ойындар, ортақ питомец, көңіл-күй құтысы, бірге уақыт) осы hook-ты қолданады.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useApp } from './store'
import { api } from './api'
import { chime } from './fx'

export const DEMO_CODE = 'AY7K3P'
export const DEMO_FRIEND = 'Әли'
export const JAR_EMOJI = ['😄', '🥰', '😌', '😲', '😟', '😢', '😠', '😴', '🤩', '🥳', '💜', '🔥', '🌈', '☕', '📚', '⚽']
export const QUESTIONS = ['Бүгін сені не қуантты?', 'Ең қорқатын нәрсең не?', 'Ашуың келгенде не көмектеседі?', 'Мені бір сөзбен сипаттасаң?', 'Бүгінгі күнің қандай түс?', 'Армандаған жерің қайда?', 'Мұңайғанда не тыңдайсың?', 'Ең бақытты естелігің қандай?']
const FRIEND_REPLIES = ['Түсінемін сені 💜', 'Ойпырмай, керемет!', 'Мен де солай сезінгем бір кезде…', 'Ертең бірге дайындалайық па?', 'Сен мықтысың, ұмытпа!', 'Хаха 😄', 'Құшақ жіберемін 🤗', 'Иә, жұптар ойынын ашайық!']
const FRIEND_ANSWERS = ['Досыммен бірге футбол ойнағаным 😄', 'Анам маған тәтті бауырсақ пісірді', 'Сабақта мақтау естідім!', 'Жаңа кітап бастадым — өте қызық']

const DEMO_KEY = 'sezim_demo_room_v2'
const demoLoad = () => { try { return JSON.parse(localStorage.getItem(DEMO_KEY)) } catch { return null } }
const demoSave = (r) => { try { localStorage.setItem(DEMO_KEY, JSON.stringify(r)) } catch { /* толы */ } }
export function demoRoom(meName) {
  const now = Date.now(), at = (h, m) => { const d = new Date(); d.setHours(h, m, 0, 0); return d.getTime() > now ? d.getTime() - 86400000 : d.getTime() }
  const r = {
    code: DEMO_CODE, demo: true,
    members: [
      { id: 'me', name: meName || 'Мен', status: { text: 'Рухым жақсы', icon: 'smile' }, online: true },
      { id: 'friend', name: DEMO_FRIEND, boy: true, online: true, status: { text: 'Қуатым жоғары', icon: 'bolt' } },
    ],
    jar: [
      { emo: 'calm', from: DEMO_FRIEND, t: now - 86400000 * 2 }, { emo: 'joy', from: meName, t: now - 86400000 }, { emo: 'anger', from: DEMO_FRIEND, t: now - 86400000 },
      { emo: 'joy', from: meName, t: at(9, 10) }, { emo: 'sadness', from: meName, t: at(12, 40) }, { emo: 'surprise', from: meName, t: at(14, 5) },
      { emo: 'joy', from: DEMO_FRIEND, t: at(10, 2) }, { emo: 'calm', from: DEMO_FRIEND, t: at(13, 15) }, { emo: 'anger', from: DEMO_FRIEND, t: at(15, 30) },
    ],
    pet: { xp: 140, hunger: 75, joy: 84, energy: 70, name: 'Lumi' },
    together: 135, week: [20, 35, 15, 40, 25, 0, 0],
    events: [
      { id: 'e1', t: at(14, 26), from: 'friend', name: DEMO_FRIEND, type: 'msg', payload: { text: 'Бүгін бірге ойнаймыз ба?' } },
      { id: 'e2', t: at(14, 28), from: 'me', name: meName, type: 'msg', payload: { text: 'Иә, жұптар ойынын ашайық!' } },
      { id: 'e3', t: at(14, 30), from: 'friend', name: DEMO_FRIEND, type: 'audio', payload: { dur: 12, demo: true }, react: '💜' },
      { id: 'e4', t: at(14, 31), from: 'me', name: meName, type: 'sticker', payload: { kind: 'gamer' } },
      { id: 'e5', t: at(9, 5), from: 'me', name: meName, type: 'qa', payload: { q: QUESTIONS[0], a: 'Бүгін досыммен сөйлескенім!' } },
      { id: 'e6', t: at(14, 28), from: 'me', name: meName, type: 'pet', payload: { action: 'feed' } },
      { id: 'e7', t: at(15, 10), from: 'friend', name: DEMO_FRIEND, type: 'pet', payload: { action: 'play' } },
    ],
    media: [{ kind: 'mountains' }, { kind: 'picnic' }],
  }
  demoSave(r)
  return r
}

export function useRoom() {
  const { s, set, unlock, toast } = useApp()
  const f = s.friends
  const demo = !!f?.demo
  const [room, setRoom] = useState(null)
  const [events, setEvents] = useState([])
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const since = useRef(0), bcRef = useRef(null)

  const apply = useCallback((r, evs = []) => {
    setRoom(r)
    if (evs.length) {
      setEvents(e => { const ids = new Set(e.map(x => x.id)); return [...e, ...evs.filter(x => !ids.has(x.id))].sort((a, b) => a.t - b.t).slice(-200) })
      since.current = Math.max(since.current, ...evs.map(e => e.t))
    }
  }, [])

  useEffect(() => {
    if (!f) return
    let bc = null
    try { bc = new BroadcastChannel('sezim_room_' + f.code); bcRef.current = bc; bc.onmessage = (ev) => { if (ev.data?.room) apply(ev.data.room, ev.data.events || []) } } catch { /* */ }
    if (demo) { const r = demoLoad() || demoRoom(s.profile.name); apply(r, r.events); return () => bc?.close() }
    let stop = false
    const tick = async () => {
      try { const r = await api(`/api/rooms/state?code=${f.code}&since=${since.current}&me=${f.memberId}`); if (!stop) { apply(r.room, r.events); setErr('') } }
      catch (e) { if (!stop) setErr(e.status === 404 ? 'Бөлме табылмады' : 'Серверге қосылу мүмкін емес. Қайта қосылуда…') }
    }
    tick(); const t = setInterval(tick, 2500)
    return () => { stop = true; clearInterval(t); bc?.close() }
  }, [f?.code, demo]) // eslint-disable-line react-hooks/exhaustive-deps

  const send = useCallback(async (type, payload) => {
    if (demo) {
      const r = demoLoad() || demoRoom(s.profile.name)
      const ev = { id: 'e' + Date.now(), t: Date.now(), from: 'me', name: s.profile.name, type, payload }
      if (type === 'status') r.members[0].status = { ...payload, t: Date.now() }
      if (type === 'jar') r.jar.push({ emoji: payload.emoji, emo: payload.emo, from: s.profile.name, t: Date.now() })
      if (type === 'pet') {
        r.pet.xp += 15
        if (payload.action === 'feed') r.pet.hunger = Math.min(100, r.pet.hunger + 20)
        else if (payload.action === 'sleep') r.pet.energy = Math.min(100, (r.pet.energy ?? 60) + 25)
        else r.pet.joy = Math.min(100, r.pet.joy + 20)
      }
      if (type === 'together') { r.together += payload.minutes; r.week = r.week || [0, 0, 0, 0, 0, 0, 0]; r.week[(new Date().getDay() + 6) % 7] += payload.minutes }
      if (type === 'react') { const e = r.events.find(x => x.id === payload.id); if (e) e.react = payload.emoji }
      if (type !== 'react') r.events.push(ev)
      demoSave(r); apply({ ...r }, type === 'react' ? [] : [ev]); setEvents(e => type === 'react' ? e.map(x => x.id === payload.id ? { ...x, react: payload.emoji } : x) : e)
      bcRef.current?.postMessage({ room: r, events: [ev] })
      if (['msg', 'jar', 'photo', 'audio', 'hug', 'qa', 'sticker'].includes(type)) {
        setTimeout(() => {
          const rr = demoLoad(); if (!rr) return
          const reply = type === 'jar' ? { type: 'jar', payload: { emo: ['joy', 'calm', 'surprise', 'sadness'][Math.floor(Math.random() * 4)] } }
            : type === 'hug' ? { type: 'hug', payload: { kind: '💜' } }
            : type === 'qa' ? { type: 'qa', payload: { q: payload.q, a: FRIEND_ANSWERS[Math.floor(Math.random() * FRIEND_ANSWERS.length)] } }
            : { type: 'msg', payload: { text: FRIEND_REPLIES[Math.floor(Math.random() * FRIEND_REPLIES.length)] } }
          const ev2 = { id: 'f' + Date.now(), t: Date.now(), from: 'friend', name: DEMO_FRIEND, ...reply }
          if (reply.type === 'jar') rr.jar.push({ emo: reply.payload.emo, from: DEMO_FRIEND, t: Date.now() })
          rr.events.push(ev2); demoSave(rr); apply({ ...rr }, [ev2]); bcRef.current?.postMessage({ room: rr, events: [ev2] }); chime('tap')
        }, type === 'qa' ? 2600 : 1500)
      }
      return
    }
    try { const r = await api('/api/rooms/event', { code: f.code, memberId: f.memberId, type, payload }); setRoom(r.room); bcRef.current?.postMessage({ room: r.room, events: [] }) }
    catch (e) { toast(e.message, '⚠️') }
  }, [demo, f, s.profile.name, apply, toast])

  const create = useCallback(async () => {
    setBusy(true); setErr('')
    try { const r = await api('/api/rooms', { name: s.profile.name, avatar: '🤖' }); set(x => ({ ...x, friends: { code: r.code, memberId: r.memberId } })); apply(r.room) }
    catch { setErr('Сервер қолжетімсіз — демо доспен байқап көр.') }
    setBusy(false)
  }, [s.profile.name, set, apply])
  const join = useCallback(async (code) => {
    code = String(code || '').toUpperCase().trim()
    if (code.length !== 6) { setErr('Код 6 таңбадан тұрады'); return false }
    if (code === f?.code) { setErr('Бұл — өз кодың. Досыңның кодын енгіз.'); return false }
    setBusy(true); setErr('')
    try {
      const r = await api('/api/rooms/join', { code, name: s.profile.name, avatar: '🐱' })
      set(x => ({ ...x, friends: { code: r.code, memberId: r.memberId } })); apply(r.room); unlock('friend'); sessionStorage.removeItem('sezim_join')
      setBusy(false); return true
    } catch (e) { setErr(e.status === 404 ? 'Мұндай код табылмады' : (e.message || 'Қосылу мүмкін болмады')); setBusy(false); return false }
  }, [f?.code, s.profile.name, set, apply, unlock])
  const startDemo = useCallback(() => { demoRoom(s.profile.name); set(x => ({ ...x, friends: { code: DEMO_CODE, memberId: 'me', demo: true } })); unlock('friend') }, [s.profile.name, set, unlock])
  const leave = useCallback(() => { set(x => ({ ...x, friends: null })); setRoom(null); setEvents([]); since.current = 0 }, [set])

  const me = room?.members.find(m => m.id === f?.memberId)
  const friend = room?.members.find(m => m.id !== f?.memberId)
  return { f, demo, room, events, err, setErr, busy, send, create, join, startDemo, leave, me, friend }
}
