// Chat shared by the floating widget and the full Nova page: one conversation, two views.
import { api } from './api.js';
import { t, getLang, DEMO, onLang } from './i18n.js';
import { markdown, esc } from './markdown.js';
import { icon, hydrateIcons } from './icons.js';
import { listen, speak, stopSpeaking, onVoiceState, voiceState } from './voice.js';
import { cardsHTML, tickTimers } from './cards.js';

const TOOL_EMOJI = {
  open_app: '🚀', close_app: '🛑', open_url: '🌐', web_search: '🔎', open_path: '📂', find_files: '🗂️',
  media_control: '🎵', system_control: '🖥️', get_system_info: '📊', list_installed_apps: '📦',
  run_powershell: '⌨️', add_task: '✅', remember: '🧠', set_reminder: '⏰', take_screenshot: '📸',
  type_text: '⌨️', press_keys: '🎹', calculate: '🧮', look_at_screen: '👁️', generate_image: '🎨', live_search: '🌐',
  get_weather: '🌦️', daily_briefing: '☀️', make_quiz: '🧠', create_code_project: '💻', run_scene: '🎬',
  focus_timer: '⏱️', translate: '🌍', market_stats: '📈', python_lab: '🐍',
};

const surfaces = [...document.querySelectorAll('[data-surface]')];
const S = { messages: [], busy: false, voiceReplies: true, conversation: false, toast: () => {}, onChange: () => {}, files: [] };

const time = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

// ---------- rendering ----------
function bubbleHTML(m, idx) {
  if (m.role === 'user') return `<div class="bubble">${esc(m.text)}${m.files?.length ? `<div class="att-list in-msg">${m.files.map((f) => `<span class="att">${fileEmoji(f.name)} ${esc(f.name)}</span>`).join('')}</div>` : ''}</div>`;
  let html = `<div class="bubble">${m.typing ? '<span class="typing"><i></i><i></i><i></i></span>' : markdown(m.text)}`;
  if (m.actions?.length) {
    html += `<div class="actions">${m.actions.map((a) => `<div class="action ${a.ok ? '' : 'err'}"><span class="emoji">${TOOL_EMOJI[a.tool] || '⚡'}</span><span>${esc(a.label || a.tool)}</span><small title="${esc(a.detail || '')}">${esc(a.ok ? (a.detail || '✓') : (a.detail || '✕'))}</small></div>`).join('')}</div>`;
  }
  if (m.proposal && !m.proposal.done) {
    html += `<div class="confirm"><b>${icon('shield')} ${t('chat.confirm.title')}</b>${m.proposal.actions.map((a) => `<code>${TOOL_EMOJI[a.type] || '⚡'} ${esc(a.label)}</code>`).join('')}
      <div class="row"><button class="btn btn-glow small" data-confirm="${esc(m.proposal.id)}">${icon('check')} ${t('chat.confirm.run')}</button>
      <button class="btn btn-ghost small" data-cancel="${esc(m.proposal.id)}">${t('chat.confirm.cancel')}</button></div></div>`;
  }
  html += '</div>';
  if (m.cards?.length) html += `<div class="cards">${cardsHTML(m.cards, idx)}</div>`;
  if (m.sticker) html += `<img class="msg-sticker" src="assets/${m.sticker}.png" alt="" />`;
  if (!m.typing && m.text) {
    html += `<div class="msg-meta"><span>${esc(m.time || '')}</span>${m.model ? `<span>· ${esc(m.model)}</span>` : ''}
      <button type="button" data-say title="${t('settings.voice.test')}">${icon('volume')}</button>
      <button type="button" data-copy title="${t('chat.copy')}">${icon('copy')}</button></div>`;
  }
  return html;
}

function msgEl(m, idx) {
  const el = document.createElement('div');
  el.className = `msg ${m.role === 'user' ? 'user' : 'nova'}${m.error ? ' error' : ''}`;
  el.dataset.idx = idx;
  el.innerHTML = (m.role === 'user' ? '' : '<div class="msg-avatar"><img src="assets/nova_logo.png" alt="" /></div>')
    + `<div class="msg-body">${bubbleHTML(m, idx)}</div>`;
  return el;
}

