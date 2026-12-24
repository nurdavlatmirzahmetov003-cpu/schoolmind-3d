import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Box } from 'lucide-react'
import { useApp } from '../lib/store'
import { Spinner } from '../components/ui'

const BrowserAdventure = lazy(() => import('./UnityAdventure3D'))
const root = new URL(import.meta.env.BASE_URL + 'unity/star-bridge/', window.location.origin)

export default function StarBridgeGame() {
  const { s, set, reward, unlock } = useApp()
  const [available, setAvailable] = useState(null)
  const iframe = useRef(null)
  const claimed = useRef(false)
  const unityDone = Boolean(s.games.adventure?.unityDone)

  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(() => {
      controller.abort()
      setAvailable(false)
    }, 4500)
    fetch(new URL('build.json', root), { signal: controller.signal, cache: 'no-cache' })
      .then(response => response.ok ? response.json() : null)
      .then(build => setAvailable(build?.game === 'sezim-star-bridge' && build.version === 1))
      .catch(() => { if (!controller.signal.aborted) setAvailable(false) })
      .finally(() => clearTimeout(timer))
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [])

  useEffect(() => {
    if (!available || unityDone) return
    const receive = event => {
      if (
        event.origin !== root.origin || event.source !== iframe.current?.contentWindow ||
        event.data?.type !== 'sezim:star-bridge-completed' || event.data.stars !== 3 || claimed.current
      ) return
      claimed.current = true
      set(previous => ({
        ...previous,
        games: { ...previous.games, adventure: { ...previous.games.adventure, done: true, unityDone: true } },
      }))
      reward({ xp: 95, coins: 35, reason: 'Жұлдыз көпірі', showCelebration: false })
      unlock('world3d', { showCelebration: false })
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [available, unityDone, set, reward, unlock])

  const loading = <div className="grid min-h-48 place-items-center"><Spinner label="Ойын жүктелуде…" /></div>
  if (available === null) return loading
  if (!available) return <Suspense fallback={loading}><BrowserAdventure /></Suspense>

  return (
    <section className="mx-auto w-full max-w-7xl">
      <a href="#/games" className="btn btn-ghost mb-3"><ArrowLeft size={18} /> Картаға қайту</a>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="m-0 text-3xl font-black leading-tight sm:text-5xl">Жұлдыз көпірі</h1>
        <span className="inline-flex items-center gap-2 rounded-full bg-sky-100 px-3 py-2 text-sm font-semibold text-sky-800"><Box size={16} /> Unity WebGL</span>
      </div>
      <iframe
        ref={iframe}
        src={new URL('index.html', root).href}
        title="Жұлдыз көпірі · Airi-мен 3D квест"
        allow="fullscreen"
        allowFullScreen
        className="block h-[min(72dvh,760px)] min-h-[410px] w-full rounded-3xl border border-white bg-sky-100 shadow-xl"
      />
      <p className="muted mt-3 text-sm">Airi-мен үш аралды арала. Квесттерді шешіп, обсерватория порталын аш.</p>
    </section>
  )
}
