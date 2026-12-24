// Interactive cards returned by Nova's tools: weather, briefing, quiz, image, sources, timer, translate,
// project, scene, screen, math. Pure HTML builders + one delegated click handler.
import { t, getLang } from './i18n.js';
import { esc, markdown } from './markdown.js';
import { icon } from './icons.js';

const locale = () => ({ en: 'en-GB', ru: 'ru-RU', kk: 'kk-KZ' }[getLang()] || 'en-GB');
const dayName = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString(locale(), { weekday: 'short' });

function weather(c, compact = false) {
  if (!c || c.error) return `<div class="wx-err">🌡️ ${esc(c?.error || '—')}</div>`;
  const days = (c.days || []).map((d) => `<div class="wx-day"><small>${esc(dayName(d.date))}</small><span class="emoji">${d.emoji}</span><b>${d.max}°</b><i>${d.min}°</i>${d.rain != null ? `<em>💧${d.rain}%</em>` : ''}</div>`).join('');
  return `<div class="wx ${c.day ? 'day' : 'night'} ${compact ? 'compact' : ''}">
    <div class="wx-now"><span class="wx-emoji emoji">${c.emoji}</span><div><b class="wx-temp">${c.temp}°</b><span class="wx-text">${esc(c.text)}</span></div>
      <div class="wx-place"><b>${esc(c.city)}</b><small>${esc(c.country || '')}</small></div></div>
    <div class="wx-meta"><span>🤗 ${t('card.feels')} ${c.feels}°</span><span>💧 ${c.humidity}%</span><span>🌬️ ${c.wind} km/h</span></div>
    ${compact ? '' : `<div class="wx-days">${days}</div>`}</div>`;
}

