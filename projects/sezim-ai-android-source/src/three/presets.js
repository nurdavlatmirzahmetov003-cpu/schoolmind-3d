// Кейіпкерлердің дайын баптаулары
import { PET_COLORS } from '../data/catalog'

// Макет бойынша: барлығының негізі — ақ-лаванда робот, айырмашылығы — «кит» бөліктерінде
const BASE = { a: '#E7F6FF', b: '#D0EDFF', c: '#9BDAFF', eye: '#62F0FF' }
export const HELPER_PRESETS = {
  robo: { ...BASE, kit: 'robot', name: 'Orbit', type: 'робот', voice: 'Kore' },
  cat: { ...BASE, kit: 'cat', name: 'Milo', type: 'мысық', voice: 'Leda' },
  owl: { ...BASE, kit: 'owl', name: 'Atlas', type: 'үкі', voice: 'Aoede' },
  fox: { a: '#FFF6EF', b: '#F2A56C', c: '#D9743A', eye: '#62F0FF', kit: 'fox', name: 'Ember', type: 'түлкі', voice: 'Puck' },
  unicorn: { ...BASE, kit: 'unicorn', name: 'Nova', type: 'бірмүйізді', voice: 'Zephyr' },
}

export const BOT_PRESETS = {
  study: { ...BASE, kit: 'study', name: 'Білгір', voice: 'Charon' },
  sport: { a: '#F7FCFF', b: '#E1F4FF', c: '#A9DFFF', eye: '#62F0FF', kit: 'sport', name: 'Сергек', voice: 'Puck' },
  psy: { ...BASE, kit: 'psy', name: 'Сезім', voice: 'Leda' },
}

export function petPreset(color = 'lavender') {
  const c = PET_COLORS.find(p => p.id === color) || PET_COLORS[0]
  return { kit: 'robot', a: c.id === 'lavender' ? c.a : c.a, b: c.b, c: c.c || c.b, eye: '#62F0FF', pet: true }
}

// Кезеңге сай дене бөліктері
export function features(stage, kit, pet) {
  const isBot = ['study', 'sport', 'psy'].includes(kit)
  const s = isBot ? 3 : pet ? stage : Math.max(2, stage)
  return {
    arms: s >= 1,
    legs: s >= 2,
    longAntenna: s >= 2,
    core: (pet && s >= 3) || kit === 'psy',
    pads: pet && s >= 3,
    wings: pet && s >= 4,
    halo: pet && s >= 4,
    aura: pet && s >= 4,
    headScale: [1.14, 1.08, 1.02, 1, 1][s],
    bodyScale: [0.8, 0.86, 0.93, 1, 1.03][s],
    scale: [0.82, 0.89, 0.95, 1, 1.04][s],
  }
}