function renderAll() {
  for (const s of surfaces) {
    const box = s.querySelector('[data-messages]');
    box.innerHTML = '';
    S.messages.forEach((m, i) => box.appendChild(msgEl(m, i)));
    box.scrollTop = box.scrollHeight;
  }
  S.onChange(S.messages);
}

function push(m) {
  S.messages.push(m);
  const i = S.messages.length - 1;
  for (const s of surfaces) {
    const box = s.querySelector('[data-messages]');
    box.appendChild(msgEl(m, i));
    box.scrollTop = box.scrollHeight;
  }
  S.onChange(S.messages);
  return i;
}

function update(i, patch) {
  Object.assign(S.messages[i], patch);
  for (const s of surfaces) {
    const box = s.querySelector('[data-messages]');
    const old = box.querySelector(`.msg[data-idx="${i}"]`);
    if (old) old.replaceWith(msgEl(S.messages[i], i));
    box.scrollTop = box.scrollHeight;
  }
}

function welcome() {
  if (!S.messages.length) push({ role: 'nova', text: t('chat.welcome'), time: time(), sticker: 'sticker_wave', local: true });
}

// ---------- chips ----------
export function renderChips() {
  const d = DEMO[getLang()] || DEMO.en;
  const pick = window.NOVA_CLOUD ? [1, 2, 3, 4, 6, 7, 8].map((i) => d.ask[i]).concat([d.org[1]]).filter(Boolean)
    : [d.apps[0], d.system[0], d.apps[1], d.info[0], d.web[0], d.media[0], d.system[1], d.apps[2], d.org[1], d.info[1]];
  for (const s of surfaces) {
    s.querySelector('[data-chips]').innerHTML = pick.map(([e, c]) => `<button type="button" class="chip" data-run="${esc(c)}"><span class="emoji">${e}</span>${esc(c)}</button>`).join('');
  }
}

// ---------- status ----------
function setBusy(on) {
  S.busy = on;
  surfaces.forEach((s) => s.classList.toggle('busy', on));
}

const STATUS_KEY = { idle: 'chat.status.idle', listening: 'chat.status.listening', hearing: 'chat.status.hearing', thinking: 'chat.status.thinking', speaking: 'chat.status.speaking' };

function showStatus(st) {
  const label = t(STATUS_KEY[st] || STATUS_KEY.idle);
  document.querySelectorAll('[data-status] span, #heroState span, #chatState span').forEach((el) => { el.textContent = label; });
  document.querySelectorAll('#heroState, #chatState').forEach((el) => { el.dataset.state = st === 'hearing' ? 'listening' : st; });
  document.getElementById('novaWidget').dataset.state = st;
  const live = st === 'listening' || st === 'hearing';
  document.querySelectorAll('[data-mic]').forEach((b) => {
    b.classList.toggle('live', live);
    b.innerHTML = icon(live ? 'mic-off' : 'mic');
  });
  document.querySelectorAll('[data-listen]').forEach((bar) => {
    bar.classList.toggle('on', live || st === 'thinking' && S.listening);
    bar.querySelector('[data-listen-text]').textContent = label;
  });
}

onVoiceState((st, extra) => {
  if (extra && 'level' in extra) {
    document.querySelectorAll('.wave i').forEach((i, n) => {
      i.style.height = `${6 + Math.abs(Math.sin(n * 1.7 + performance.now() / 120)) * extra.level * 20}px`;
    });
    return;
  }
  showStatus(st);
});

// ---------- core actions ----------
function stickerFor(res) {
  if (res.error) return 'sticker_think';
  if (res.cards?.length) return null;
  if (res.actions?.length && res.actions.every((a) => a.ok)) return 'sticker_success';
  return null;
}

async function handleReply(i, res) {
  update(i, {
    typing: false, text: res.answer || '…', actions: res.actions, proposal: res.proposal, model: res.model,
    error: res.error, time: time(), sticker: stickerFor(res), cards: res.cards || [],
  });
  if (res.actions?.length) window.dispatchEvent(new CustomEvent('nova:actions', { detail: res.actions }));
  if (res.emotion) showEmotion(res.emotion);
  const said = (res.cards || []).filter((c) => c.type === 'translate').map((c) => c.translation).join(' ');
  if (S.voiceReplies && res.speech) await speak(said ? `${res.speech} … ${said}` : res.speech);
  if (S.conversation && !res.proposal && !res.error) startListening(true);
}

