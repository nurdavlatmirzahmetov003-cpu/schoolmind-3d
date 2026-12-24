// ЖИ жасаған мазмұнға шағым (Google Play ЖИ мазмұны саясаты): әкімші панеліне «ақау» ретінде түседі
import { api } from './api'
export async function reportAi(text, where) {
  if (!confirm('Бұл ЖИ жауабы орынсыз, қате не қауіпті ме? Әкімшіге шағым жіберейін бе?')) return false
  try { await api('/api/feedback', { kind: 'bug', text: `ЖИ жауабына шағым (${where}): ` + String(text).slice(0, 1500), page: where }); return true } catch { alert('Жіберілмеді. Интернетті тексеріп, қайта көр.'); return false }
}
