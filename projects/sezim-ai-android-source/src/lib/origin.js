// 12-кезең: Бірыңғай Ayala AI канондық HTTPS домені (веб, Android APK API, қысқа сілтемелер және медиа).
// Екінші өндірістік сервис қолданылмайды — барлығы осы бір доменнен шығады.
export const CANONICAL_ORIGIN = (
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_CANONICAL_ORIGIN)
  || 'https://cyberquest.kz'
).replace(/\/+$/, '')

export function resolveCanonicalOrigin() {
  if (typeof window !== 'undefined' && /^https?:/i.test(window.location.origin)) {
    const isCapacitor = !!window.Capacitor?.isNativePlatform?.()
    if (!isCapacitor) return window.location.origin
  }
  return CANONICAL_ORIGIN
}
