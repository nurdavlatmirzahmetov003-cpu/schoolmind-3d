// v55 · «Маскты тап» round report: XP for every player (academy_events kind "mask", replayed into the profile by
// /api/academy like every other award) and a short report to the class teacher's cabinet (cq_messages "system").
import crypto from 'node:crypto';
import { env } from './site-cf-env.mjs';

export function saveMaskRound(r, end) {
  const db = env.DB?.native; if (!db) return;
  const at = Date.now(), id = `${r.classId}:${end.startedAt || at}`;
  const ev = db.prepare('INSERT OR IGNORE INTO academy_events (player_id,kind,content_id,detail,created_at) VALUES (?,?,?,?,?)');
  for (const p of end.players) {
    const won = (p.role === 'mask') === (end.winner === 'mask');
    ev.run(p.id, 'mask', id, JSON.stringify({ xp: p.xp, won, role: p.role, tasks: p.tasks, traces: p.traces, at }), at);
  }
  const cls = db.prepare('SELECT owner_id,title FROM academy_classes WHERE id=?').get(r.classId); if (!cls) return;
  const masks = end.masks.map(m => m.name).join(', '), mins = Math.round((end.length || 0) / 60000);
  const lines = [
    `Сынып: ${cls.title} · ${end.players.length} ойыншы · ${mins} мин.`,
    `Нәтиже: ${end.winner === 'town' ? 'қала жеңді' : 'Маск жеңді'} — ${end.why}`,
    `Маск: ${masks}.`,
    end.mvp.detective ? `Үздік детектив: ${end.mvp.detective.name}.` : '',
    end.mvp.tasks ? `Ең көп тапсырма: ${end.mvp.tasks.name} (${end.mvp.tasks.n}).` : '',
    '',
    ...end.players.map(p => `• ${p.name}: ${p.role === 'mask' ? 'Маск' : 'детектив'}, тапсырма ${p.tasks}, із ${p.traces}${p.cleared ? ', кінәсіз айыпталды' : ''}, +${p.xp} XP`),
  ].filter((l, i) => l || i === 5);
  db.prepare('INSERT INTO cq_messages (id,from_id,to_id,kind,title,body,meta,created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(crypto.randomUUID(), null, cls.owner_id, 'system', 'Маскты тап · раунд қорытындысы', lines.join('\n').slice(0, 1200), JSON.stringify({ mask: id }), at);
}
