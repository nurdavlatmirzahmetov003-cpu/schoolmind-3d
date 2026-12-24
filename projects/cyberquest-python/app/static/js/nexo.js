import {requireSession} from './auth-session.js?v=1';
import {preferences} from './preferences.js?v=5';
import {reveal} from './motion.js?v=1';

const robot = '/static/assets/nexo/avatar-reference.webp';
const icons = {
  attach: '<path d="m8 13 6-6a3 3 0 0 1 4 4l-8 8a5 5 0 0 1-7-7l9-9"/><path d="m7 15 7-7"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-4 0h8"/>',
  audio: '<path d="M2 11v2m4-5v8m4-12v16m4-13v10m4-9v8m4-5v2"/>',
  send: '<path d="m3 10 18-7-7 18-3-8-8-3Zm8 3 10-10"/>',
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;

const sourceLabel = source => source === 'ai' ? 'AI жауабы' : 'Оқу нұсқаулығы';
const updates = 'BroadcastChannel' in window ? new BroadcastChannel('cyberquest-nexo') : null;

function routeContext() {
  const task = document.querySelector('#modal[open]');
  if (task?.querySelector('#mission-form')) return 'mission';
  if (task?.querySelector('#lesson-form')) return 'firewall';
  const [, area, id, lesson] = location.pathname.split('/');
  if (area === 'labs') return id ? 'lab:' + id : 'labs';
  if (area === 'learning-path') {
    if (!id) return 'learning';
    if (lesson || ['practice', 'video'].includes(routeSection())) return `lesson:${id}-${lesson || '1'}`;
    return 'module:' + id;
  }
  const saved = new URLSearchParams(location.search).get('topic');
  return area === 'nexo' ? saved : null;
}

function routeSection() {
  const section = document.querySelector('[data-lesson-section][aria-selected=true]')?.dataset.lessonSection;
  if (section) return section;
  const lab = document.querySelector('.lab-page-tabs [aria-current]')?.dataset.labView;
  return ['overview', 'challenges', 'leaderboard'].includes(lab) ? lab : null;
}

async function request(path = '', body, method = body ? 'POST' : 'GET') {
  const response = await fetch('/api/nexo' + path, {
    method,
    ...(body && {headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)})
  });
  requireSession(response);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(typeof data.detail === 'string' ? data.detail : 'NEXO-ға қосылу мүмкін болмады.');
    error.status = response.status;
    throw error;
  }
  return data;
}