function briefing(c) {
  const date = new Date(`${c.date}T12:00:00`).toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' });
  const pc = c.pc || {};
  const bar = (label, v, emoji) => v == null ? '' : `<div class="br-bar"><span>${emoji} ${label}</span><i><b style="width:${Math.min(100, v)}%"></b></i><em>${Math.round(v)}%</em></div>`;
  return `<div class="card-x briefing"><div class="br-head"><span class="emoji">☀️</span><div><b>${t('card.briefing')}</b><small>${esc(date)} · ${esc(c.time)}</small></div></div>
    ${weather(c.weather, true)}
    <div class="br-grid">
      <div class="br-box"><h5>✅ ${t('card.tasks')} <em>${c.task_count}</em></h5>${c.tasks.length ? `<ul>${c.tasks.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p>${t('card.noTasks')}</p>`}</div>
      <div class="br-box"><h5>⏰ ${t('card.reminders')}</h5>${c.reminders.length ? `<ul>${c.reminders.map((r) => `<li>${esc(r.title)} <small>${esc((r.due || '').slice(11, 16))}</small></li>`).join('')}</ul>` : `<p>—</p>`}</div>
      <div class="br-box"><h5>💻 ${t('card.pc')}</h5>${bar('CPU', pc.cpu, '⚙️')}${bar('RAM', pc.ram, '🧠')}${bar('Disk', pc.disk, '💽')}${bar(t('live.battery'), pc.battery, pc.plugged ? '⚡' : '🔋')}</div>
    </div></div>`;
}

function quiz(c, key) {
  const st = c.state || (c.state = { picked: {} });
  const answered = Object.keys(st.picked).length;
  const score = Object.entries(st.picked).filter(([i, p]) => c.questions[i].answer === p).length;
  const done = answered === c.questions.length;
  const qs = c.questions.map((q, i) => {
    const picked = st.picked[i];
    const opts = q.options.map((o, j) => {
      let cls = '';
      if (picked != null) cls = j === q.answer ? 'right' : j === picked ? 'wrong' : 'dim';
      return `<button class="qz-opt ${cls}" data-quiz="${key}" data-q="${i}" data-o="${j}" ${picked != null ? 'disabled' : ''}><b>${'ABCD'[j]}</b><span>${esc(o)}</span></button>`;
    }).join('');
    return `<div class="qz-q ${picked != null ? 'done' : ''}"><p><em>${i + 1}</em>${esc(q.q)}</p><div class="qz-opts">${opts}</div>
      ${picked != null ? `<div class="qz-exp ${picked === q.answer ? 'ok' : 'bad'}">${picked === q.answer ? '🎉' : '💡'} ${esc(q.explain || '')}</div>` : ''}</div>`;
  }).join('');
  const pct = Math.round((score / c.questions.length) * 100);
  return `<div class="card-x quiz"><div class="qz-head"><span class="emoji">🧠</span><div><b>${esc(c.title)}</b><small>${esc(c.difficulty || '')} · ${c.questions.length} ${t('card.quiz.questions')}</small></div>
    <div class="qz-score"><b>${score}</b>/${c.questions.length}</div></div>
    <div class="qz-progress"><i style="width:${(answered / c.questions.length) * 100}%"></i></div>${qs}
    ${done ? `<div class="qz-final"><span class="emoji">${pct >= 80 ? '🏆' : pct >= 50 ? '👏' : '📚'}</span><b>${pct}%</b><span>${t(pct >= 80 ? 'card.quiz.great' : pct >= 50 ? 'card.quiz.good' : 'card.quiz.study')}</span>
      <button class="btn btn-ghost small" data-quiz-reset="${key}">${icon('refresh')} ${t('card.quiz.again')}</button></div>` : ''}</div>`;
}

function sources(c) {
  if (!c.sources?.length) return '';
  return `<div class="card-x sources"><h5>🌐 ${t('card.sources')}${c.searches?.length ? ` <small>“${esc(c.searches[0])}”</small>` : ''}</h5>
    <div class="src-list">${c.sources.map((s, i) => `<a class="src" href="${esc(s.url)}" data-url="${esc(s.url)}"><em>${i + 1}</em><img src="https://www.google.com/s2/favicons?sz=32&domain=${encodeURIComponent(s.title)}" alt="" loading="lazy" onerror="this.remove()" /><span>${esc(s.title)}</span></a>`).join('')}</div></div>`;
}

function timer(c) {
  return `<div class="card-x timer" data-timer-end="${c.ends_at}" data-timer-total="${c.minutes * 60}" data-timer-label="${esc(c.label)}">
    <div class="tr-ring"><svg viewBox="0 0 120 120"><circle class="tr-track" cx="60" cy="60" r="52"/><circle class="tr-val" cx="60" cy="60" r="52" stroke-dasharray="326.7" stroke-dashoffset="0"/></svg>
      <div class="tr-mid"><b data-timer-left>--:--</b><small>${esc(c.label)}</small></div></div>
    <div class="tr-side"><span class="tr-kicker">⏱️ ${t('card.timer.title')}</span><b class="tr-total">${c.minutes} ${t('card.timer.min')}</b>
      <button class="btn btn-ghost small" data-timer-stop>${icon('x')} ${t('card.timer.stop')}</button></div></div>`;
}

function translate(c, key) {
  return `<div class="card-x translate"><div class="tl-row"><small>${esc(c.source_language || '')}</small><p>${esc(c.source)}</p></div>
    <div class="tl-arrow">${icon('arrow-right')}</div>
    <div class="tl-row target"><small>${esc(c.target)}</small><p>${esc(c.translation)}</p>${c.transliteration ? `<i>${esc(c.transliteration)}</i>` : ''}</div>
    <div class="tl-tools"><button class="btn btn-glow small" data-speak-text="${esc(c.translation)}">${icon('volume')} ${t('card.translate.speak')}</button>
      <button class="btn btn-ghost small" data-copy-text="${esc(c.translation)}">${icon('copy')} ${t('chat.copy')}</button></div></div>`;
}

function image(c) {
  return `<div class="card-x image"><button class="img-open" data-lightbox="${esc(c.url)}"><img src="${esc(c.url)}" alt="${esc(c.prompt)}" loading="lazy" /></button>
    <div class="img-meta"><span>🎨 ${esc(c.prompt).slice(0, 140)}</span><a class="btn btn-ghost small" href="${esc(c.url)}" download>${icon('download')} ${t('card.image.save')}</a></div></div>`;
}

function project(c) {
  return `<div class="card-x project"><div class="pj-head"><span class="emoji">💻</span><div><b>${esc(c.name)}</b><small>${esc(c.path)}</small></div>
    <button class="btn btn-glow small" data-open-path="${esc(c.path)}">${icon('folder')} ${t('common.open')}</button></div>
    <ul class="pj-files">${c.files.map((f) => `<li>${/\.py$/.test(f) ? '🐍' : /\.(js|ts)$/.test(f) ? '🟨' : /\.html?$/.test(f) ? '🌐' : /\.css$/.test(f) ? '🎨' : /\.md$/i.test(f) ? '📘' : '📄'} <code>${esc(f)}</code></li>`).join('')}</ul>
    ${c.run_hint ? `<div class="pj-run">▶ <code>${esc(c.run_hint)}</code></div>` : ''}</div>`;
}

function scene(c) {
  return `<div class="card-x scene"><span class="sc-emoji emoji">${c.emoji}</span><div><b>${t('card.scene')}: ${esc(c.scene)}</b>
    <div class="sc-steps">${c.steps.map((s) => `<span class="${s.ok ? 'ok' : 'bad'}">${s.ok ? '✓' : '✕'} ${esc(s.label)}</span>`).join('')}</div></div></div>`;
}

function screen(c) {
  return `<div class="card-x screen"><button class="img-open" data-lightbox="${esc(c.image)}"><img src="${esc(c.image)}" alt="" loading="lazy" /></button>
    <small>👁️ ${t('card.screen')}: ${esc(c.question)}</small></div>`;
}

function math(c) {
  return `<div class="card-x math"><span class="emoji">🧮</span><code>${esc(String(c.expression).replace(/\*\*/g, '^').replace(/\*/g, '×').replace(/\//g, '÷'))}</code><b>= ${esc(Number(c.result).toLocaleString(locale(), { maximumFractionDigits: 10 }))}</b></div>`;
}

function spark(points, up) {
  const vals = points.map((p) => p[1]);
  const lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
  const w = 220, h = 64;
  const xy = vals.map((v, i) => [(i / Math.max(1, vals.length - 1)) * w, h - 6 - ((v - lo) / span) * (h - 12)]);
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
  const col = up ? '#3dffb4' : '#ff5c7a';
  const id = `g${Math.random().toString(36).slice(2, 8)}`;
  return `<svg class="mk-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".35"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
    <path d="${line}L${w},${h}L0,${h}Z" fill="url(#${id})"/><path d="${line}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${xy[xy.length - 1][0]}" cy="${xy[xy.length - 1][1]}" r="3.5" fill="${col}"/></svg>`;
}

function market(c) {
  const fmt = (v, unit) => (unit === '$' ? '$' : '') + Number(v).toLocaleString(locale(), { maximumFractionDigits: v > 1000 ? 0 : 2 }) + (unit === '₸' ? ' ₸' : '');
  return `<div class="card-x market"><h5>📈 ${t('card.market')} <small>${c.days} ${t('card.days')} · ${esc(c.date)}</small></h5><div class="mk-grid">${c.items.map((i) => `
    <div class="mk ${i.change >= 0 ? 'up' : 'down'}"><div class="mk-top"><span class="mk-emoji emoji">${esc(i.emoji)}</span><b>${esc(i.label)}</b><em>${i.change >= 0 ? '▲' : '▼'} ${Math.abs(i.change)}%</em></div>
      <div class="mk-val">${fmt(i.value, i.unit)}</div>${spark(i.points, i.change >= 0)}
      <div class="mk-range"><span>min ${fmt(i.min, i.unit)}</span><span>max ${fmt(i.max, i.unit)}</span></div></div>`).join('')}</div></div>`;
}

export function webLinks(c) {
  if (!c?.links?.length) return '';
  return `<div class="web-links"><span class="wl-title">🌐 ${t('card.web')}</span>${c.links.map((l) => `<a class="wl" href="${esc(l.url)}" data-url="${esc(l.url)}" title="${esc(l.url)}"><span class="emoji">${esc(l.icon || '🔗')}</span>${esc(l.title)}<i>↗</i></a>`).join('')}</div>`;
}

export function renderCard(c, key) {
  const html = renderCardBody(c, key);
  if (!html) return '';
  const links = c.type === 'briefing' ? webLinks(c.weather) : webLinks(c);
  return links ? html.replace(/<\/div>\s*$/, `${links}</div>`) : html;
}

function pyHighlight(src) {
  // One pass over the raw source: comments, strings, keywords and numbers are wrapped separately,
  // so markup is never matched twice.
  const KW = new Set('def return for while in if elif else import from as class try except finally with lambda yield break continue pass and or not is None True False print range len global'.split(' '));
  const TOKEN = /(#.*$)|([rbfu]?"(?:\\.|[^"\\])*"|[rbfu]?'(?:\\.|[^'\\])*')|\b([A-Za-z_]\w*)\b|\b(\d+(?:\.\d+)?)\b/gm;
  let out = '', last = 0;
  src.replace(TOKEN, (m, com, str, word, num, at) => {
    out += esc(src.slice(last, at));
    if (com) out += `<i class="py-c">${esc(com)}</i>`;
    else if (str) out += `<span class="py-s">${esc(str)}</span>`;
    else if (word) out += KW.has(word) ? `<b class="py-k">${word}</b>` : esc(word);
    else out += `<span class="py-n">${num}</span>`;
    last = at + m.length;
    return m;
  });
  return out + esc(src.slice(last));
}

function codeCard(c) {
  const lines = c.code.split('\n').length;
  return `<div class="card-x code ${c.ok ? 'ok' : 'fail'}" data-code-card>
    <div class="cd-head"><span class="emoji">🐍</span><div><b>${esc(c.title)}.py</b><small>${esc(c.path)}</small></div>
      <span class="cd-badge">${c.ok ? '✓ OK' : '✕ Error'} · ${c.ms} ms</span></div>
    ${c.task ? `<p class="cd-task">📝 ${esc(c.task)}</p>` : ''}
    <details ${lines <= 30 ? 'open' : ''}><summary>${t('card.code.source')} · ${lines} ${t('card.code.lines')}</summary><pre class="cd-src"><code>${pyHighlight(c.code)}</code></pre></details>
    <div class="cd-term"><div class="cd-term-bar"><i></i><i></i><i></i><span>${t('card.code.output')}</span></div>
      <pre data-code-out>${esc(c.output || '')}${c.error ? `<span class="cd-err">${esc(c.error)}</span>` : ''}${!c.output && !c.error ? '—' : ''}</pre></div>
    <div class="cd-tools"><button class="btn btn-glow small" data-py-rerun="${esc(c.path)}">${icon('play')} ${t('card.code.rerun')}</button>
      <button class="btn btn-ghost small" data-py-vscode="${esc(c.path)}">${icon('code')} VS Code</button>
      <button class="btn btn-ghost small" data-copy-text="${esc(c.code)}">${icon('copy')} ${t('chat.copy')}</button></div></div>`;
}

function renderCardBody(c, key) {
  switch (c?.type) {
    case 'code': return codeCard(c);
    case 'open': return openCard(c);
    case 'weather': return `<div class="card-x">${weather(c)}</div>`;
    case 'briefing': return briefing(c);
    case 'quiz': return quiz(c, key);
    case 'sources': return sources(c);
    case 'timer': return timer(c);
    case 'translate': return translate(c, key);
    case 'image': return image(c);
    case 'project': return project(c);
    case 'scene': return scene(c);
    case 'screen': return screen(c);
    case 'math': return math(c);
    case 'market': return market(c);
    default: return '';
  }
}

// ---------- timers ----------
const fired = new Set();
export function tickTimers(onDone) {
  document.querySelectorAll('[data-timer-end]').forEach((el) => {
    const end = Number(el.dataset.timerEnd), total = Number(el.dataset.timerTotal);
    const left = Math.max(0, Math.round((end - Date.now()) / 1000));
    const m = Math.floor(left / 60), s = left % 60;
    el.querySelector('[data-timer-left]').textContent = el.dataset.stopped ? '⏹' : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    el.querySelector('.tr-val').style.strokeDashoffset = String(326.7 * (1 - left / total));
    el.classList.toggle('finished', left === 0);
    if (left === 0 && !fired.has(end)) {
      fired.add(end);
      // Timers that ended long ago (restored from history) finish silently.
      if (!el.dataset.stopped && Date.now() - end < 5000) onDone?.(el.dataset.timerLabel);
    }
  });
}

export function cardsHTML(cards, msgIdx) {
  return (cards || []).map((c, i) => renderCard(c, `${msgIdx}:${i}`)).filter(Boolean).join('');
}

export { markdown };

// Web/phone version: a site Nova wants to open becomes a big button (browsers allow tabs only from a tap).
function openCard(c) {
  let host = '';
  try { host = new URL(c.url).hostname.replace(/^www\./, ''); } catch { /* ignore */ }
  const label = c.label || host || c.url;
  return `<a class="open-card wl" href="${esc(c.url)}" data-url="${esc(c.url)}" target="_blank" rel="noopener">
    <span class="oc-ico">🌐</span><span class="oc-txt"><b>${esc(label)}</b><small>${esc(host)}</small></span><span class="oc-go">↗</span></a>`;
}