export async function send(text, { voice = false } = {}) {
  text = String(text || '').trim();
  const files = S.files.splice(0);
  renderFiles();
  if ((!text && !files.length) || S.busy) return;
  stopSpeaking();
  openWidgetIfHidden();
  push({ role: 'user', text: text || '📎', time: time(), voice, files: files.map((f) => ({ name: f.name })) });
  const i = push({ role: 'nova', typing: true });
  setBusy(true);
  window.dispatchEvent(new CustomEvent('nova:state', { detail: 'thinking' }));
  showStatus('thinking');
  import('./nova3d.js').then((m) => m.setAllAvatars((a) => a.setState('thinking')));
  try {
    const res = await api('send', text, getLang(), files.length ? files : null);
    setBusy(false);
    import('./nova3d.js').then((m) => m.setAllAvatars((a) => a.setState('idle')));
    showStatus('idle');
    await handleReply(i, res);
  } catch (e) {
    setBusy(false);
    showStatus('idle');
    update(i, { typing: false, text: `${t('common.error')}: ${e.message}`, error: true, time: time() });
  }
}

async function confirmPlan(id, run) {
  const m = S.messages.find((x) => x.proposal?.id === id);
  if (m) m.proposal.done = true;
  renderAll();
  const i = push({ role: 'nova', typing: true });
  try {
    const res = await api(run ? 'confirm_plan' : 'cancel_plan', id, getLang());
    await handleReply(i, res);
  } catch (e) {
    update(i, { typing: false, text: `${t('common.error')}: ${e.message}`, error: true, time: time() });
  }
}

// ---------- auto demo: ask a list of questions one after another ----------
let demoRun = 0;
export function demoActive() { return demoRun > 0; }
export function stopDemo() { demoRun = 0; }
export async function runDemo(list, onStep) {
  const id = ++demoRun;
  for (let i = 0; i < list.length; i++) {
    if (demoRun !== id) break;
    onStep?.(i, list.length);
    while (S.busy) await new Promise((r) => setTimeout(r, 300));
    await send(list[i]);
    await new Promise((r) => setTimeout(r, 900));
  }
  if (demoRun === id) demoRun = 0;
  onStep?.(-1, list.length);
}

export async function startListening(auto = false) {
  if (S.busy) return;
  S.listening = true;
  const res = await listen();
  S.listening = false;
  showStatus(voiceState());
  if (res?.cancelled) return;
  if (res?.text) { await send(res.text, { voice: true }); return; }
  if (res?.silence) { if (!auto) S.toast(t('chat.nothingHeard')); return; }
  if (res?.error && res.error !== 'busy') S.toast(res.error, 'err');
}

export async function newChat() {
  stopSpeaking();
  await api('clear_chat').catch(() => {});
  S.messages = [];
  renderAll();
  welcome();
}

function openWidgetIfHidden() {
  const onChatPage = document.getElementById('view-chat')?.classList.contains('active');
  if (!onChatPage) document.getElementById('novaWidget').classList.add('open');
}

export function setVoiceReplies(on) {
  S.voiceReplies = !!on;
  document.querySelectorAll('[data-toggle="voice-replies"]').forEach((el) => { el.checked = S.voiceReplies; });
  document.querySelectorAll('[data-toggle-btn="voice-replies"]').forEach((b) => {
    b.classList.toggle('on', S.voiceReplies);
    b.innerHTML = icon(S.voiceReplies ? 'volume' : 'volume-off');
  });
  if (!on) stopSpeaking();
}
export const voiceReplies = () => S.voiceReplies;

export function setConversation(on) {
  S.conversation = !!on;
  document.querySelectorAll('[data-toggle="conversation"]').forEach((el) => { el.checked = S.conversation; });
  S.toast(t(on ? 'chat.conversation.on' : 'chat.conversation.off'));
  if (on && voiceState() === 'idle') startListening(true);
}

