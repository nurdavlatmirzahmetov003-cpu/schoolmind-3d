// M10 city events: which event runs now, when the next one starts / the current one ends, and the reward bonus.
import { content } from './content';

export type EventDef = (typeof content.events)[number];
const day = (t: Date) => new Date(t.getFullYear(), t.getMonth(), t.getDate());
const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

/** is the event on during the calendar day of `t` */
export function isOn(e: EventDef, t = new Date()) {
  const s = e.schedule, d = day(t);
  if (s.from && d < parse(s.from)) return false;
  if (s.until && d > parse(s.until)) return false;
  if (s.weekdays && !s.weekdays.includes(d.getDay())) return false;
  if (s.monthDays && (d.getDate() < s.monthDays[0] || d.getDate() > s.monthDays[1])) return false;
  return true;
}
/** for a running event: when it ends; otherwise when it next starts (scans the next 60 days); null = never again */
export function window(e: EventDef, t = new Date()): { on: boolean; at: Date | null } {
  const on = isOn(e, t);
  for (let i = 1; i <= 62; i++) { const d = day(new Date(t.getFullYear(), t.getMonth(), t.getDate() + i)); if (isOn(e, d) !== on) return { on, at: d }; }
  return { on, at: null };
}
export const activeEvents = (t = new Date()) => content.events.filter(e => isOn(e, t));
/** the strongest bonus of each kind among the running events (1 = none) */
export function bonus(t = new Date()) {
  const b = { missionGold: 1, missionTokens: 1, missionPassXp: 1, chapterGold: 1 };
  for (const e of activeEvents(t)) for (const k of Object.keys(b) as (keyof typeof b)[]) b[k] = Math.max(b[k], e.bonus[k] ?? 1);
  return b;
}
export function countdown(to: Date, now = new Date()) {
  const s = Math.max(0, (to.getTime() - now.getTime()) / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
  return d > 0 ? `${d} күн ${h} сағ` : h > 0 ? `${h} сағ ${m} мин` : `${m} мин`;
}
