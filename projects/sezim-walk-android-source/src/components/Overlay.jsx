// Толық экранды 3D сахна мен оның үстіндегі панельдер үшін: бет контейнерінің transform/z-index қабатынан шығарып,
// #root ішіне (оқиғалар R3F eventSource-қа жетуі үшін) порталмен салады.
import { createPortal } from 'react-dom'

export default function Overlay({ children, className = '' }) {
  const root = typeof document !== 'undefined' ? document.getElementById('root') : null
  if (!root) return null
  return createPortal(<div className={className}>{children}</div>, root)
}
