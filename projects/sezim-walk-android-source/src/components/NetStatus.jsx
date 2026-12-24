// Желі күйі (v3, 7-кезең): интернет үзілсе — жұмсақ хабар; қайта қосылса — 3 секундқа «қосылды» деп көрсетіп жасырылады.
// Бұрын ашылған сабақтар мен Python service worker кэшінен ашылады, ЖИ көмекшілері офлайн жауап береді.
import { useEffect, useState } from 'react'
import { Wifi, WifiOff } from 'lucide-react'

export default function NetStatus() {
  const [on, setOn] = useState(() => navigator.onLine !== false)
  const [back, setBack] = useState(false)
  useEffect(() => {
    const up = () => { setOn(true); setBack(true) }
    const down = () => { setOn(false); setBack(false) }
    addEventListener('online', up); addEventListener('offline', down)
    return () => { removeEventListener('online', up); removeEventListener('offline', down) }
  }, [])
  useEffect(() => { if (!back) return; const t = setTimeout(() => setBack(false), 3000); return () => clearTimeout(t) }, [back])
  if (on && !back) return null
  return (
    <div className={'net-pill' + (on ? ' ok' : '')} role="status" aria-live="polite">
      {on
        ? <><Wifi size={16} aria-hidden="true" /><span>Интернет қайта қосылды</span></>
        : <><WifiOff size={16} aria-hidden="true" /><span><b>Интернет жоқ.</b> Ашылған сабақтар жұмыс істей береді.</span></>}
    </div>
  )
}
