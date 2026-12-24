import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export default function Dialog({ title, children, onClose, busy = false }: { title: string; children: ReactNode; onClose: () => void; busy?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const dialog = ref.current
    dialog?.showModal()
    return () => { dialog?.close(); previous?.focus() }
  }, [])
  return <dialog className="quest-dialog" ref={ref} aria-labelledby="dialog-title" onCancel={e => { e.preventDefault(); if (!busy) onClose() }}>
    <div className="dialog-title"><div><span className="eyebrow">INFORMATIKA QUEST</span><h2 id="dialog-title">{title}</h2></div><button type="button" className="icon-btn" aria-label="Жабу" disabled={busy} onClick={onClose}><X size={20}/></button></div>{children}
  </dialog>
}