function makeChat(host, composer, {onOverview, onMission, inDrawer = false}) {
  host.innerHTML = `<div class="nexo-chat nexo-frame">
    <div class="nexo-chat-toolbar"><span class="nexo-chat-label">Сұхбат</span><button class="nexo-history" type="button" hidden>Бұрынғы хабарлар</button><button class="nexo-reset" type="button" hidden>Тазарту</button></div>
    <div class="nexo-reset-prompt" hidden role="group" aria-label="Сұхбатты тазартуды растау">
      <p>Осы профильдің NEXO сұхбат тарихы өшіріледі.</p><button type="button" data-reset-confirm>Тарихты өшіру</button><button type="button" data-reset-cancel>Болдырмау</button>
    </div>
    <div class="nexo-log" role="log" aria-live="polite" aria-label="NEXO хабарлары" tabindex="0"></div>
    <p class="nexo-typing" role="status" hidden><span aria-hidden="true">● ● ●</span> NEXO жауап дайындап жатыр…</p>
  </div>`;
  const contextSelect = '<label class="nexo-context"><span>Оқу тақырыбы</span><select aria-label="Оқу тақырыбы"><option value="">Ағымдағы бөлім</option></select></label>';
  composer.innerHTML = `<div class="nexo-compose">
    ${inDrawer ? '<div class="nexo-compose-meta">' + contextSelect + '<label class="nexo-suggestion-toggle"><input type="checkbox" checked> Сұрақтар</label></div>' : ''}
    <form class="nexo-message-form">
      ${inDrawer ? '' : `<details class="nexo-topic-picker"><summary aria-label="Оқу тақырыбын таңдау" title="Оқу тақырыбын таңдау">${icon('attach')}</summary>${contextSelect}</details>`}
      <input type="text" aria-label="NEXO-ға сұрақ" placeholder="Сұрағыңызды жазыңыз…" maxlength="1600" required autocomplete="off">
      <button type="button" class="nexo-speech" title="Жауапты дауыстап оқу" aria-label="Жауапты дауыстап оқу">${icon('audio')}</button>
      <button type="button" class="nexo-mic" title="Дауыспен енгізу" aria-label="Дауыспен енгізу" aria-pressed="false">${icon('mic')}</button>
      <button type="submit" class="nexo-send" aria-label="Жіберу">${icon('send')}</button>
    </form>
    <span class="nexo-engine">Қосылуда…</span>
    <p class="nexo-status" role="status"></p>
  </div>`;
  const log = host.querySelector('.nexo-log');
  const older = host.querySelector('.nexo-history');
  const typing = host.querySelector('.nexo-typing');
  const context = composer.querySelector('select');
  const form = composer.querySelector('form');
  const input = form.querySelector('input');
  const submit = form.querySelector('.nexo-send');
  const speech = form.querySelector('.nexo-speech');
  const mic = form.querySelector('.nexo-mic');
  const status = composer.querySelector('.nexo-status');
  const engine = composer.querySelector('.nexo-engine');
  const topicPicker = composer.querySelector('.nexo-topic-picker');
  const reset = host.querySelector('.nexo-reset');
  const resetPrompt = host.querySelector('.nexo-reset-prompt');
  const confirmReset = resetPrompt.querySelector('[data-reset-confirm]');
  const suggestionsToggle = composer.querySelector('.nexo-suggestion-toggle input');
  const brief = inDrawer ? host.parentElement.querySelector('.nexo-context-brief') : null;
  const clock = new Intl.DateTimeFormat('kk-KZ', {hour: '2-digit', minute: '2-digit'});
  const recognitionType = window.SpeechRecognition || window.webkitSpeechRecognition;
  let turns = [], greeting = '', pending = '', busy = false, loading = false, pageMore = false, recognition;
  let settings = {suggestions: true, expanded: false, generation: 0};
  let contextVersion = 0;
  let refreshHistory = false;

  function applySettings(values) {
    settings = values;
    if (suggestionsToggle) suggestionsToggle.checked = values.suggestions;
    const panel = composer.closest('#nexo-drawer');
    if (panel) {
      panel.dataset.expanded = String(values.expanded);
      const expand = panel.querySelector('.nexo-expand');
      expand.setAttribute('aria-pressed', String(values.expanded));
      expand.setAttribute('aria-label', values.expanded ? 'Ықшам панельге ауысу' : 'Панельді кеңейту');
      expand.title = expand.getAttribute('aria-label');
      expand.textContent = values.expanded ? '▣' : '□';
    }
  }

  async function updateContext() {
    if (!brief) return;
    const version = ++contextVersion;
    const key = context.value || routeContext() || 'general';
    const query = new URLSearchParams({context: key});
    const section = routeSection();
    if (section && key === routeContext()) query.set('section', section);
    try {
      const card = await request('/context?' + query);
      if (version !== contextVersion) return;
      const title = brief.querySelector('strong');
      const intro = brief.querySelector('.nexo-context-intro');
      const task = brief.querySelector('.nexo-context-task');
      const questions = brief.querySelector('.nexo-context-questions');
      const objectives = brief.querySelector('.nexo-context-objectives');
      title.textContent = card.title;
      intro.textContent = card.intro;
      task.textContent = card.task || '';
      objectives.hidden = !card.objectives?.length;
      const items = (card.objectives || []).map(objective => {
        const item = document.createElement('li');
        item.textContent = objective;
        return item;
      });
      objectives.querySelector('ul').replaceChildren(...items);
      questions.replaceChildren();
      if (card.module) {
        const module = document.createElement('button');
        module.type = 'button';
        module.textContent = card.module.title + ' · модуль';
        module.addEventListener('click', () => {
          context.value = card.module.id;
          updateContext();
        });
        questions.append(module);
      }
      for (const question of card.suggestions) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = question;
        button.addEventListener('click', () => send(question, key));
        questions.append(button);
      }
      questions.hidden = !settings.suggestions;
      brief.hidden = false;
    } catch (error) {
      if (version === contextVersion) {
        brief.hidden = true;
        status.textContent = error.message;
      }
    }
  }

  async function saveSettings(values) {
    const expand = composer.closest('#nexo-drawer')?.querySelector('.nexo-expand');
    if (expand) expand.disabled = true;
    if (suggestionsToggle) suggestionsToggle.disabled = true;
    try {
      applySettings(await request('/preferences', values, 'PATCH'));
      if (brief) brief.querySelector('.nexo-context-questions').hidden = !settings.suggestions;
      publish('preferences');
    } catch (error) {
      applySettings(settings);
      status.textContent = error.message;
    } finally {
      if (expand) expand.disabled = false;
      if (suggestionsToggle) suggestionsToggle.disabled = false;
    }
  }

  function bubble(content, user, turn, links = []) {
    const row = document.createElement('article');
    row.className = 'nexo-message' + (user ? ' nexo-message-user' : '');
    if (!user) {
      const avatar = document.createElement('img');
      avatar.src = robot;
      avatar.alt = '';
      row.append(avatar);
    }
    const body = document.createElement('div');
    const text = document.createElement('p');
    text.textContent = content;
    body.append(text);
    if (links.length) {
      const actions = document.createElement('div');
      actions.className = 'nexo-answer-links';
      for (const link of links) {
        const action = document.createElement(link.url ? 'a' : 'button');
        action.textContent = link.title;
        if (link.url) action.href = link.url;
        else {
          action.type = 'button';
          action.addEventListener('click', onMission);
        }
        actions.append(action);
      }
      body.append(actions);
    }
    if (turn) {
      const meta = document.createElement('small');
      const time = clock.format(turn.created_at * 1000);
      meta.textContent = user ? `Сіз · ${time}` : `${sourceLabel(turn.source)} · ${time}`;
      body.append(meta);
    }
    row.append(body);
    if (user && !inDrawer) {
      const avatar = document.createElement('span');
      avatar.className = 'nexo-user-avatar';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="12" cy="7.5" r="4"/><path d="M4 22a8 8 0 0 1 16 0Z"/></svg>';
      row.append(avatar);
    }
    return row;
  }

  function render(scroll = true) {
    log.replaceChildren();
    if (greeting && !pageMore) log.append(bubble(greeting, false));
    for (const turn of turns) log.append(bubble(turn.question, true, turn), bubble(turn.answer, false, turn, turn.links));
    if (pending) log.append(bubble(pending, true));
    older.hidden = !pageMore;
    reset.hidden = !turns.length;
    typing.hidden = !busy || !pending;
    if (scroll) log.scrollTop = log.scrollHeight;
  }

  async function load() {
    if (busy || loading) return;
    loading = true;
    submit.disabled = true;
    try {
      const data = await request();
      const selected = context.value;
      context.replaceChildren(new Option('Ағымдағы бөлім', ''));
      const topics = data.topics.filter(t => t.id !== 'general');
      for (const [title, filter] of [
        ['Академия', t => !t.id.includes(':')],
        ['Зертханалар', t => t.id.startsWith('lab:')],
        ['Модульдер', t => t.id.startsWith('module:')],
        ['Сабақтар', t => t.id.startsWith('lesson:')]
      ]) {
        const group = document.createElement('optgroup');
        group.label = title;
        for (const topic of topics.filter(filter)) group.append(new Option(topic.title, topic.id));
        context.append(group);
      }
      if (selected && topics.some(t => t.id === selected)) context.value = selected;
      applySettings(data.preferences);
      greeting = `Сәлем, ${data.name}! Мен NEXO, киберқауіпсіздік бойынша оқу көмекшіңізбін. Зертханадан бастаймыз ба, әлде сабақтағы тапсырманы қараймыз ба?`;
      engine.textContent = data.ai_configured ? 'Жергілікті AI бапталған' : 'Оқу нұсқаулығы · AI қосылмаған';
      turns = data.turns;
      pageMore = data.more;
      onOverview?.(data);
      render();
      await updateContext();
    } catch (error) {
      engine.textContent = 'Байланыс жоқ';
      status.textContent = error.message;
    } finally {
      loading = false;
      submit.disabled = false;
    }
  }

  async function send(message, selected = context.value || routeContext()) {
    message = message.trim();
    if (!message || busy || loading) return;
    busy = true;
    pending = message;
    submit.disabled = true;
    input.value = '';
    status.textContent = '';
    render();
    reveal([log.lastElementChild]);
    let answered=false;
    try {
      const turn = await request('/messages', {message, context: selected || null, generation: settings.generation});
      turns.push(turn);
      answered=true;
      if (turn.ai_unavailable) status.textContent = 'Жергілікті AI жауап бермеді. Академияның оқу нұсқаулығы көрсетілді.';
      if (turn.source === 'ai') engine.textContent = 'Жергілікті AI · жауап алынды';
      preferences.playSound();
      publish('messages');
    } catch (error) {
      status.textContent = error.message;
      if (!input.value) input.value = message;
      if (error.status === 409) refreshHistory = true;
    } finally {
      busy = false;
      pending = '';
      submit.disabled = false;
      render();
      if(answered)reveal([log.lastElementChild]);
      if (refreshHistory) {
        refreshHistory = false;
        await load();
      }
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    send(input.value);
  });
  context.addEventListener('change', () => {
    updateContext();
    if (topicPicker) {
      topicPicker.open = false;
      input.focus();
    }
  });
  suggestionsToggle?.addEventListener('change', () => saveSettings({suggestions: suggestionsToggle.checked}));
  reset.addEventListener('click', () => {
    if (busy || loading) return;
    resetPrompt.hidden = false;
    confirmReset.focus();
  });
  resetPrompt.querySelector('[data-reset-cancel]').addEventListener('click', () => {
    resetPrompt.hidden = true;
    reset.focus();
  });
  confirmReset.addEventListener('click', async () => {
    if (busy || loading) return;
    loading = true;
    submit.disabled = true;
    confirmReset.disabled = true;
    try {
      applySettings(await request('/history', undefined, 'DELETE'));
      turns = [];
      pageMore = false;
      resetPrompt.hidden = true;
      status.textContent = 'Сұхбат тарихы тазартылды.';
      render();
      input.focus();
      publish('reset');
    } catch (error) {
      status.textContent = error.message;
    } finally {
      loading = false;
      submit.disabled = false;
      confirmReset.disabled = false;
    }
  });
  function publish(type) {
    updates?.postMessage(type);
    window.dispatchEvent(new CustomEvent('cyberquest:nexo-updated', {detail: host}));
  }
  function synchronize() {
    if (inDrawer && !composer.closest('dialog').open) return;
    if (busy) refreshHistory = true;
    else load();
  }
  updates?.addEventListener('message', synchronize);
  window.addEventListener('cyberquest:nexo-updated', event => {
    if (event.detail !== host) synchronize();
  });
  older.addEventListener('click', async () => {
    if (!turns.length || busy) return;
    older.disabled = true;
    const generation = settings.generation;
    try {
      const page = await request('/history?before=' + turns[0].id);
      if (settings.generation !== generation) return;
      const height = log.scrollHeight;
      const top = log.scrollTop;
      turns = [...page.turns, ...turns];
      pageMore = page.more;
      render(false);
      log.scrollTop = top + log.scrollHeight - height;
      if (older.hidden) log.focus();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      older.disabled = false;
    }
  });
  speech.addEventListener('click', () => {
    if (!turns.length) {
      status.textContent = 'Алдымен NEXO-ға сұрақ қойыңыз.';
      return;
    }
    preferences.speak(turns.at(-1).answer);
  });
  document.addEventListener('cyberquest:voice-status', event => {
    if (composer.isConnected && (!inDrawer || composer.closest('dialog').open)) status.textContent = event.detail;
  });
  if (!recognitionType) {
    mic.title = 'Бұл браузер дауыспен енгізуді қолдамайды';
    mic.addEventListener('click', () => {status.textContent = mic.title + '.';});
  } else {
    mic.addEventListener('click', () => {
      if (recognition) {
        recognition.stop();
        return;
      }
      const listener = new recognitionType();
      listener.lang = 'kk-KZ';
      listener.interimResults = false;
      listener.onstart = () => {
        mic.setAttribute('aria-pressed', 'true');
        status.textContent = 'Тыңдап тұр…';
      };
      listener.onresult = event => {
        const words = event.results[0][0].transcript.trim();
        input.value = [input.value.trim(), words].filter(Boolean).join(' ').slice(0, input.maxLength);
        status.textContent = 'Мәтінді тексеріп, дайын болғанда жіберіңіз.';
        input.focus();
      };
      listener.onerror = event => {
        status.textContent = event.error === 'not-allowed' ? 'Микрофонға рұқсат берілмеді.' :
          event.error === 'language-not-supported' ? 'Қазақша дауыспен енгізу қолжетімсіз.' :
          'Дауысты тану мүмкін болмады. Сұрағыңызды жазыңыз.';
      };
      listener.onend = () => {
        mic.setAttribute('aria-pressed', 'false');
        if (status.textContent === 'Тыңдап тұр…') status.textContent = 'Тыңдау аяқталды.';
        recognition = undefined;
      };
      try {
        listener.start();
        recognition = listener;
      } catch {
        status.textContent = 'Дауыспен енгізуді қосу мүмкін болмады.';
      }
    });
  }
  return {
    load, updateContext, focus: () => input.focus(), stop: () => recognition?.abort(),
    prepare(trigger, includeDraft=true) {
      const topic = trigger?.dataset.nexoTopic;
      if (topic && [...context.options].some(option => option.value === topic)) {
        context.value = topic;
        updateContext();
      }
      if (includeDraft && trigger?.dataset.nexoDraft) input.value = trigger.dataset.nexoDraft;
    },
    toggleSize: () => saveSettings({expanded: !settings.expanded}),
    suggest(button) {
      context.value = button.dataset.nexoSuggest;
      send(button.dataset.nexoQuestion, button.dataset.nexoSuggest);
    }
  };
}

