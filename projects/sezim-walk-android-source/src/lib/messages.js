// Оқушы ↔ ата-ана/мұғалім хабарламалары (бұлттағы сервер арқылы) және жаңа хабар санағышы.
import { useEffect, useState } from 'react'
import { api, getToken } from './api'

export const ABOUT = { me: 'Менде мәселе бар', friend: 'Досымда мәселе бар', other: 'Жай сұрақ / басқа' }
export const ROLE_KK = { student: 'Оқушы', parent: 'Ата-ана', teacher: 'Мұғалім' }
export const cloudReady = () => !!getToken()

export const getMe = () => api('/api/me')
export const getLinks = () => api('/api/links').then(r => r.people)
export const joinLink = (code) => api('/api/links/join', { code })
export const getThreads = () => api('/api/messages').then(r => r.threads)
export const getThread = (id) => api('/api/messages?with=' + encodeURIComponent(id)).then(r => r.messages)
export const sendMessage = (m) => api('/api/messages', m).then(r => r.message)

// Тақырыптағы белгі: оқылмаған хабарлар саны (30 с сайын)
export function useUnread() {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!cloudReady()) return
    let alive = true
    const tick = () => getThreads().then(ts => alive && setN(ts.reduce((a, t) => a + (t.unread || 0), 0))).catch(() => {})
    tick(); const iv = setInterval(tick, 30000)
    addEventListener('sezim:msgs-read', tick)
    return () => { alive = false; clearInterval(iv); removeEventListener('sezim:msgs-read', tick) }
  }, [])
  return n
}

// Демо режимге арналған мысал (сервер мен аккаунтсыз көрсету үшін)
export function demoData(role) {
  const now = Date.now(), t = (m) => new Date(now - m * 60000).toISOString()
  if (role === 'student') return {
    people: [{ id: 'p1', name: 'Анам · Гүлмира', role: 'parent' }, { id: 't1', name: 'Гүлназ Серікқызы', role: 'teacher' }],
    threads: { p1: [{ id: 1, mine: true, about: 'friend', text: 'Анашым, Әлинің ата-анасы ажырасып жатыр екен, ол қатты мұңайып жүр. Оған қалай көмектесейін?', at: t(95) }, { id: 2, mine: false, text: 'Қызым, досыңды ойлағаның қандай жақсы! Қасында болып, тыңдап отыр. Кешке бірге ақылдасайық 💜', at: t(80) }],
      t1: [{ id: 3, mine: true, about: 'me', text: 'Апай, ертеңгі бақылаудан қатты қорқып жүрмін.', at: t(300) }, { id: 4, mine: false, text: 'Айару, сен жақсы дайындалдың. Сабақтан кейін 10 минут бірге қайталайық па?', at: t(280) }] },
  }
  return {
    people: [{ id: 's1', name: 'Айару', role: 'student' }],
    threads: { s1: [{ id: 1, mine: false, about: 'friend', urgent: false, text: 'Анашым, Әлинің ата-анасы ажырасып жатыр екен, ол қатты мұңайып жүр. Оған қалай көмектесейін?', at: t(95) }, { id: 2, mine: true, text: 'Қызым, досыңды ойлағаның қандай жақсы! Қасында болып, тыңдап отыр. Кешке бірге ақылдасайық 💜', at: t(80) }] },
  }
}
