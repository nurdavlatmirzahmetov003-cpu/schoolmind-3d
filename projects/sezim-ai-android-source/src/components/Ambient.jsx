import { useEffect, useRef } from 'react'

// Тірі фон: баяу жүзетін түсті жарық дақтары + шу текстурасы
export function Ambient() {
  return <div className="ambient" aria-hidden><i /><i /><i /><i /></div>
}

// Тінтуірге еретін жұмсақ жарық + карточкалардағы spotlight (тек компьютерде)
export function CursorLight() {
  const el = useRef(null)
  useEffect(() => {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return
    let tx = innerWidth / 2, ty = innerHeight / 2, x = tx, y = ty, raf
    let lastCard = null
    const move = (e) => {
      tx = e.clientX; ty = e.clientY
      const card = e.target.closest?.('.card')
      if (card) {
        const r = card.getBoundingClientRect()
        card.style.setProperty('--mx', `${e.clientX - r.left}px`)
        card.style.setProperty('--my', `${e.clientY - r.top}px`)
      }
      lastCard = card
    }
    const loop = () => {
      x += (tx - x) * 0.12; y += (ty - y) * 0.12
      if (el.current) el.current.style.transform = `translate3d(${x - 260}px, ${y - 260}px, 0)`
      raf = requestAnimationFrame(loop)
    }
    addEventListener('pointermove', move, { passive: true })
    raf = requestAnimationFrame(loop)
    return () => { removeEventListener('pointermove', move); cancelAnimationFrame(raf); lastCard = null }
  }, [])
  return <div ref={el} className="cursor-light hidden [@media(hover:hover)_and_(pointer:fine)]:block" aria-hidden />
}