// ---------- attachments (documents, images) ----------
const ACCEPT = /\.(pdf|png|jpe?g|webp|gif|txt|md|csv|json|docx|py|js|ts|html|css|xml|log|java|c|cpp)$/i;
function fileEmoji(name) {
  return /\.pdf$/i.test(name) ? '📕' : /\.(png|jpe?g|webp|gif)$/i.test(name) ? '🖼️' : /\.docx$/i.test(name) ? '📘' : /\.(csv|json)$/i.test(name) ? '📊' : '📄';
}
function renderFiles() {
  document.querySelectorAll('[data-files]').forEach((box) => {
    box.innerHTML = S.files.map((f, i) => `<span class="att">${fileEmoji(f.name)} ${esc(f.name)} <small>${(f.size / 1024).toFixed(0)} KB</small><button type="button" data-unattach="${i}">✕</button></span>`).join('');
    box.hidden = !S.files.length;
  });
}
export async function addFiles(list) {
  for (const file of [...list].slice(0, 5)) {
    if (!ACCEPT.test(file.name) && !file.type.startsWith('image/')) { S.toast(`${file.name}: ${t('chat.badFile')}`, 'err'); continue; }
    if (file.size > 15 * 1024 * 1024) { S.toast(`${file.name}: > 15 MB`, 'err'); continue; }
    const data = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.readAsDataURL(file); });
    S.files.push({ name: file.name || 'image.png', mime: file.type, size: file.size, data });
  }
  S.files = S.files.slice(-5);
  renderFiles();
  openWidgetIfHidden();
}