export function mountNexoPage(onMission) {
  const page = document.querySelector('#nexo-page');
  function updateLevel({level, xp}) {
    page.querySelector('#nexo-level-readout').textContent = `${level}-деңгей · ${xp} XP →`;
    page.querySelector('.nexo-levels [aria-current]')?.removeAttribute('aria-current');
    page.querySelectorAll('.nexo-levels li')[level - 1]?.setAttribute('aria-current', 'step');
  }
  const chat = makeChat(page.querySelector('#nexo-page-chat'), page.querySelector('#nexo-page-compose'), {onMission, onOverview: updateLevel});
  const suggestions = page.querySelectorAll('[data-nexo-suggest]');
  for (const button of suggestions) button.addEventListener('click', () => chat.suggest(button));
  chat.load().finally(() => {
    for (const button of suggestions) button.disabled = false;
  });
  window.addEventListener('cyberquest:progress-updated', event => updateLevel(event.detail));
}

let drawer, drawerChat, opener;
export function openNexoDrawer(trigger, onMission) {
  if (!drawer) {
    drawer = document.createElement('dialog');
    drawer.id = 'nexo-drawer';
    drawer.className = 'nexo-drawer';
    drawer.setAttribute('aria-labelledby', 'nexo-drawer-title');
    drawer.innerHTML = `<header><img src="/static/assets/labs/reference-v6/nexo.webp" alt="" width="50" height="50"><div>
      <h2 id="nexo-drawer-title">NEXO көмекшісі</h2><a data-nexo-full>Толық бетті ашу →</a></div>
      <button type="button" class="nexo-expand" aria-pressed="false" aria-label="Панельді кеңейту" title="Панельді кеңейту">□</button>
      <button type="button" class="nexo-minimize" aria-label="NEXO панелін жинау" title="Панельді жинау">−</button>
      <button type="button" class="nexo-dismiss" aria-label="NEXO панелін жабу" title="Панельді жабу">×</button>
    </header><div class="nexo-context-brief" aria-live="polite" hidden><strong></strong><p class="nexo-context-intro"></p><p class="nexo-context-task"></p><details class="nexo-context-objectives" hidden><summary>Оқу мақсаттары</summary><ul></ul></details><div class="nexo-context-questions"></div></div>
    <div class="nexo-drawer-chat"></div><div class="nexo-drawer-compose"></div>`;
    const fullPageLink = drawer.querySelector('[data-nexo-full]');
    const syncContext = () => {
      if (!drawer.open) return;
      const url = new URL('/nexo', location.origin);
      if (routeContext()) url.searchParams.set('topic', routeContext());
      fullPageLink.href = url.pathname + url.search;
      drawerChat.updateContext();
    };
    window.addEventListener('cyberquest:nexo-context', syncContext);
    window.addEventListener('cyberquest:progress-updated', syncContext);
    drawer.querySelector('.nexo-expand').addEventListener('click', () => drawerChat.toggleSize());
    drawer.querySelector('.nexo-minimize').addEventListener('click', () => drawer.close('minimize'));
    drawer.querySelector('.nexo-dismiss').addEventListener('click', () => drawer.close('close'));
    drawer.addEventListener('keydown', event => {
      if (event.key === 'Escape' && drawer.classList.contains('nexo-docked')) {
        event.stopPropagation();
        drawer.close('minimize');
      }
    });
    drawer.addEventListener('close', () => {
      drawerChat.stop();
      opener?.setAttribute('aria-expanded', 'false');
      const returnTarget = opener?.isConnected && !opener.closest('[inert]')
        ? opener
        : document.querySelector('.nexo-floating-link');
      returnTarget?.focus();
    });
    document.body.append(drawer);
    drawerChat = makeChat(drawer.querySelector('.nexo-drawer-chat'), drawer.querySelector('.nexo-drawer-compose'), {
      inDrawer: true, onMission: () => {
        drawer.close();
        if (!document.querySelector('#modal[open] #mission-form')) onMission();
      }
    });
  }
  if (drawer.open) {
    drawerChat.prepare(trigger);
    drawerChat.focus();
    return;
  }
  opener = trigger;
  opener?.setAttribute('aria-expanded', 'true');
  opener?.setAttribute('aria-controls', drawer.id);
  const docked = matchMedia('(min-width: 1440px)').matches &&
    document.documentElement.dataset.cqScaled !== 'true' && !document.querySelector('#modal[open]');
  drawer.classList.toggle('nexo-docked', docked);
  drawer.returnValue = '';
  if (docked) drawer.show();
  else drawer.showModal();
  const fullPage = new URL('/nexo', location.origin);
  if (routeContext()) fullPage.searchParams.set('topic', routeContext());
  drawer.querySelector('[data-nexo-full]').href = fullPage.pathname + fullPage.search;
  drawerChat.prepare(trigger);
  drawerChat.load().then(() => {
    if (drawer.open && opener === trigger) drawerChat.prepare(trigger, false);
  });
  drawerChat.focus();
}