// ---------- wiring ----------
export function initChat({ messages = [], toast, onChange }) {
  S.toast = toast || S.toast;
  S.onChange = onChange || S.onChange;
  S.messages = messages.map((m) => ({ role: m.role === 'user' ? 'user' : 'nova', text: m.text, time: m.time, cards: m.cards || [] }));
  renderAll();
  welcome();
  renderChips();
  showStatus('idle');

  for (const s of surfaces) {
    const form = s.querySelector('[data-form]');
    const input = s.querySelector('[data-input]');
    const grow = () => { input.style.height = 'auto'; input.style.height = `${Math.min(160, input.scrollHeight)}px`; };
    input.addEventListener('input', grow);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = input.value;
      input.value = '';
      grow();
      send(v);
    });
    s.querySelector('[data-mic]').addEventListener('click', () => startListening());
  }

  document.addEventListener('click', (e) => {
    const qz = e.target.closest('[data-quiz]');
    if (qz) {
      const [mi, ci] = qz.dataset.quiz.split(':').map(Number);
      const card = S.messages[mi]?.cards?.[ci];
      if (card) { card.state ||= { picked: {} }; card.state.picked[qz.dataset.q] = Number(qz.dataset.o); update(mi, {}); }
      return;
    }
    const qr = e.target.closest('[data-quiz-reset]');
    if (qr) {
      const [mi, ci] = qr.dataset.quizReset.split(':').map(Number);
      const card = S.messages[mi]?.cards?.[ci];
      if (card) { card.state = { picked: {} }; update(mi, {}); }
      return;
    }
    const sp = e.target.closest('[data-speak-text]');
    if (sp) { speak(sp.dataset.speakText); return; }
    const ct = e.target.closest('[data-copy-text]');
    if (ct) { navigator.clipboard?.writeText(ct.dataset.copyText).then(() => S.toast(t('chat.copied'), 'ok')).catch(() => {}); return; }
    const op = e.target.closest('[data-open-path]');
    if (op) { api('open_path', op.dataset.openPath).catch((er) => S.toast(er.message, 'err')); return; }
    const rr = e.target.closest('[data-py-rerun]');
    if (rr) {
      const box = rr.closest('[data-code-card]').querySelector('[data-code-out]');
      box.textContent = '▶ …'; rr.disabled = true;
      api('python_rerun', rr.dataset.pyRerun).then((c) => {
        box.innerHTML = c.type === 'code' ? `${esc(c.output || '')}${c.error ? `<span class="cd-err">${esc(c.error)}</span>` : ''}` : esc(c.error || '');
      }).catch((er) => { box.textContent = er.message; }).finally(() => { rr.disabled = false; });
      return;
    }
    const vs = e.target.closest('[data-py-vscode]');
    if (vs) { api('open_in_vscode', vs.dataset.pyVscode).catch((er) => S.toast(er.message, 'err')); return; }
    const lb = e.target.closest('[data-lightbox]');
    if (lb) { openLightbox(lb.dataset.lightbox); return; }
    const ts = e.target.closest('[data-timer-stop]');
    if (ts) { const box = ts.closest('[data-timer-end]'); box.dataset.stopped = '1'; box.classList.add('stopped'); return; }
    const un = e.target.closest('[data-unattach]');
    if (un) { S.files.splice(Number(un.dataset.unattach), 1); renderFiles(); return; }
    const src = e.target.closest('a.src, a.md-link, a.wl');
    if (src) { e.preventDefault(); api('open_link', src.dataset.url || src.href).catch(() => window.open(src.href, '_blank')); return; }
    const run = e.target.closest('[data-run]');
    if (run) {
      run.classList.remove('run'); void run.offsetWidth; run.classList.add('run');
      send(run.dataset.run);
      return;
    }
    const c = e.target.closest('[data-confirm]');
    if (c) return confirmPlan(c.dataset.confirm, true);
    const x = e.target.closest('[data-cancel]');
    if (x) return confirmPlan(x.dataset.cancel, false);
    const say = e.target.closest('[data-say]');
    if (say) {
      const m = S.messages[say.closest('.msg')?.dataset.idx];
      if (m) speak(m.text.replace(/[*#`>|_]/g, ''));
      return;
    }
    const copy = e.target.closest('[data-copy]');
    if (copy) {
      const m = S.messages[copy.closest('.msg')?.dataset.idx];
      if (m) navigator.clipboard?.writeText(m.text).then(() => S.toast(t('chat.copied'), 'ok')).catch(() => {});
      return;
    }
  });

  for (const s of surfaces) {
    s.querySelector('[data-attach]')?.addEventListener('click', () => s.querySelector('[data-file-input]').click());
    s.querySelector('[data-file-input]')?.addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; });
    s.addEventListener('dragover', (e) => { e.preventDefault(); s.classList.add('dropping'); });
    s.addEventListener('dragleave', (e) => { if (!s.contains(e.relatedTarget)) s.classList.remove('dropping'); });
    s.addEventListener('drop', (e) => { e.preventDefault(); s.classList.remove('dropping'); if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files); });
    s.querySelector('[data-input]').addEventListener('paste', (e) => {
      const files = [...(e.clipboardData?.files || [])];
      if (files.length) { e.preventDefault(); addFiles(files); }
    });
  }
  setInterval(() => tickTimers((label) => {
    const msg = `⏱️ ${label}: ${t('card.timer.done')}`;
    S.toast(msg, 'ok');
    if (S.voiceReplies) speak(msg.replace('⏱️', ''));
  }), 1000);
  document.querySelectorAll('[data-toggle="conversation"]').forEach((el) => el.addEventListener('change', () => setConversation(el.checked)));

  onLang(() => {
    renderChips();
    if (S.messages.length === 1 && S.messages[0].local) { S.messages = []; renderAll(); welcome(); } else renderAll();
    showStatus(voiceState());
  });
  hydrateIcons();
}

function openLightbox(url) {
  let box = document.getElementById('lightbox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'lightbox';
    box.className = 'lightbox';
    box.addEventListener('click', () => box.classList.remove('on'));
    document.body.appendChild(box);
  }
  box.innerHTML = `<img src="${esc(url)}" alt="" />`;
  box.classList.add('on');
}

// ---------- emotions: the 3D face reacts + an emoji pops over every Nova avatar ----------
const MOOD_EMOJI = { happy: '😊', laugh: '😂', surprised: '😮', sad: '🥺', love: '💖', proud: '😎', wink: '😉', calm: '🙂' };
export function showEmotion(mood) {
  import('./nova3d.js').then((m) => m.setAllAvatars((a) => a.setEmotion?.(mood, 8)));
  const emoji = MOOD_EMOJI[mood];
  if (!emoji) return;
  document.querySelectorAll('.avatar-host').forEach((host) => {
    if (!host.offsetParent) return;
    const el = document.createElement('span');
    el.className = `mood-pop mood-${mood}`;
    el.textContent = emoji;
    host.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  });
}
