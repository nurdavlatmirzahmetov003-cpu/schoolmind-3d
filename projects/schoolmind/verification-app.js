/* SchoolMind v11.5 — Full-Stage Dark Glassmorphism «Тексеру · Live» Controller
 * Drives the main high-craft 3D SchoolMind Campus (#stage) in real time with:
 * - Board #1: Smart School (Arduino Uno #1 @ 9600 baud JSON)
 * - Board #2: Smart Garage (Arduino Uno #2 via Firmata Pin D3 / Serial v2 + YOLOv8 + Face ID)
 * - SQLite Login/Registration & Master Admin Control Panel
 * - AYU Gemini AI Chatbot & Pleasant Voice TTS (gemini-3.5-flash-lite + gemini-3.8-flash-tts Leda/Puck)
 */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const SM = () => window.SchoolMind;

  let voiceTail = Promise.resolve();
  let voiceScope = new AbortController();
  let conceptVoiceScope = new AbortController();
  let backgroundVoicePending = false;
  let autoSpeakEnabled = false;
  let geminiVoiceAvailable = false;
  let currentVoice = 'Leda';
  let lastVoiceEventSeq = null;
  let lastSchoolEventSeq = null;
  let lastGarageEventSeq = null;
  let lastLoggedSerialKey = '';
  let lastLoggedGarageKey = '';
  let backendOnline = false;
  let currentUser = null;
  let lastLiveSnapshot = null;
  let chatInteractionId = null;
  let lastQrTokenRendered = '';
  let lastClassroomSignature = '';
  let alertBannerTimer = null;
  let phoneQrStream = null;
  let phoneQrTimer = null;
  let ayuMicTurn = null;

  /* ---------------- WebAudio Smart School Siren, Parktronic & Bell Synthesizer ---------------- */
  let alarmAudioCtx = null;
  function playWarningSiren(kind) {
    if (!autoSpeakEnabled) return Promise.resolve();
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return Promise.resolve();
      if (!alarmAudioCtx) alarmAudioCtx = new Ctx();
      if (alarmAudioCtx.state === 'suspended') alarmAudioCtx.resume();

      const now = alarmAudioCtx.currentTime;
      const playTone = (freq, startOffset, dur, type = 'sawtooth', vol = 0.14) => {
        const osc = alarmAudioCtx.createOscillator();
        const gain = alarmAudioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(0.001, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(vol, now + startOffset + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + dur);
        osc.connect(gain);
        gain.connect(alarmAudioCtx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + dur + 0.02);
      };

      if (kind === 'noise') {
        // Unmistakable 3-pulse classroom warning siren before "Тынышталыңыздар!"
        [0, 0.28, 0.56].forEach(t => {
          playTone(880, t, 0.13, 'triangle', 0.18);
          playTone(640, t + 0.13, 0.13, 'triangle', 0.16);
        });
        return new Promise(r => setTimeout(r, 860));
      }
      if (kind === 'lockdown') {
        [0, 0.32, 0.64].forEach(t => {
          playTone(520, t, 0.15, 'sawtooth', 0.16);
          playTone(960, t + 0.15, 0.15, 'sawtooth', 0.16);
        });
        return new Promise(r => setTimeout(r, 980));
      }
      if (kind === 'parktronic') {
        [0, 0.14, 0.28, 0.42].forEach(t => playTone(1260, t, 0.09, 'sine', 0.17));
        return new Promise(r => setTimeout(r, 560));
      }
      if (kind === 'bell') {
        playTone(523.25, 0.0, 0.22, 'sine', 0.15);
        playTone(659.25, 0.20, 0.22, 'sine', 0.15);
        playTone(783.99, 0.40, 0.34, 'sine', 0.16);
        return new Promise(r => setTimeout(r, 760));
      }
    } catch (_) {}
    return Promise.resolve();
  }

  /* ---------------- Stage Live Consequence & Alert Banner ---------------- */
  const alertBannerEl = $('#v-live-alert-banner');
  function showLiveAlertBanner(banner, autoHideMs = 7500) {
    if (!alertBannerEl || !banner) return;
    alertBannerEl.dataset.level = banner.level || 'info';
    setText('v-alert-title', banner.title || 'SchoolMind Ескерту');
    setText('v-alert-detail', banner.detail || '');
    alertBannerEl.hidden = false;
    if (alertBannerTimer) clearTimeout(alertBannerTimer);
    if (autoHideMs > 0 && banner.level !== 'danger') {
      alertBannerTimer = setTimeout(() => { alertBannerEl.hidden = true; }, autoHideMs);
    }
  }
  $('#v-alert-close')?.addEventListener('click', () => {
    if (alertBannerEl) alertBannerEl.hidden = true;
  });

  /* ---------------- Top Navbar Mode Switch: «3D макет» vs «🔬 Тексеру · Live» ---------------- */
  function activateVerifyMode(on, focusInitialStep = false) {
    const stageEl = $('#stage');
    if (stageEl) stageEl.scrollIntoView({ behavior: 'smooth' });
    if (SM() && SM().setVerifyMode) {
      SM().setVerifyMode(!!on);
    }
    const guideCard = $('#verify-guide-card');
    if (guideCard) guideCard.hidden = !on;
    if (!on && $('#v-shared-cam-pip')) {
      $('#v-shared-cam-pip').hidden = true;
    } else if (on && camStream && $('#v-shared-cam-pip')) {
      $('#v-shared-cam-pip').hidden = false;
    }
    if (!on) {
      cancelAyuMic();
      void window.SchoolMindCommandMic?.stop();
    }
    if (on && focusInitialStep) {
      selectVerifyDockTab('sensors');
    }
  }

  $$('a[href="#verify"]').forEach(a => {
    a.addEventListener('click', e => {
      e.preventDefault();
      history.replaceState(null, '', '#verify');
      activateVerifyMode(true);
    });
  });

  $$('a[href="#stage"]').forEach(a => {
    a.addEventListener('click', e => {
      if (SM() && SM().isVerifyMode && SM().isVerifyMode()) {
        e.preventDefault();
        history.replaceState(null, '', '#stage');
        activateVerifyMode(false);
      }
    });
  });

  $('#vd-back-showcase')?.addEventListener('click', () => {
    history.replaceState(null, '', '#stage');
    activateVerifyMode(false);
  });

  /* ---------------- Top-Left Real Hardware Zone Camera Focus Chips ---------------- */
  $$('[data-vzone]').forEach(chip => {
    chip.addEventListener('click', () => {
      $$('[data-vzone]').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      if (SM() && SM().focusVerifyZone) {
        SM().focusVerifyZone(chip.dataset.vzone);
      }
    });
  });

  /* ---------------- Right Dark Glass Dock Sub-Tabs (1 USB Гараж | 2 Type-C Мектеп | 3 Ортақ Камера | 4 AYU | 5 Админ) ---------------- */
  const TAB_TITLES = {
    sensors: 'ДАТЧИКТЕР',
    uno2: '1 USB · ГАРАЖ',
    uno1: '2 TYPE-C · МЕКТЕП',
    cam: '3 ОРТАҚ КАМЕРА',
    ayu: 'АЮ · ДАУЫСПЕН БАСҚАРУ',
    adm: '5 БАС АДМИН',
  };

  function selectVerifyDockTab(key) {
    if (key !== 'ayu') {
      cancelAyuMic();
      void window.SchoolMindCommandMic?.stop();
    }
    $$('[data-vdtab]').forEach(btn => {
      const sel = btn.dataset.vdtab === key;
      btn.setAttribute('aria-selected', sel ? 'true' : 'false');
    });
    $$('.vdpane').forEach(p => { p.hidden = true; });
    const target = $(`#vdpane-${key}`);
    if (target) target.hidden = false;
    const badge = $('#v-active-tab-badge');
    if (badge && TAB_TITLES[key]) badge.textContent = TAB_TITLES[key];
    if (key === 'ayu') renderAyuMic();
  }

  $$('[data-vdtab]').forEach(btn => {
    btn.addEventListener('click', () => selectVerifyDockTab(btn.dataset.vdtab));
  });

  /* ---------------- Collapsible Right Dock, Panels, Console & Cockpit ---------------- */
  const dockEl = $('#dock');
  const dockFoldBtn = $('#dock-fold-btn');
  const dockReopenBtn = $('#dock-reopen-btn');

  function setDockCollapsed(collapsed) {
    if (!dockEl) return;
    dockEl.classList.toggle('is-collapsed', !!collapsed);
    if (dockReopenBtn) dockReopenBtn.hidden = !collapsed;
  }

  dockFoldBtn?.addEventListener('click', () => setDockCollapsed(true));
  dockReopenBtn?.addEventListener('click', () => setDockCollapsed(false));

  $$('[data-fold-panel]').forEach(btn => {
    btn.addEventListener('click', () => {
      const panel = $(btn.dataset.foldPanel);
      if (!panel) return;
      const folded = panel.classList.toggle('is-folded');
      btn.textContent = folded ? '▸' : '▾';
    });
  });

  const consoleFoldBtn = $('#console-fold-btn');
  consoleFoldBtn?.addEventListener('click', () => {
    const cPanel = $('#python-console-panel') || $('.panel.console');
    if (!cPanel) return;
    const folded = cPanel.classList.toggle('is-folded');
    consoleFoldBtn.textContent = folded ? '▸' : '▾';
  });

  const cockpitFoldBtn = $('#cockpit-fold-btn');
  cockpitFoldBtn?.addEventListener('click', () => {
    const card = $('#verify-cockpit-card');
    if (!card) return;
    const min = card.classList.toggle('is-minimized');
    cockpitFoldBtn.textContent = min ? '▸' : '▾';
  });

  /* ---------------- Dedicated Dark Developer GEMINI_API_KEY Terminal Modal ---------------- */
  const apiTermModal = $('#v-api-term-modal');
  const apiTermInput = $('#api-term-input');
  const apiTermLog = $('#api-term-log');
  const topKeyBtn = $('#top-key-term-btn');

  function renderApiTermStatus(aiStatus, extraLine = '') {
    if (!apiTermLog) return;
    const ai = aiStatus || lastLiveSnapshot?.ai || {};
    const modeTag = ai.backend_mode === 'vertexai' ? 'Vertex AI Express' : 'Google AI Studio';
    const statusLine = ai.configured
      ? `✅ БЕЛСЕНДІ (${ai.masked_key || 'орнатылған'}) · ${modeTag} · Дауыс: ${ai.voice || currentVoice}`
      : '⚠️ КІЛТ ЕНГІЗІЛМЕГЕН — төменге GEMINI_API_KEY қойып Enter басыңыз';
    let out = `$ SchoolMind Secure .env Terminal
• Чат / Дауысты тану (STT) / Видео: ${ai.chat_model || 'gemini-3.5-flash-lite'}
• Эмоциялы таза озвучка (TTS):      ${ai.tts_model || 'gemini-3.8-flash-tts'} (Leda / Puck)
• Сақталатын орын:                  S:\\SchoolMind\\.env (GitHub-қа шықпайды)
• Күйі: ${statusLine}`;
    if (extraLine) out += `\n\n> ${extraLine}`;
    apiTermLog.textContent = out;
  }

  async function openApiTermModal() {
    if (!apiTermModal) return;
    apiTermModal.hidden = false;
    renderApiTermStatus(lastLiveSnapshot?.ai);
    if (backendOnline) {
      try {
        const { data } = await apiJson('/api/ai/status');
        if (data.ok) renderApiTermStatus(data);
      } catch (_) {}
    }
    setTimeout(() => apiTermInput?.focus(), 80);
  }

  function closeApiTermModal() {
    if (apiTermModal) apiTermModal.hidden = true;
  }

  topKeyBtn?.addEventListener('click', openApiTermModal);
  $('#vcp-ai')?.addEventListener('click', openApiTermModal);
  $('#vd-open-key-term')?.addEventListener('click', openApiTermModal);
  $('#api-term-close')?.addEventListener('click', closeApiTermModal);
  apiTermModal?.addEventListener('click', e => {
    if (e.target === apiTermModal) closeApiTermModal();
  });

  $('#api-term-eye')?.addEventListener('click', () => {
    if (!apiTermInput) return;
    apiTermInput.type = apiTermInput.type === 'password' ? 'text' : 'password';
  });

  async function submitApiKeyFromTerminal() {
    const val = (apiTermInput?.value || '').trim();
    if (!val) return notify('GEMINI_API_KEY кілтін енгізіңіз', true);
    if (!backendOnline) {
      renderApiTermStatus(null, 'ҚАТЕ: Python сервері қосылмаған (`py app.py` іске қосыңыз).');
      return notify('Алдымен `py app.py` серверін қосыңыз', true);
    }
    try {
      const { data } = await apiJson('/api/local/api-key', 'POST', { api_key: val });
      if (data.ok) {
        if (apiTermInput) apiTermInput.value = '';
        renderApiTermStatus(data.ai, `${data.message} — Чат пен Leda/Puck озвучкасы бірден дайын!`);
        notify('GEMINI_API_KEY .env файлына сақталды және іске қосылды!');
        pollLiveState();
      } else {
        renderApiTermStatus(lastLiveSnapshot?.ai, `ҚАТЕ: ${data.error || 'Кілт сақталмады'}`);
        notify(data.error || 'Қате', true);
      }
    } catch (err) {
      renderApiTermStatus(lastLiveSnapshot?.ai, `Байланыс қатесі: ${err.message}`);
      notify(`Қате: ${err.message}`, true);
    }
  }

  $('#api-term-save')?.addEventListener('click', submitApiKeyFromTerminal);
  apiTermInput?.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitApiKeyFromTerminal();
    } else if (e.key === 'Escape') {
      closeApiTermModal();
    }
  });

  $('#api-term-test')?.addEventListener('click', async () => {
    renderApiTermStatus(lastLiveSnapshot?.ai, `⏳ gemini-3.5-flash-lite + gemini-3.8-flash-tts (${currentVoice}) тікелей тексерілуде...`);
    try {
      const { data } = await apiJson('/api/ai/verify', 'POST', { voice: currentVoice });
      if (data.ok) {
        if (data.audio_url) playAudioUrl(data.audio_url, data.reply);
        appendChatMsg('bot', data.reply, `Тексерілді ✓ · ${data.chat_model} + ${data.tts_model} (${data.voice} · ${Math.round((data.wav_bytes || 0) / 1024)} KB WAV)`, data.audio_url);
        renderApiTermStatus(
          lastLiveSnapshot?.ai,
          `✅ СӘТТІ ТЕКСЕРІЛДІ (${data.backend_mode})!\n• ${data.chat_model} жауабы: «${data.reply}»\n• ${data.tts_model} (${data.voice}): ${Math.round((data.wav_bytes || 0) / 1024)} KB таза WAV дыбыс ойнатылды!`
        );
        notify(`Модельдер мен ${data.voice} дауысы сәтті тексерілді!`);
      } else {
        renderApiTermStatus(lastLiveSnapshot?.ai, `❌ ҚАТЕ: ${data.error}`);
        notify(data.error || 'Қате', true);
      }
    } catch (err) {
      renderApiTermStatus(lastLiveSnapshot?.ai, `❌ Байланыс қатесі: ${err.message}`);
      notify(err.message, true);
    }
  });

  /* ---------------- Gemini 3.8 Flash TTS Audio Player ---------------- */
  function stopAudio() {
    voiceScope.abort();
    voiceScope = new AbortController();
    if (alarmAudioCtx) {
      alarmAudioCtx.close().catch(() => {});
      alarmAudioCtx = null;
    }
  }
  window.SchoolMindStopQueuedVoice = stopAudio;
  window.SchoolMindStopConceptVoice = () => {
    conceptVoiceScope.abort();
    conceptVoiceScope = new AbortController();
  };

  function enqueueVoice(task, { background = false, presentation = false, concept = false } = {}) {
    if ((!autoSpeakEnabled && !presentation) || $('#t-sound')?.getAttribute('aria-pressed') === 'false') return Promise.resolve();
    if (background && (backgroundVoicePending || sensorSequenceInProgress() || ayuMicTurn || document.hidden)) {
      return Promise.resolve();
    }
    if (background) backgroundVoicePending = true;
    const signal = concept ? AbortSignal.any([voiceScope.signal, conceptVoiceScope.signal])
      : voiceScope.signal;
    voiceTail = voiceTail.then(async () => {
      try {
        if (!signal.aborted && !(background && (sensorSequenceInProgress() || ayuMicTurn))) await task(signal);
      } catch (err) {
        if (!signal.aborted) console.warn('[AYU]', err);
      } finally {
        if (background) backgroundVoicePending = false;
      }
    });
    return voiceTail;
  }

  async function renderVoice(url, text, options, signal) {
    if (signal.aborted) return;
    if (text && !options.skipBubble && SM()?.showBubble) {
      SM().showBubble(`AYU · ${currentVoice}`, text, 'ayu', Math.max(4200, text.length * 68));
    }
    if (!url) return;
    const audio = new Audio(url);
    window.SchoolMindVoicePlaybackActive = true;
    const played = await new Promise(resolve => {
      const timer = setTimeout(() => finish(false), 60000);
      function finish(ok) {
        clearTimeout(timer);
        signal.removeEventListener('abort', abort);
        audio.onended = audio.onerror = null;
        window.SchoolMindVoicePlaybackActive = false;
        if (!ok) audio.pause();
        resolve(ok);
      }
      function abort() {
        finish(false);
      }
      signal.addEventListener('abort', abort, { once: true });
      audio.onended = () => finish(true);
      audio.onerror = () => finish(false);
      try { audio.play()?.catch(() => finish(false)); } catch (_) { finish(false); }
    });
    if (!played && !signal.aborted) notify('Gemini дыбысы ойнатылмады.', true);
  }

  function playAudioUrl(url, text = '', options = {}) {
    return enqueueVoice(async signal => {
      if (options.siren) await playWarningSiren(options.siren);
      await renderVoice(url, text, options, signal);
    }, options);
  }

  function speakViaGemini(text, options = {}) {
    if (!text) return Promise.resolve();
    return enqueueVoice(async signal => {
      if (!backendOnline || !geminiVoiceAvailable) {
        await renderVoice(null, text, options, signal);
        notify('Gemini даусы қазір қолжетімсіз.', true);
        return;
      }
      try {
        const r = await fetch('/api/ai/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, voice: currentVoice }),
          signal: AbortSignal.any([signal, AbortSignal.timeout(40000)]),
        });
        const reply = await r.json();
        if (!reply.audio_url) throw new Error(reply.error || 'Gemini аудио қайтармады.');
        await renderVoice(reply.audio_url, text, options, signal);
      } catch (error) {
        if (signal.aborted) return;
        await renderVoice(null, text, options, signal);
        notify(error.name === 'TimeoutError' ? 'Gemini даусы уақытында жауап бермеді.' : error.message, true);
      }
    }, options);
  }
  window.SchoolMindSpeakGemini = speakViaGemini;
  window.SchoolMindQueueConceptVoice = text => speakViaGemini(text, {
    skipBubble: true, background: !!SM()?.isVerifyMode?.(), concept: true,
  });

  function notify(msg, isError = false) {
    if (SM() && SM().pyLog) {
      SM().pyLog(`[ТЕКСЕРУ] ${msg}`, isError ? 'deny' : 'ok');
    }
    let box = $('#v-toast-box');
    if (!box) {
      box = document.createElement('div');
      box.id = 'v-toast-box';
      box.style.cssText = 'position:fixed;top:68px;left:50%;transform:translateX(-50%);z-index:98;display:flex;flex-direction:column;gap:6px;';
      document.body.appendChild(box);
    }
    const item = document.createElement('div');
    item.style.cssText = `padding:9px 16px;border-radius:999px;font-size:13px;font-weight:700;color:#fff;backdrop-filter:blur(10px);box-shadow:0 10px 28px rgba(0,0,0,.35);background:${isError ? 'rgba(220,38,38,.92)' : 'rgba(5,150,105,.92)'};`;
    item.textContent = msg;
    box.appendChild(item);
    setTimeout(() => item.remove(), 3600);
  }

  async function apiJson(url, method = 'GET', body = null) {
    const opts = { method, headers: {} };
    if (body !== null) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    const res = await fetch(url, opts);
    const data = await res.json();
    return { status: res.status, data };
  }

  /* ---------------- COM Ports Discovery (USB-A/B + Type-C Dual-Board Aware) ---------------- */
  async function refreshComPorts() {
    try {
      const { data: ports } = await apiJson('/api/ports');
      if (!Array.isArray(ports)) return;
      const arduinoPorts = ports.filter(p => !p.is_bluetooth && p.is_arduino);
      ['#v-school-port', '#v-garage-port'].forEach(selId => {
        const sel = $(selId);
        if (!sel) return;
        const isSchoolSel = selId === '#v-school-port';
        const prev = sel.value;
        sel.innerHTML = `<option value="">${isSchoolSel ? 'Uno #1 порты (USB / Type-C)' : 'Uno #2 порты (USB / Type-C)'}</option>`;
        ports.forEach(p => {
          if (p.is_bluetooth) return;
          const opt = document.createElement('option');
          opt.value = p.device;
          const hint = p.cable_hint || p.description || 'COM';
          const busyTag = p.assigned_label ? ` [${p.assigned_label}]` : '';
          opt.textContent = `${p.is_arduino ? '★ ' : ''}${p.device} — ${hint}${busyTag}`;
          // Prevent accidental selection of the port already active on the sibling board
          if ((isSchoolSel && p.assigned_to === 'uno2') || (!isSchoolSel && p.assigned_to === 'uno1')) {
            opt.disabled = true;
          }
          sel.appendChild(opt);
        });
        if (prev && [...sel.options].some(o => o.value === prev && !o.disabled)) {
          sel.value = prev;
        } else if (isSchoolSel && lastLiveSnapshot?.school?.port) {
          sel.value = lastLiveSnapshot.school.port;
        } else if (!isSchoolSel && lastLiveSnapshot?.garage?.port) {
          sel.value = lastLiveSnapshot.garage.port;
        } else if (arduinoPorts.length >= 2) {
          // Pre-assign 2 distinct ports when both USB & Type-C cables are plugged in!
          const typeCFirst = [...arduinoPorts].sort((a, b) => (b.cable_hint || '').includes('Type-C') - (a.cable_hint || '').includes('Type-C'));
          sel.value = isSchoolSel ? typeCFirst[0].device : typeCFirst[1].device;
        } else if (arduinoPorts.length === 1 && isSchoolSel && !sel.value) {
          sel.value = arduinoPorts[0].device;
        }
      });
    } catch (_) {}
  }
  $$('.v-refresh-ports').forEach(b => b.addEventListener('click', refreshComPorts));

  // Simultaneous Dual-Board Auto-Connect (USB + Type-C) & Sync Servo Test
  const dualAutoBtn = $('#v-dual-autoconnect-btn');
  dualAutoBtn?.addEventListener('click', async () => {
    dualAutoBtn.disabled = true;
    const origTxt = dualAutoBtn.textContent;
    dualAutoBtn.textContent = '⏳ USB + Type-C ізделуде...';
    try {
      const { data } = await apiJson('/api/hardware/auto-connect', 'POST');
      if (data.ok) {
        notify(`⚡ ${data.message}`);
      } else {
        notify(data.error || 'Бос Arduino табылмады', true);
      }
    } catch (err) {
      notify(`Қате: ${err.message}`, true);
    } finally {
      dualAutoBtn.disabled = false;
      dualAutoBtn.textContent = origTxt;
      await refreshComPorts();
      pollLiveState();
    }
  });

  $('#v-dual-sync-btn')?.addEventListener('click', async () => {
    const { data } = await apiJson('/api/hardware/dual-sync-test', 'POST');
    if (data.ok) {
      notify('🔄 Қос плата серволары (Uno #1 D2 + Uno #2 D3) бір мезетте ашылды!');
      pollLiveState();
    } else {
      notify(data.error || 'Қате', true);
    }
  });

  $('#v-dual-hotplug-btn')?.addEventListener('click', async e => {
    const curOn = e.currentTarget.dataset.on === 'true';
    const { data } = await apiJson('/api/hardware/hotplug', 'POST', { enabled: !curOn });
    if (data.ok) {
      notify(data.hotplug_enabled ? '🔌 USB + Type-C авто-тану ҚОСЫЛДЫ' : '🔌 Авто-тану уақытша тоқтатылды (Arduino IDE үшін бос)');
      pollLiveState();
    }
  });

  /* ---------------- Board #1 (Smart School Uno #1) Actions ---------------- */
  const btnSchoolConnect = $('#v-school-connect');
  btnSchoolConnect?.addEventListener('click', async () => {
    const connected = lastLiveSnapshot?.school?.connected;
    if (connected) {
      await apiJson('/api/school/disconnect', 'POST');
      notify('Uno #1 (Smart School) ажыратылды');
      return pollLiveState();
    }
    const port = ($('#v-school-port') || {}).value;
    if (!port) return notify('Uno #1 үшін COM портты таңдаңыз', true);
    if (lastLiveSnapshot?.garage?.connected && lastLiveSnapshot.garage.port === port) {
      return notify(`${port} қазір Uno #2 гаражға қосулы тұр!`, true);
    }
    btnSchoolConnect.disabled = true;
    try {
      const { data } = await apiJson('/api/school/connect', 'POST', { port, baud: 9600 });
      if (data.ok) notify(`Uno #1 қосылды: ${port} @ 9600`);
      else notify(data.error, true);
    } catch (_) {
      notify('Python сервері қосылмаған (`py app.py`)', true);
    } finally {
      btnSchoolConnect.disabled = false;
      pollLiveState();
    }
  });

  const btnSchoolWork = $('#v-school-work');
  let schoolWorkPending = false;
  btnSchoolWork?.addEventListener('click', async () => {
    if (schoolWorkPending) return;
    const command = lastLiveSnapshot?.school?.work_enabled ? 'WORK_STOP' : 'WORK_START';
    schoolWorkPending = true;
    btnSchoolWork.disabled = true;
    try {
      const { data } = await apiJson('/api/school/command', 'POST', { command, allow_virtual: false });
      if (!data.ok) notify(data.error, true);
    } catch (_) {
      notify('Мектеп тақшасына команда жіберілмеді', true);
    } finally {
      schoolWorkPending = false;
      pollLiveState();
    }
  });

  $$('[data-school-cmd]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const command = btn.dataset.schoolCmd;
      const { data } = await apiJson('/api/school/command', 'POST', { command, allow_virtual: true });
      if (data.ok) notify(data.message);
      else notify(data.error, true);
      pollLiveState();
    });
  });

  $$('[data-school-sim]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const preset = btn.dataset.schoolSim;
      await apiJson('/api/school/simulate', 'POST', { preset });
      pollLiveState();
    });
  });

  $('#v-reset-rfid')?.addEventListener('click', async () => {
    await apiJson('/api/school/reset-rfid', 'POST');
    notify('RFID оқығыш келесі картаға дайын');
    pollLiveState();
  });

  /* ---------------- Board #2 (Smart Garage Uno #2) Actions ---------------- */
  const btnGarageConnect = $('#v-garage-connect');
  btnGarageConnect?.addEventListener('click', async () => {
    const connected = lastLiveSnapshot?.garage?.connected;
    if (connected) {
      await apiJson('/api/garage/disconnect', 'POST');
      notify('Uno #2 (Ақылды гараж) ажыратылды');
      return pollLiveState();
    }
    const port = ($('#v-garage-port') || {}).value;
    const protocol = ($('#v-garage-proto') || {}).value || 'firmata';
    if (!port) return notify('Uno #2 гараж үшін COM портты таңдаңыз', true);
    if (lastLiveSnapshot?.school?.connected && lastLiveSnapshot.school.port === port) {
      return notify(`${port} қазір Uno #1 мектепке қосулы тұр!`, true);
    }
    btnGarageConnect.disabled = true;
    try {
      const { data } = await apiJson('/api/garage/connect', 'POST', { port, protocol });
      if (data.ok) notify(`Uno #2 қосылды: ${data.message}`);
      else notify(data.error, true);
    } catch (_) {
      notify('Python сервері қосылмаған (`py app.py`)', true);
    } finally {
      btnGarageConnect.disabled = false;
      pollLiveState();
    }
  });

  $$('[data-garage-gate]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const open = btn.dataset.garageGate === 'open';
      await apiJson('/api/garage/gate', 'POST', { open, hold_seconds: 8.0 });
      pollLiveState();
    });
  });

  function trigger3DGarageVisual(category, personName) {
    if (!SM()) return;
    window.SchoolMindSuppressConceptVoice = true;
    try {
      if (category === 'car' || category === 'police') SM().runSim('car-ok');
      else if (category === 'delivery' || category === 'bus') SM().runSim('bus');
      else if (category === 'bicycle' || category === 'motorcycle') SM().runSim('bicycle');
      else if (category === 'face_unknown') SM().runSim('car-no');
      else if (category === 'face_ok') {
        SM().setShutter(true);
        SM().runLiveRfidWalk(personName || 'Оқушы', 'FACE-ID', true, 'student', 1);
      }
    } finally {
      setTimeout(() => { window.SchoolMindSuppressConceptVoice = false; }, 3500);
    }
  }

  /* ---------------- Top-20 Smart School Buttons (Occupancy Reset, Briefing, Lockdown, Bell, Jury Show) ---------------- */
  $('#vco-reset-btn')?.addEventListener('click', async () => {
    await apiJson('/api/school/reset-counts', 'POST');
    notify('Мектептегі адам санағышы нөлденді (0)');
    pollLiveState();
  });

  $('#v-btn-briefing')?.addEventListener('click', async () => {
    const { data } = await apiJson('/api/school/briefing', 'POST');
    if (data.ok) notify('🎙️ AYU тірі мектеп брифингін дайындап жатыр...');
  });

  $('#v-btn-lockdown')?.addEventListener('click', async () => {
    const cur = !!lastLiveSnapshot?.school?.lockdown_active;
    await apiJson('/api/school/lockdown', 'POST', {
      active: !cur,
      reason: !cur ? 'Күзет панелінен «ӨТУГЕ БОЛМАЙДЫ» режимі қосылды' : 'Қауіпсіздік бұғаты өшірілді',
    });
    pollLiveState();
  });

  $$('[data-bell-mode]').forEach(btn => {
    btn.addEventListener('click', async () => {
      await apiJson('/api/school/bell', 'POST', { mode: btn.dataset.bellMode });
      pollLiveState();
    });
  });

  let juryDemoRunning = false;
  $('#v-btn-jury-demo')?.addEventListener('click', async () => {
    if (juryDemoRunning) return notify('Жюри демо-шоуы қазір жүріп жатыр');
    juryDemoRunning = true;
    notify('🎬 Жюри Авто-Шоу Демо басталды!');
    const steps = [
      () => apiJson('/api/school/simulate', 'POST', { preset: 'rfid_student' }),
      () => apiJson('/api/school/simulate', 'POST', { preset: 'rfid_teacher' }),
      () => apiJson('/api/garage/simulate', 'POST', { category: 'car', person: 'Қонақ', gender: 'm' }).then(() => trigger3DGarageVisual('car')),
      () => apiJson('/api/school/simulate', 'POST', { preset: 'garden_dry' }),
      () => apiJson('/api/school/simulate', 'POST', { preset: 'class_noise' }),
      () => apiJson('/api/school/briefing', 'POST'),
    ];
    for (let i = 0; i < steps.length; i++) {
      try { await steps[i](); pollLiveState(); } catch (_) {}
      if (i < steps.length - 1) await new Promise(r => setTimeout(r, 7200));
    }
    juryDemoRunning = false;
  });

  $$('[data-garage-sim]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const category = btn.dataset.garageSim;
      const person = currentUser ? currentUser.full_name.split(' ')[0] : 'Нұрдәулет';
      await apiJson('/api/garage/simulate', 'POST', { category, person, gender: 'm' });
      trigger3DGarageVisual(category, person);
      pollLiveState();
    });
  });

  /* ---------------- Tab 3 & Shared Floating PiP: Single AI Webcam Serving BOTH Boards (USB Garage + Type-C School) ---------------- */
  let camStream = null;
  let camTimer = null;
  let camBusy = false;
  let presentationCameraMode = null;
  let garageObservation = null;
  let garageFrameNumber = 0;
  let lastSchoolVehicleCommandAt = -Infinity;
  let lastCameraPeople = null;
  let ownedCafeteriaGeneration = null;
  let cafeteriaState = null;
  let cafeteriaRequest = false;
  let cafeteriaVoiceIndex = 0;
  let cafeteriaCrowdAnnounced = false;
  let cafeteriaVoiceScope = null;
  let cafeteriaOpening = null;
  let schoolQueueNoticeKey = '';
  let cafeteriaAutoAnnounced = null;
  const cafeteriaNextLines = ['cafe_next_1', 'cafe_next_2', 'cafe_next_3'];

  function showCafeteriaQueue(state) {
    if (!state) return;
    cafeteriaState = state;
    const isOwner = ownedCafeteriaGeneration === state.generation;
    const running = state.running;
    const canControl = running && isOwner;
    const schoolNotice = state.school_notice;
    const noticeKey = schoolNotice ? state.generation + schoolNotice : '';
    if (noticeKey && noticeKey !== schoolQueueNoticeKey) {
      showLiveAlertBanner({ level: 'info', title: 'Мектеп · Асхана кезегі', detail: schoolNotice });
    }
    schoolQueueNoticeKey = noticeKey;
    const secs = state.fresh ? state.remaining_seconds : null;
    const clock = secs == null ? '—:—' : `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    setText('v-cafe-clock', clock);
    const pipClock = $('#v-pip-queue-clock');
    if (pipClock) {
      pipClock.hidden = !running;
      setText('v-pip-queue-clock', clock);
    }
    setText('v-cafe-camera-status', !running ? 'Камера сөнулі'
      : !state.fresh ? 'Камера кадры күтілуде' : (schoolNotice || 'Асханада кезек жоқ'));
    setText('v-cafe-current', !running ? 'Кезекті бастауға болады'
      : !state.fresh || !state.serving ? 'Бірінші адамды күтіп тұр'
      : state.expired ? 'Бір минут аяқталды. Келесі адамға өтіп жатыр.'
      : '1-кезек · Қызмет көрсетілуде');
    const waiting = $('#v-cafe-waiting');
    if (waiting) {
      const label = running && state.fresh && state.ordinals.length
        ? state.ordinals.map(rank => `${rank} · Кезекте`).join('   /   ') : 'Күтіп тұрғандар жоқ';
      if (waiting.textContent !== label) waiting.textContent = label;
    }
    const start = $('#v-cafe-start');
    if (start) start.disabled = canControl || (running && state.fresh) || cafeteriaRequest || presentationActive;
    const next = $('#v-cafe-next');
    if (next) next.disabled = !canControl || !state.serving || !state.fresh || cafeteriaRequest;
    const stop = $('#v-cafe-stop');
    if (stop) stop.disabled = !canControl || cafeteriaRequest;
    const direction = $('#v-cafe-direction');
    if (direction) direction.disabled = canControl || cafeteriaRequest;
    const mode = $('#v-cam-mode');
    if (mode) mode.disabled = canControl;
    if (canControl && state.fresh) {
      if (state.crowd_ready && !cafeteriaCrowdAnnounced) {
        cafeteriaCrowdAnnounced = true;
        const text = presentationLines.cafe_queue_reminder?.text;
        if (text) setText('v-cafe-line', text);
        void speakPresentedLine('cafe_queue_reminder', {
          caption: 'v-cafe-line', requestSignal: cafeteriaVoiceScope?.signal,
        });
      }
      if (state.auto_advanced_turn != null && state.auto_advanced_turn > (cafeteriaAutoAnnounced ?? -1)) {
        cafeteriaAutoAnnounced = state.auto_advanced_turn;
        queueLine(state);
      }
    }
  }

  function queueLine(state) {
    const event = state.serving ? cafeteriaNextLines[cafeteriaVoiceIndex++ % cafeteriaNextLines.length]
      : 'cafe_waiting';
    speakPresentedLine(event, { caption: 'v-cafe-line', requestSignal: cafeteriaVoiceScope?.signal });
  }

  function beginCafeteriaQueue() {
    if (cafeteriaOpening) return cafeteriaOpening;
    cafeteriaOpening = (async () => {
      await loadPresentationLines();
      const { data } = await apiJson('/api/school/cafeteria/queue', 'POST', {
        action: 'start', direction: $('#v-cafe-direction')?.value || 'left',
      });
      if (!data.ok) throw new Error(data.error || 'Асхана кезегі ашылмады.');
      ownedCafeteriaGeneration = data.queue.generation;
      cafeteriaVoiceScope?.abort();
      cafeteriaVoiceScope = new AbortController();
      cafeteriaVoiceIndex = 0;
      cafeteriaCrowdAnnounced = false;
      cafeteriaAutoAnnounced = null;
      setText('v-cafe-line', '');
      showCafeteriaQueue(data.queue);
    })().finally(() => { cafeteriaOpening = null; });
    return cafeteriaOpening;
  }

  $('#v-cafe-start')?.addEventListener('click', async () => {
    if (cafeteriaRequest || presentationActive || runPending) return;
    cafeteriaRequest = true;
    showCafeteriaQueue(cafeteriaState);
    try {
      presentationCameraMode = null;
      if ($('#v-cam-mode')) $('#v-cam-mode').value = 'cafeteria';
      if (!await startAiCamera()) return;
      SM()?.focusVerifyZone?.('cafeteria');
    } catch (error) {
      notify(error.message, true);
    } finally {
      cafeteriaRequest = false;
      showCafeteriaQueue(cafeteriaState);
    }
  });

  $('#v-cafe-next')?.addEventListener('click', async () => {
    if (cafeteriaRequest || !cafeteriaState?.serving || ownedCafeteriaGeneration == null) return;
    cafeteriaRequest = true;
    showCafeteriaQueue(cafeteriaState);
    try {
      const { data } = await apiJson('/api/school/cafeteria/queue', 'POST', {
        action: 'next', generation: ownedCafeteriaGeneration, turn: cafeteriaState.turn,
      });
      if (data.queue) showCafeteriaQueue(data.queue);
      if (data.ok) queueLine(data.queue);
      else notify('Кезек өзгерді. Камераның күйін тексеріп, қайта басыңыз.', true);
    } finally {
      cafeteriaRequest = false;
      showCafeteriaQueue(cafeteriaState);
    }
  });

  $('#v-cafe-stop')?.addEventListener('click', stopAiCamera);
  const camVideo = $('#v-cam-video');
  const camOverlay = $('#v-cam-overlay');
  const camEmpty = $('#v-cam-empty');
  const pipCard = $('#v-shared-cam-pip');
  const pipVideo = $('#v-pip-video');
  const pipOverlay = $('#v-pip-overlay');

  async function startAiCamera({ previewOnly = false } = {}) {
    try {
      if (!previewOnly && !presentationActive && $('#v-cam-mode')?.value === 'cafeteria') {
        presentationCameraMode = null;
        if (ownedCafeteriaGeneration == null) await beginCafeteriaQueue();
      }
      if (camStream) {
        if (pipCard) pipCard.hidden = false;
        void analyzeWebcamFrame();
        return true;
      }
      const media = navigator.mediaDevices;
      const devices = (await media.enumerateDevices()).filter(device => device.kind === 'videoinput');
      const preferred = devices.find(device => device.deviceId && /rapoo/i.test(device.label));
      const openCamera = device => media.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          ...(device?.deviceId ? { deviceId: { exact: device.deviceId } } : {}),
        },
        audio: false,
      });
      const candidates = [...new Map(
        [preferred, undefined, ...devices.filter(device => device.deviceId)]
          .map(device => [device?.deviceId || '', device])
      ).values()];
      let lastCameraError;
      for (const device of candidates) {
        try {
          camStream = await openCamera(device);
          break;
        } catch (error) {
          if (['NotAllowedError', 'SecurityError'].includes(error.name)) throw error;
          lastCameraError = error;
        }
      }
      if (!camStream) throw lastCameraError || new Error('Веб-камера табылмады.');
      camStream.getVideoTracks()[0]?.addEventListener('ended', stopAiCamera, { once: true });
      if (camVideo) {
        camVideo.srcObject = camStream;
        await camVideo.play();
      }
      if (pipVideo) {
        pipVideo.srcObject = camStream;
        pipVideo.play().catch(() => {});
      }
      if (pipCard && SM()?.isVerifyMode?.()) pipCard.hidden = false;
      if (camEmpty) camEmpty.hidden = true;
      const quickCamBtn = $('#v-dual-cam-quick');
      if (quickCamBtn) quickCamBtn.dataset.on = 'true';
      const cameraLabel = camStream.getVideoTracks()[0]?.label;
      notify(cameraLabel ? `Камера қосылды · ${cameraLabel}` : 'Камера қосылды.');
      if (camTimer) clearInterval(camTimer);
      camTimer = setInterval(analyzeWebcamFrame, 600);
      void analyzeWebcamFrame();
      return true;
    } catch (err) {
      stopAiCamera();
      notify(`Камера ашылмады: ${err.message}`, true);
      return false;
    }
  }

  function stopAiCamera() {
    if (cameraCardRun) {
      cameraCardRun = null;
      if (presentationCameraMode === 'card-qr') presentationCameraMode = 'paused';
      const qrStatus = $('#v-rfid-camera-status');
      if (qrStatus) qrStatus.hidden = true;
      const qrButton = $('#v-rfid-camera');
      if (qrButton) qrButton.textContent = 'Камерамен оқу';
    }
    if (camTimer) { clearInterval(camTimer); camTimer = null; }
    if (camStream) { camStream.getTracks().forEach(t => t.stop()); camStream = null; }
    lastCameraPeople = null;
    if (ownedCafeteriaGeneration != null) {
      const generation = ownedCafeteriaGeneration;
      ownedCafeteriaGeneration = null;
      cafeteriaVoiceScope?.abort();
      cafeteriaVoiceScope = null;
      showCafeteriaQueue(cafeteriaState);
      apiJson('/api/school/cafeteria/queue', 'POST', { action: 'stop', generation }).then(({ data }) => {
        if (data.queue) showCafeteriaQueue(data.queue);
      });
    }
    if (camOverlay) camOverlay.getContext('2d').clearRect(0, 0, camOverlay.width, camOverlay.height);
    if (pipOverlay) pipOverlay.getContext('2d').clearRect(0, 0, pipOverlay.width, pipOverlay.height);
    if (pipCard) pipCard.hidden = true;
    if (camEmpty) camEmpty.hidden = false;
    const quickCamBtn = $('#v-dual-cam-quick');
    if (quickCamBtn) quickCamBtn.dataset.on = 'false';
    if (backendOnline) apiJson('/api/school/cafeteria', 'POST', { people_count: 0, camera_on: false }).catch(() => {});
  }

  function drawDetectionsOnCanvas(cnv, w, h, detections) {
    if (!cnv) return;
    cnv.width = w;
    cnv.height = h;
    const g = cnv.getContext('2d');
    g.clearRect(0, 0, w, h);
    g.lineWidth = 3;
    g.font = '700 13px "Segoe UI", Arial';
    (detections || []).forEach(det => {
      const [x1, y1, x2, y2] = det.box;
      g.strokeStyle = det.color || '#22c55e';
      g.strokeRect(x1, y1, x2 - x1, y2 - y1);
      const tw = g.measureText(det.label).width + 10;
      const tx = Math.max(0, Math.min(x1, w - tw));
      g.fillStyle = det.color || '#22c55e';
      g.fillRect(tx, Math.max(0, y1 - 20), tw, 20);
      g.fillStyle = '#10222d';
      g.fillText(det.label, tx + 5, Math.max(14, y1 - 5));
    });
  }

  async function analyzeWebcamFrame() {
    const srcVid = (camVideo && camVideo.readyState >= 2) ? camVideo : pipVideo;
    if (!camStream || camBusy || !srcVid || srcVid.readyState < 2 || !backendOnline || presentationCameraMode === 'paused') return;
    camBusy = true;
    const stream = camStream;
    try {
      const w = srcVid.videoWidth || 640;
      const h = srcVid.videoHeight || 480;
      const off = document.createElement('canvas');
      off.width = presentationCameraMode === 'card-qr' ? 640 : 480;
      off.height = Math.round((480 / w) * h);
      off.getContext('2d').drawImage(srcVid, 0, 0, off.width, off.height);
      const generation = ownedCafeteriaGeneration;
      const test = currentCheck;
      const cardRun = cameraCardRun;
      const mode = generation == null ? (presentationCameraMode || ($('#v-cam-mode') || {}).value || 'both') : 'cafeteria';
      const blob = await new Promise(res => off.toBlob(res, 'image/jpeg', 0.78));
      const fd = new FormData();
      fd.append('frame', blob, 'frame.jpg');
      const params = new URLSearchParams({ mode, sync_cafeteria: '1' });
      if (mode === 'preview' || (presentationActive && test !== currentCheck) ||
          (mode === 'card-qr' && (!cardRun || cardRun !== cameraCardRun))) return;
      if (mode === 'card-qr') params.set('run_id', cardRun);
      if (presentationActive && test?.ready && mode.startsWith('demo-')) {
        params.set('live_presentation', '1');
        params.set('run_id', test.id);
      }
      if (generation != null) params.set('queue_generation', generation);
      const r = await fetch(`/api/garage/analyze-frame?${params}`, {
        method: 'POST',
        body: fd,
      });
      const d = await r.json();
      if (mode === 'card-qr' && cardRun === cameraCardRun && camStream === stream) {
        drawDetectionsOnCanvas(camOverlay, off.width, off.height, d.detections);
        drawDetectionsOnCanvas(pipOverlay, off.width, off.height, d.detections);
        setText('v-rfid-camera-status', d.ok
          ? (d.role ? d.role + ' · QR белгісі оқылды' : 'Демонстрация картасының QR белгісін камераға көрсетіңіз.')
          : (d.error || 'Камера картаны оқи алмады.'));
        setText('v-pip-target-lbl', 'Демонстрация картасы · QR');
        return;
      }
      if (mode.startsWith('demo-') && camStream === stream && presentationCameraMode === mode) {
        const observation = d.ok ? d.presentation : { status: 'error', error: d.error || 'Гараж моделі жауап бермеді.' };
        if (observation) garageObservation = { ...observation, mode, frame: ++garageFrameNumber };
      }
      if (d.ok && camStream === stream && generation === ownedCafeteriaGeneration) {
        if (d.cafeteria_queue) showCafeteriaQueue(d.cafeteria_queue);
        drawDetectionsOnCanvas(camOverlay, off.width, off.height, d.detections);
        drawDetectionsOnCanvas(pipOverlay, off.width, off.height, d.detections);
        if (d.presentation) return;
        lastCameraPeople = d.person_count;
        const pplTxt = `${d.person_count ?? 0} адам`;
        setText('v-cam-people', pplTxt);
        setText('v-pip-ppl', pplTxt);
        if (d.shared_dual_board?.typec_school_d2_synced) {
          lastSchoolVehicleCommandAt = performance.now();
          setText('v-pip-target-lbl', 'Камера көлікті таныды · D2 көтерілді');
        } else {
          setText('v-pip-target-lbl', mode === 'cafeteria' ? 'Асхана кезегі' : 'Гараж D3 + Мектеп D2/Асхана');
        }
      }
    } catch (_) {
    } finally {
      camBusy = false;
    }
  }

  const sensorCards = [
    {
      id: 'face', zone: 'garage', title: 'Гараж · Адамды тану', pin: 'Face ID',
      purpose: 'Тіркелген адамға жылы сәлем айтады. Базада жоқ адамға қалай тіркелу керегін айтады.',
      hint: 'Камераға қараңыз. Қайта таныту үшін кадрдан шығып, қайта кіріңіз. Дайын кезде «Келесі» батырмасын басыңыз.',
      code: 'SmartGarage_FINAL · 1_face_id.py · dlib / Face ID және бастапқы бет базасы.',
      cameraMode: 'demo-face',
    },
    {
      id: 'vehicle', zone: 'garage', title: 'Гараж · Көлікке рұқсат', pin: 'YOLOv8 · SG90 D3',
      purpose: 'Жеңіл көлік, мотоцикл және велосипед танылса, гараж ашылады.',
      hint: 'Көлікті камераға анық көрсетіңіз. Ұшақ пен қайыққа Аю өз жауабын береді.',
      code: 'YOLO → backend/legacy_garage_worker.py → Arduino №2, D3.',
      cameraMode: 'demo-vehicle',
    },
    {
      id: 'brand', zone: 'garage', title: 'Гараж · Көлік маркасы', pin: 'YOLOv8 · CLIP',
      purpose: 'Камерадан бөлінген көлік суретін бастапқы марка базасымен салыстырады.',
      hint: 'Көліктің толық суретін камераға анық көрсет. Дайын мысалдар phone_photos ішіндегі 3_brands бумасында бар.',
      code: 'SmartGarage_FINAL · 3_car_brand.py · YOLO; brand_id.py · CLIP және vehicles_db үлгілері.',
      cameraMode: 'demo-brand',
    },
    {
      id: 'distance', zone: 'parking', title: 'Мектеп шлагбаумы', pin: 'HC-SR04 D8/D9 · SG90 D2',
      purpose: 'Негізгі режимде HC-SR04 жақындаған затты өлшейді. Камера режимін осы жерден таңдауға болады.',
      hint: 'Затты алдымен 17 см-ден алыс ұстаңыз, сосын 2–14 см-ге жақындатыңыз. Бесінші ашылуда Аю әзіл айтады.',
      code: 'HC-SR04 → POST_AUTO. Камера режимі → POST_CAMERA_OPEN. Екі режим де Arduino №1 тақшасының D2 сервосын көтереді.',
      value: s => s.demo_mode === 'post_camera' ? 'Камера · D2 ' + (s.servo ? 'көтерілді' : 'төмен') : s.distance === 999 ? 'Жаңғырық жоқ · қақпа жабық' : `${s.distance} см · D2 ${s.servo}°`,
      sample: s => s.distance,
    },
    {
      id: 'rfid', zone: 'rfid', title: 'RFID карта', pin: 'RC522 · SPI',
      purpose: 'Оқушы, мұғалім немесе ата-ана картасын оқып, келгенін тіркейді.',
      hint: 'Оқушы мен ата-ана картасын бес реттен, мұғалім картасын бір рет тигіз. LCD экраннан «Қош келдіңіз!» жазуы мен карта иесінің рөлін қара.',
      code: 'SmartSchool_Uno1.ino · checkRFID(); hardware_school.py · RFID телеметриясын рөлге айналдырады.',
      value: s => (s.card_seq || s.rfid_seq) ? (s.card_seq || s.rfid_seq) + ' карта оқылды' : 'Карта күтіп тұр',
      sample: s => s.card_seq ?? s.rfid_seq, delta: 1,
    },
    {
      id: 'qr', zone: 'classroom', title: 'QR арқылы сабаққа тіркелу', pin: 'Телефон · SQLite',
      purpose: 'Оқушы телефоннан кіреді. Қатысу базаға, хабарлама ата-ана мен әкімші панельдеріне түседі.',
      hint: 'Телефон камерасымен сабақ QR-ын сканерле. Мобильді оқушы логині мен құпиясөзін енгізіп, ноутбуктегі санақ жаңарғанын күт.',
      code: 'app.py · student_phone_checkin() → database.py · checkin_student_qr() → class_attendance + parent_notifications.',
      value: (_, state) => `${state.classroom.present_count} / ${state.classroom.total_students} оқушы сабақта`,
      sample: (_, state) => state?.classroom?.students.filter(item => item.present && item.method?.includes('QR')).length ?? null,
      delta: 1,
    },
    {
      id: 'sound', zone: 'classroom', title: 'Шу ескертуі', pin: 'Микрофон D3 · Қызыл диод D5',
      purpose: 'Дыбыс шектен асқанда қызыл диод 2,5 секунд жанады.',
      hint: 'Микрофон жанында бес рет бөлек қол шапалақта. Арасында шамамен бір секунд тыныштық қалдыр. Қызыл шамның жануын көрсет.',
      code: 'SmartSchool_Uno1.ino · D3 FALLING үзілісі → redPulse → digitalWrite(RED_LED, HIGH).',
      value: s => s.noise_detected ? 'Шу анықталды · D5 қосулы' : 'Тыныш',
      sample: s => s.sound == null ? null : Number(s.noise_detected && s.red_led), delta: 1,
    },
    {
      id: 'light', zone: 'classroom', title: 'Жарық', pin: 'LDR A0 · Ақ LED D7',
      purpose: 'Жарық деңгейі бойынша ақ шамды қосады.',
      hint: 'Алдымен датчикке жарық түсір. Содан кейін оны қолмен көлегейлеп, ақ шамның жанғанын көрсет.',
      code: 'SmartSchool_Uno1.ino · analogRead(LDR_PIN); A0 > 500 болса D7 қосылады.',
      value: s => `${s.light} · шам ${s.white_led ? 'қосулы' : 'өшірулі'}`,
      sample: s => s.light, delta: 12,
    },
    {
      id: 'soil', zone: 'garden', title: 'Топырақ ылғалы', pin: 'Зонд A1 · Реле D4',
      purpose: 'Топырақ ылғалына қарай су сорғысын басқарады.',
      hint: 'Зондты дымқыл топыраққа енгізіп, көрсеткіш 70%-дан асқанын көрсет. Демо кезінде сорғы жабық тұрады.',
      code: 'DEMO_SOIL → A1 ғана өлшенеді. Ылғал > 70% болса реплика дайын; D4 сөнулі.',
      value: s => s.moisture === 0 ? '0% · зондты тексер' : `${s.moisture}% · сорғы ${s.relay ? 'қосулы' : 'өшірулі'}`,
      sample: s => s.soil_raw, delta: 12,
    },
    {
      id: 'camera', zone: 'cafeteria', title: 'Асхана камерасы', pin: 'USB · YOLOv8',
      purpose: 'Камера әр адамның кезек нөмірін және қалған уақытты көрсетеді.',
      hint: 'Екі адам кадрға кірсін. Бірінші және екінші кезек белгіленгенде, Аю тәртіп сақтауды еске салады.',
      code: 'YOLOv8 адамды анықтайды. CafeteriaQueue келу ретін сақтап, әр адамға 60 секунд береді.',
      value: () => lastCameraPeople == null ? 'Кадр күтіп тұр' : `${lastCameraPeople} адам`,
      sample: () => lastCameraPeople, delta: 1,
    },
  ];
  const runButton = $('#v-run-system');
  const sensorGrid = $('#v-sensor-grid');
  const nextSensorBtn = $('#v-sensor-next');
  let sensorIndex = 0;
  let currentCheck = null;
  let checkNeedsRetry = false;
  let checkPassed = false;
  let presentationActive = false;
  let ledTestPending = false;
  let runPending = false;
  let demoBoardMode = null;
  let demoHeartbeatPending = false;
  let presentationLines = {};

  async function loadPresentationLines() {
    if (Object.keys(presentationLines).length) return;
    const { data } = await apiJson('/api/presentation/jokes');
    presentationLines = data || {};
  }
  let rfidWalkActive = false;
  const scopedStages = new Set(['distance', 'rfid', 'sound', 'light', 'soil']);
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

  async function setDemoBoardMode(mode, signal) {
    signal?.throwIfAborted();
    demoBoardMode = mode;
    const command = 'DEMO_' + mode.toUpperCase();
    const { data } = await apiJson('/api/school/command', 'POST', { command, allow_virtual: false });
    if (!data.ok) throw new Error(data.error || data.message || 'Мектеп тақшасы жауап бермеді.');
    for (let i = 0; i < 10; i++) {
      await pause(150);
      signal?.throwIfAborted();
      const { data: live } = await apiJson('/api/live/state');
      if (live.school?.mode === 'hardware' && live.school.demo_mode === mode) return live.school;
    }
    demoBoardMode = null;
    await setSchoolWork(false);
    throw new Error('Uno #1 тақшасына жаңа SmartSchool_Uno1.ino кодын жүктеңіз. Датчик режимі расталмады.');
  }

  setInterval(async () => {
    if ((!presentationActive && !voiceOwnsBoard) || !demoBoardMode || demoHeartbeatPending) return;
    demoHeartbeatPending = true;
    try {
      await apiJson('/api/school/command', 'POST', { command: 'DEMO_KEEPALIVE', allow_virtual: false });
    } finally {
      demoHeartbeatPending = false;
    }
  }, 2500);

  const boardTests = {
    test_sound: ['sound', 'Шу датчигі дайын. Бір рет қол шапалақтаңыз.', 'classroom'],
    test_soil: ['soil', 'Ылғал датчигі дайын. Зондты топыраққа тигізіңіз.', 'yard'],
    test_light: ['light', 'Жарық датчигі дайын. Алдымен жарық түсіріп, содан кейін көлегейлеңіз.', 'classroom'],
    test_rfid: ['rfid', 'RFID дайын. Картаны оқырманға жақындатыңыз.', 'rfid'],
    test_distance: ['post_auto', 'Қашықтық датчигі дайын. Көлікті шлагбаумға жақындатыңыз.', 'entrance'],
    barrier_auto_on: ['post_auto', 'Посттың автоматты режимі қосылды.', 'entrance'],
  };
  const switches = {
    lcd_on: ['DISPLAY_ON', 'lcd_on', true, 'LCD дисплей қосылды.'],
    lcd_off: ['DISPLAY_OFF', 'lcd_on', false, 'LCD дисплей өшірілді.'],
    lamp_on: ['WHITE_LED_ON', 'white_led', true, 'Ақ жарық жанды.'],
    lamp_off: ['WHITE_LED_OFF', 'white_led', false, 'Ақ жарық сөнді.'],
    barrier_up: ['SERVO_OPEN', 'servo', 90, 'Шлагбаум көтерілді.'],
    barrier_down: ['SERVO_CLOSE', 'servo', 0, 'Шлагбаум төмен түсті.'],
  };

  async function prepareVoiceBoards() {
    const { data } = await apiJson('/api/live/state');
    if ((data?.school?.connected && data?.garage?.connected) || Date.now() - lastVoiceBoardSearch < 12000) return;
    lastVoiceBoardSearch = Date.now();
    await apiJson('/api/hardware/auto-connect', 'POST');
  }

  async function voiceBoardState(board, signal) {
    const { data } = await apiJson('/api/live/state');
    signal.throwIfAborted();
    if (!data?.[board]?.connected) {
      throw new Error(board === 'garage' ? 'Гараждың Uno №2 тақшасы байланысқа шықпады.' : 'Посттың Uno №1 тақшасы байланысқа шықпады.');
    }
    return data[board];
  }
  let lastVoiceBoardSearch = -Infinity;
  let voiceOwnsBoard = false;
  let voiceTestMode = null;
  let voiceNoiseSeq = null;
  let voiceNoiseAlertAt = -Infinity;
  let standaloneRfid = null;
  let cameraCardRun = null;
  let voiceActionPending = false;

  function renderVoiceTelemetry(data) {
    const target = $('#ayu-control-device');
    if (!target) return;
    const school = data?.school;
    const garage = data?.garage;
    const scope = voiceOwnsBoard && school?.connected ? voiceTestMode : null;
    const readings = {
      sound: school?.noise_detected ? 'Шу анықталды · қызыл диод жанды' : 'Шу датчигі тыңдап тұр',
      noise_watch: school?.noise_detected ? 'Шу анықталды · қызыл диод жанды' : 'Шу ескертуі қосулы',
      soil: `Топырақ ылғалы ${school?.moisture ?? '—'}% · сорғы ${school?.relay ? 'қосулы' : 'сөнулі'}`,
      light: `Жарық мәні ${school?.light ?? '—'} · шам ${school?.white_led ? 'қосулы' : 'сөнулі'}`,
      rfid: `${school?.lcd_line1 || 'Картаны жақындатыңыз'} · ${school?.lcd_line2 || ''}`,
      post_auto: `Пост автоматты режимде · ${school?.distance === 999 ? '—' : school?.distance ?? '—'} см · D2 ${school?.servo ?? 0}°`,
      manual: `LCD ${school?.lcd_on ? 'қосулы' : 'сөнулі'} · ақ жарық ${school?.white_led ? 'қосулы' : 'сөнулі'} · D2 ${school?.servo ?? 0}°`,
    };
    const garageLabel = garage?.connected ? `Гараж ${garage.port} · D3 ${garage.servo_angle}°` : 'Гараж тақшасы ажыратулы';
    const schoolLabel = school?.connected ? `Мектеп ${school.port}` : 'Мектеп тақшасы ажыратулы';
    const text = `${schoolLabel} · ${garageLabel} · ${camStream ? 'Камера қосулы' : 'Камера сөнулі'}${scope ? ' — ' + readings[scope] : ''}`;
    if (target.textContent !== text) target.textContent = text;
  }

  async function releaseVoiceBoard() {
    if (!voiceOwnsBoard) return false;
    voiceOwnsBoard = false;
    voiceTestMode = null;
    standaloneRfid = null;
    if (cameraCardRun) stopAiCamera();
    voiceNoiseSeq = null;
    demoBoardMode = null;
    try {
      await setSchoolWork(false);
    } catch (error) {
      // The Uno watchdog closes manual outputs if serial became unavailable.
      throw new Error(error.message || 'Тақшамен байланыс үзілді.');
    }
    return true;
  }

  async function waitForVoiceOutput(name, desired, signal) {
    for (let attempt = 0; attempt < 12; attempt++) {
      signal.throwIfAborted();
      const { data } = await apiJson('/api/live/state');
      if (data.school?.mode === 'hardware' && data.school.demo_mode === 'manual' && data.school[name] === desired) return;
      await pause(140);
    }
    throw new Error('Тақша құрылғының өзгерген күйін растаған жоқ.');
  }

  async function voiceAction(command, signal) {
    if (lastLiveSnapshot?.timed_rule?.active) throw new Error('Уақыттық пәрмен орындалып жатыр. Алдымен оны тоқтатыңыз.');
    if (voiceActionPending || runPending) throw new Error('Алдыңғы әрекет әлі орындалып жатыр.');
    if (presentationActive) throw new Error('Реттелген таныстыру жүріп жатыр. Жеке дауыстық сынаққа өту үшін оны тоқтатыңыз.');
    voiceActionPending = true;
    try {
      signal.throwIfAborted();
      if (command === 'garage_open' || command === 'garage_close') {
        await voiceBoardState('garage', signal);
        const open = command === 'garage_open';
        const { data } = await apiJson('/api/garage/gate', 'POST', { open, hold_seconds: 6, allow_virtual: false });
        if (!data.ok) throw new Error(data.error);
        return open ? 'Гараждың D3 сервосына ашу пәрмені жіберілді.' : 'Гараждың D3 сервосына жабу пәрмені жіберілді.';
      }
      if (command === 'camera_on') {
        if (ownedCafeteriaGeneration == null) presentationCameraMode = 'preview';
        if (!await startAiCamera({ previewOnly: true })) throw new Error('Веб-камера ашылмады.');
        return 'Веб-камера қосылды.';
      }
      if (command === 'camera_off') {
        presentationCameraMode = 'paused';
        stopAiCamera();
        return 'Веб-камера өшірілді.';
      }
      if (command === 'test_stop') {
        await releaseVoiceBoard();
        return 'Сынақ тоқтатылды.';
      }
      if (command === 'barrier_auto_off') {
        if (voiceTestMode === 'post_auto') await releaseVoiceBoard();
        return 'Посттың автоматты режимі өшірілді.';
      }
      if (command === 'noise_watch_off') {
        if (voiceTestMode === 'noise_watch') await releaseVoiceBoard();
        return 'Шу ескертуі өшірілді.';
      }
      if (command === 'noise_watch_on') {
        await voiceBoardState('school', signal);
        voiceOwnsBoard = true;
        try {
          const board = await setDemoBoardMode('sound', signal);
          voiceNoiseSeq = board.noise_seq ?? 0;
          voiceNoiseAlertAt = -Infinity;
          voiceTestMode = 'noise_watch';
          SM()?.focusVerifyZone?.('classroom');
          return 'Шу бақылауы қосылды. Сынып, сәл тынышталайық.';
        } catch (error) {
          await releaseVoiceBoard().catch(() => {});
          throw error;
        }
      }
      if (Object.hasOwn(boardTests, command)) {
        const [mode, ready, zone] = boardTests[command];
        await voiceBoardState('school', signal);
        voiceOwnsBoard = true;
        voiceTestMode = null;
        try {
          const board = await setDemoBoardMode(mode, signal);
          voiceTestMode = mode;
          if (mode === 'rfid') standaloneRfid = { counts: { ...board.counts }, jokes: new Set() };
          SM()?.focusVerifyZone?.(zone);
          if (command === 'test_soil') {
            const value = Math.min(100, Math.max(0, Math.round(board.moisture || 0)));
            return { message: 'Топырақ ылғалы — ' + value + ' пайыз.', value };
          }
          return ready;
        } catch (error) {
          await releaseVoiceBoard().catch(() => {});
          throw error;
        }
      }
      if (Object.hasOwn(switches, command)) {
        const [serial, field, value, notice] = switches[command];
        const school = await voiceBoardState('school', signal);
        if (school.lcd_on == null) throw new Error('Мектеп тақшасына дауыстық басқаруы бар жаңа Arduino кодын жүктеңіз.');
        voiceOwnsBoard = true;
        if (school.demo_mode !== 'manual') await setDemoBoardMode('manual', signal);
        demoBoardMode = 'manual';
        voiceTestMode = 'manual';
        signal.throwIfAborted();
        const { data } = await apiJson('/api/school/command', 'POST', { command: serial, allow_virtual: false });
        if (!data.ok) throw new Error(data.error);
        await waitForVoiceOutput(field, value, signal);
        return notice;
      }
      throw new Error('Пәрмен танылмады.');
    } finally {
      voiceActionPending = false;
      if (signal.aborted && voiceOwnsBoard) await releaseVoiceBoard().catch(() => {});
      if (backendOnline) pollLiveState();
    }
  }

  let ownTimedRule = null;
  let narratedRulePhase = null;

  async function runTimedRule(rule, signal) {
    if (presentationActive || runPending || voiceActionPending) throw new Error('Алдымен датчик сынағын тоқтатыңыз.');
    await releaseVoiceBoard();
    signal.throwIfAborted();
    const response = await fetch('/api/voice-control/rule', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(rule), signal,
    });
    const data = await response.json();
    if (!data.ok) throw new Error(data.error || 'Уақыттық пәрмен қосылмады.');
    ownTimedRule = data.rule.id;
    narratedRulePhase = null;
    showTimedRule(data.rule, lastLiveSnapshot?.school);
  }

  function showTimedRule(rule, board) {
    if (!rule || !rule.id) return;
    const panel = $('#ayu-timed-card');
    if (panel) panel.hidden = false;
    const target = rule.device === 'lamp' ? 'Ақ шам' : 'LCD дисплей';
    const output = rule.device === 'lamp' ? board?.white_led : board?.lcd_on;
    const states = {
      starting: 'Тақшаның жауабын күтіп тұр.',
      running: (output ? 'Қосулы' : 'Сөнулі') + ' · ' + rule.remaining + ' сек қалды',
      finished: 'Аяқталды. Құрылғы өшірілді.',
      stopped: 'Тоқтатылды.',
      error: rule.error || 'Тақшамен байланыс үзілді.',
    };
    setText('ayu-timed-status', target + ' · әр ' + rule.interval + ' сек · ' + states[rule.phase]);
    const stop = $('#ayu-timed-stop');
    if (stop) stop.disabled = !rule.active;
    if (ownTimedRule !== rule.id || narratedRulePhase === rule.phase) return;
    narratedRulePhase = rule.phase;
    if (rule.phase === 'running') {
      void speakPresentedLine('control_rule_started', { caption: 'ayu-control-spoken', rule });
    } else if (rule.phase === 'finished') {
      void speakPresentedLine('control_rule_finished', { caption: 'ayu-control-spoken' });
    }
  }

  $('#ayu-timed-stop')?.addEventListener('click', async () => {
    try {
      const { data } = await apiJson('/api/voice-control/rule', 'POST', { action: 'stop' });
      if (!data.ok) throw new Error(data.error);
    } catch (error) {
      notify(error.message, true);
    }
  });

  window.SchoolMindVoiceControl = {
    prepare: prepareVoiceBoards,
    canListen: () => !presentationActive && !runPending && !ayuMicTurn,
    run: voiceAction,
    runRule: runTimedRule,
    speak: (command, requestSignal, result) => speakPresentedLine(
      command === 'test_soil' && result?.value !== undefined ? 'control_soil_value' : 'control_' + command,
      { caption: 'ayu-control-spoken', requestSignal, value: result?.value }
    ),
    stop: () => voiceActionPending ? Promise.resolve() : releaseVoiceBoard(),
  };

  const rfidStart = $('#v-rfid-start');
  const rfidStop = $('#v-rfid-stop');
  const rfidCamera = $('#v-rfid-camera');
  rfidStart?.addEventListener('click', async () => {
    if (presentationActive || runPending || voiceActionPending) return;
    rfidStart.disabled = true;
    try {
      await voiceAction('test_rfid', AbortSignal.timeout(6000));
      void speakPresentedLine('control_test_rfid', { caption: 'v-rfid-last' });
    } catch (error) {
      setText('v-rfid-link', error.message);
    } finally {
      rfidStart.disabled = presentationActive || voiceTestMode === 'rfid';
    }
  });
  rfidStop?.addEventListener('click', () => {
    if (voiceTestMode === 'rfid') void releaseVoiceBoard().catch(error => notify(error.message, true));
  });

  rfidCamera?.addEventListener('click', async () => {
    if (cameraCardRun) {
      stopAiCamera();
      return;
    }
    if (presentationActive || runPending || voiceActionPending || ownedCafeteriaGeneration != null) {
      notify('Алдымен жүріп тұрған таныстырылымды немесе асхана кезегін тоқтатыңыз.', true);
      return;
    }
    rfidCamera.disabled = true;
    const cardStatus = $('#v-rfid-camera-status');
    if (cardStatus) cardStatus.hidden = false;
    try {
      if (voiceTestMode !== 'rfid' || lastLiveSnapshot?.school?.demo_mode !== 'rfid') {
        await voiceAction('test_rfid', AbortSignal.timeout(6500));
      }
      cameraCardRun = crypto.randomUUID();
      presentationCameraMode = 'card-qr';
      rfidCamera.textContent = 'Камерамен оқуды тоқтату';
      if (!await startAiCamera({ previewOnly: true })) throw new Error('Веб-камера ашылмады.');
      setText('v-rfid-camera-status', 'Демонстрация картасының QR белгісін камераға көрсетіңіз.');
    } catch (error) {
      if (cardStatus) cardStatus.hidden = false;
      setText('v-rfid-camera-status', error.message);
    } finally {
      rfidCamera.disabled = false;
    }
  });

  function showRfidReader(school) {
    const active = school.connected && school.demo_mode === 'rfid';
    if (rfidStart) rfidStart.disabled = !school.connected || presentationActive || runPending || voiceActionPending || active;
    if (rfidStop) rfidStop.disabled = !active || voiceTestMode !== 'rfid';
    if (!active) {
      setText('v-rfid-link', 'RFID сынағы күту күйінде.');
      return;
    }
    const version = Number.isInteger(school.rfid_version) ? ' · 0x' + school.rfid_version.toString(16).toUpperCase().padStart(2, '0') : '';
    setText('v-rfid-link', school.rfid_link_ready === true ? 'RC522 жауап беріп тұр' + version
      : school.rfid_link_ready === false ? 'LCD қосулы. RC522 дұрыс жауап бермей тұр' + version
      : 'LCD қосулы. RC522 диагностикасын күтіп тұр.');
    const count = school.card_seq || school.rfid_seq;
    if (school.last_uid && count) {
      const source = school.last_event?.source === 'camera_qr' ? 'Камера QR' : 'RC522';
      setText('v-rfid-last', (school.last_student_role || 'Карта') + ' · ' + source + ' · оқылым: ' + count);
    }
    if (voiceTestMode !== 'rfid' || !standaloneRfid) return;
    for (const [role, key] of [['student', 'students'], ['teacher', 'teachers'], ['parent', 'parents']]) {
      const taps = (school.counts?.[key] || 0) - (standaloneRfid.counts[key] || 0);
      const action = taps >= 5 && role !== 'teacher' ? 'rfid_' + role : taps >= 1 ? 'rfid_welcome_' + role : null;
      if (action && !standaloneRfid.jokes.has(action)) {
        standaloneRfid.jokes.add(action);
        void speakPresentedLine(action, { caption: 'ayu-control-spoken' });
      }
    }
  }

  function speakPresentedLine(event, { caption = 'v-presentation-line', label = '', requestSignal, value, rule } = {}) {
    const text = presentationLines[event]?.text;
    if ($('#t-sound')?.getAttribute('aria-pressed') === 'false') {
      if (text) setText(caption, text);
      return Promise.resolve();
    }
    return enqueueVoice(async queuedSignal => {
      const signal = requestSignal ? AbortSignal.any([queuedSignal, requestSignal]) : queuedSignal;
      if (signal.aborted) return;
      if (text) setText(caption, text);
      try {
        const r = await fetch('/api/presentation/voice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ event, label, value, rule, enabled: true }),
          signal: AbortSignal.any([signal, AbortSignal.timeout(40000)]),
        });
        const reply = await r.json();
        if (!reply.audio_url) throw new Error(reply.error || 'Gemini аудио қайтармады.');
        if (signal.aborted) return;
        setText(caption, reply.text);
        await renderVoice(reply.audio_url, reply.text, { skipBubble: true }, signal);
      } catch (error) {
        if (!signal.aborted) {
          notify(error.name === 'TimeoutError' ? 'Gemini дауысы уақытында жауап бермеді.' : error.message, true);
        }
      }
    }, { presentation: true });
  }

  function triggerPresentationJoke(test, event, message) {
    if (test.jokes.has(event)) return;
    test.jokes.add(event);
    const text = presentationLines[event]?.text || message;
    SM()?.setStatus?.(text, 'ok');
    speakPresentedLine(event);
  }

  function mobileAttendanceLink(data, session) {
    if (!session?.qr_token) return null;
    const sites = data?.classroom_sites;
    const synced = sites?.ready && data.classroom?.session?.qr_token === session.qr_token;
    const origin = sites?.configured ? (synced ? sites.origin : null) : data?.phone_origin;
    return origin ? `${origin}/student?qr_session=${encodeURIComponent(session.qr_token)}` : null;
  }

  function sensorSequenceInProgress() {
    return presentationActive && sensorIndex < sensorCards.length;
  }

  function speakCheck(event, label) {
    return speakPresentedLine(event, { label });
  }

  function garageObservationText(card, observation) {
    if (!observation || observation.mode !== card.cameraMode) return 'Кадр мен модельдің жауабын күтіп тұр';
    if (observation.status === 'error') return observation.error;
    if (card.id === 'face') {
      if (observation.status === 'registered') return `${observation.name} · тіркелген. ${observation.gate_open ? 'D3 қақпасы ашық.' : 'Қош келдіңіз!'}`;
      if (observation.status === 'unregistered') return 'Сіз базада жоқсыз. Тіркелгеннен кейін кіре аласыз.';
      return observation.profiles ? 'Адамның беті кадрда көрінбеді' : 'Тіркелген бет үлгісі жоқ';
    }
    if (observation.status === 'too_far') return 'Көлікті камераға жақындатыңыз';
    if (observation.status === 'no_vehicle') return 'Көлік кадрда анықталмады';
    if (card.id === 'vehicle') {
      if (observation.status === 'registered') {
        return observation.brand ? `${observation.brand} · база бойынша рұқсат берілді`
          : `${observation.label} · түрі бойынша рұқсат берілді`;
      }
      return observation.label + ' · кіруге рұқсат жоқ.';
    }
    if (observation.status === 'recognized') return observation.brand + (observation.gate_open ? ' · D3 ашық' : '');
    if (observation.status === 'registered') return observation.label + ' · кіруге рұқсат. Марка әзірге анықталмады.';
    return (observation.label || 'Көлік') + ' · кіруге рұқсат жоқ.';
  }

  function resetSensorSequence() {
    sensorIndex = 0;
    currentCheck?.abort.abort();
    currentCheck = null;
    checkNeedsRetry = false;
    checkPassed = false;
    sensorCards.forEach(card => showSensorResult(card, '', ''));
  }

  async function stopPresentation() {
    presentationActive = false;
    const scoped = demoBoardMode;
    demoBoardMode = null;
    presentationCameraMode = null;
    stopAiCamera();
    stopAudio();
    garageObservation = null;
    if (lastLiveSnapshot?.school?.connected && (scoped || lastLiveSnapshot.school.work_enabled === true)) {
      await setSchoolWork(false);
    }
    if (lastLiveSnapshot?.garage?.gate_open) {
      const { data } = await apiJson('/api/garage/gate', 'POST', { open: false });
      if (!data.ok) throw new Error(data.error || 'Гараж қақпасы жауап бермеді.');
    }
    renderAyuMic();
  }

  async function selectSensorCheckStage(index) {
    if (currentCheck && !currentCheck.outcomes.size) {
      showSensorResult(sensorCards[sensorIndex], 'Сынақ тоқтатылды. Қайта тексеруге болады.', 'warn');
    }
    currentCheck?.abort.abort();
    currentCheck = null;
    checkPassed = false;
    checkNeedsRetry = false;
    presentationCameraMode = 'paused';
    if (camStream || ownedCafeteriaGeneration != null) stopAiCamera();
    stopAudio();
    garageObservation = null;
    setText('v-presentation-line', '');

    sensorIndex = index;
    if (sensorCards[index]) goToGuideStep(index);
    if (demoBoardMode !== 'idle' && (demoBoardMode || lastLiveSnapshot?.school?.work_enabled)) {
      try {
        await setDemoBoardMode('idle');
      } catch (error) {
        demoBoardMode = null;
        await setSchoolWork(false).catch(() => {});
        throw error;
      }
    }
  }

  async function navigateSensorChecks(index) {
    if (runPending || voiceActionPending || ledTestPending) return;
    if (!presentationActive) {
      goToGuideStep(index);
      return;
    }
    if (index === sensorIndex) return;
    runPending = true;
    renderSensorChecks(lastLiveSnapshot);
    try {
      await selectSensorCheckStage(index);
      const card = sensorCards[index];
      if (card) {
        void speakCheck('next_' + card.id);
        $(`[data-sensor-card="${card.id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      } else {
        await stopPresentation();
      }
    } catch (error) {
      notify(error.message, true);
    } finally {
      runPending = false;
      renderAyuMic();
      renderSensorChecks(backendOnline ? lastLiveSnapshot : null);
    }
  }

  nextSensorBtn?.addEventListener('click', () => {
    if (!nextSensorBtn.hidden) void navigateSensorChecks(sensorIndex + 1);
  });

  if (sensorGrid) {
    sensorGrid.innerHTML = sensorCards.map((card, index) => `
      <article class="vd-sensor-card" data-sensor-card="${card.id}">
        <header><h4><span class="vd-sensor-index">${index + 1}</span> ${card.title}</h4><span>${card.pin}</span></header>
        <p>${card.purpose}</p>
        ${card.id === 'distance' ? '<label><input type="checkbox" id="v-post-camera-mode"> Камерамен тек жеңіл көлікті өткізу</label>' : ''}
        <details class="vd-sensor-code"><summary>Подсказка және код</summary><p class="vd-stage-hint"></p><p class="vd-stage-code"></p></details>
        ${card.id === 'qr' ? '<div id="v-demo-qr" class="vd-demo-qr" hidden><img id="v-demo-qr-img" alt="Телефонға арналған сабақ QR коды"><a href="/attendance" target="_blank" rel="noopener">Мұғалім мен ата-ана кабинеті</a><button id="v-demo-new-lesson" type="button" class="vd-btn">Жаңа сабақ ашу</button></div>' : ''}
        <div class="vd-sensor-reading">
          <strong id="v-sensor-${card.id}-value">Күтуде</strong>
          <button type="button" class="vd-btn" data-sensor-check="${card.id}" disabled>Тексеру</button>
        </div>
        <p class="vd-sensor-result" id="v-sensor-${card.id}-result" role="status" hidden></p>
        ${card.id === 'sound' ? '<button type="button" class="vd-btn vd-led-test" id="v-test-red-led" disabled>Қызыл диодты 2,5 с жағу</button><p id="v-red-led-result" class="vd-sensor-result" role="status" hidden></p>' : ''}
      </article>`).join('');
    sensorCards.forEach(card => {
      const panel = $(`[data-sensor-card="${card.id}"]`);
      $('.vd-stage-hint', panel).textContent = card.hint;
      $('.vd-stage-code', panel).textContent = card.code;
    });
    sensorGrid.addEventListener('click', async e => {
      if (e.target.closest('#v-test-red-led')) {
        if (ledTestPending) return;
        if (presentationActive && lastLiveSnapshot?.school?.demo_mode !== 'sound') return;
        ledTestPending = true;
        const result = $('#v-red-led-result');
        result.hidden = false;
        result.textContent = 'D5 шығысы тексеріліп жатыр…';
        try {
          const { data } = await apiJson('/api/school/command', 'POST', { command: 'NOISE_LED_TEST', allow_virtual: false });
          if (!data.ok) throw new Error(data.error || 'Тақша жауап бермеді.');
          let confirmed = false;
          for (let i = 0; i < 7 && !confirmed; i++) {
            await new Promise(resolve => setTimeout(resolve, 250));
            const { data: state } = await apiJson('/api/live/state');
            confirmed = state.school?.red_led === true;
          }
          result.dataset.level = confirmed ? 'ok' : 'warn';
          result.textContent = confirmed ? 'Тақша D5 қызыл шығысын қосты. Диодтың жанғанын макеттен қара.'
            : 'D5 сигналы тақшадан расталмады.';
        } catch (err) {
          result.dataset.level = 'warn';
          result.textContent = err.message;
        } finally {
          ledTestPending = false;
        }
        return;
      }
      const newLesson = e.target.closest('#v-demo-new-lesson');
      if (newLesson) {
        if (currentCheck || sensorCards[sensorIndex]?.id !== 'qr') return;
        newLesson.disabled = true;
        try {
          const lesson = lastLiveSnapshot?.classroom?.session;
          const { data } = await apiJson('/api/classroom/session', 'POST', {
            subject_kk: lesson?.subject_kk, room_kk: lesson?.room_kk,
            teacher_name: lesson?.teacher_name, reset_attendance: true,
          });
          if (!data.ok) throw new Error(data.error || 'Сабақ ашылмады.');
          await pollLiveState();
        } catch (error) {
          notify(error.message, true);
        } finally {
          newLesson.disabled = false;
        }
        return;
      }
      const button = e.target.closest('[data-sensor-check]');
      if (!button || button.disabled || runPending || voiceActionPending || ledTestPending) return;
      const index = sensorCards.findIndex(card => card.id === button.dataset.sensorCheck);
      const card = sensorCards[index];
      if (!card) return;
      if (lastLiveSnapshot?.timed_rule?.active) {
        notify('Уақыттық пәрмен орындалып жатыр. Алдымен оны тоқтатыңыз.', true);
        return;
      }
      runPending = true;
      renderSensorChecks(lastLiveSnapshot);
      try {
        if (!presentationActive) {
          cancelAyuMic();
          await window.SchoolMindCommandMic?.stop();
          await releaseVoiceBoard();
          presentationActive = true;
          void loadPresentationLines().catch(() => {});
        }
        await selectSensorCheckStage(index);
        const state = lastLiveSnapshot;
        const postCamera = card.id === 'distance' && $('#v-post-camera-mode')?.checked;
        const boardMode = card.id === 'distance' ? (postCamera ? 'post_camera' : 'post_auto') : card.id;
        const test = { base: card.sample?.(state?.school || {}, state), expires: Infinity, ready: false,
          outcomes: new Map(), lastFrame: 0, signature: '', jokes: new Set(),
          id: crypto.randomUUID(), abort: new AbortController(), boardMode };
        currentCheck = test;
        showSensorResult(card, card.hint, 'pending');
        if (scopedStages.has(card.id)) {
          const board = await setDemoBoardMode(test.boardMode, test.abort.signal);
          test.gates = board.gate_seq || 0;
          test.noises = board.noise_seq || 0;
          test.students = board.counts?.students || 0;
          test.parents = board.counts?.parents || 0;
          test.teachers = board.counts?.teachers || 0;
          test.brightSeen = !board.white_led;
        }
        if (card.cameraMode || postCamera || card.id === 'camera') {
          presentationCameraMode = card.cameraMode || (postCamera ? 'school-approach' : 'cafeteria');
          garageObservation = null;
          if (currentCheck !== test) return;
          if (card.id === 'camera') await beginCafeteriaQueue();
          if (!await startAiCamera()) throw new Error('Камераны ашу керек. Рұқсат пен қосылымын тексер.');
        }
        if (scopedStages.has(card.id)) await pollLiveState();
        if (currentCheck === test) {
          test.ready = true;
          test.expires = card.cameraMode ? Infinity : Date.now() + (['distance', 'rfid', 'sound', 'qr', 'camera'].includes(card.id) ? 150000 : 45000);
          if (!card.cameraMode) void speakCheck(postCamera ? 'test_post_camera' : 'test_' + card.id);
        }
      } catch (err) {
        currentCheck = null;
        presentationCameraMode = 'paused';
        if (camStream || ownedCafeteriaGeneration != null) stopAiCamera();
        if (demoBoardMode && demoBoardMode !== 'idle') {
          demoBoardMode = null;
          await setSchoolWork(false).catch(() => {});
        }
        checkNeedsRetry = sensorIndex === index;
        showSensorResult(card, err.message, 'warn');
      } finally {
        runPending = false;
        renderAyuMic();
        renderSensorChecks(backendOnline ? lastLiveSnapshot : null);
      }
    });
  }

  function showSensorResult(card, text, level) {
    const el = $(`#v-sensor-${card.id}-result`);
    if (!el) return;
    el.textContent = text;
    el.dataset.level = level;
    el.hidden = !text;
  }

  function renderSensorChecks(data) {
    const s = data?.school || {};
    const ledBtn = $('#v-test-red-led');
    if (ledBtn) ledBtn.disabled = !s.connected || ledTestPending || !!currentCheck || s.demo_mode !== 'sound';
    const garage = data?.garage;
    const mobileUrl = mobileAttendanceLink(data, data?.classroom?.session);
    const isQrStep = sensorCards[sensorIndex]?.id === 'qr';
    const qrBox = $('#v-demo-qr');
    if (qrBox) {
      qrBox.hidden = !isQrStep || !mobileUrl;
      if (!qrBox.hidden) {
        const src = `/api/classroom/qr.svg?url=${encodeURIComponent(mobileUrl)}`;
        const img = $('#v-demo-qr-img');
        if (img?.getAttribute('src') !== src) img?.setAttribute('src', src);
      }
    }
    for (const [index, card] of sensorCards.entries()) {
      const ready = card.cameraMode ? garage?.connected
        : card.id === 'qr' ? !!mobileUrl
        : card.id === 'camera' ? !!data
        : s.connected && s.mode === 'hardware';
      const sample = card.sample?.(s, data);
      const activeReading = ready && (card.id === 'qr' || card.id === 'camera' || card.id === s.demo_mode ||
        (card.id === 'distance' && ['post_auto', 'post_camera'].includes(s.demo_mode)));
      setText(`v-sensor-${card.id}-value`, card.cameraMode ? garageObservationText(card, garageObservation)
        : sample != null && activeReading ? card.value(s, data)
        : card.id === 'qr' ? (data?.classroom_sites?.error || 'Sites-пен байланыс күтілуде') : 'Күтуде');
      const isCurrent = index === sensorIndex;
      const test = isCurrent ? currentCheck : null;
      if (test?.ready) {
        let message = '';
        let passed = false;
        if (card.cameraMode) {
          const observation = garageObservation;
          if (observation?.mode === card.cameraMode && observation.frame !== test.lastFrame) {
            test.lastFrame = observation.frame;
            if (observation.status === 'error') message = observation.error;
            const status = observation.status;
            const visible = ['registered', 'unregistered', 'recognized'].includes(status);
            const signature = visible ? [status, observation.name, observation.brand, observation.category].join(':') : '';
            if (visible && signature !== test.signature) {
              const result = garageObservationText(card, observation);
              test.outcomes.set(status, result);
              const event = observation.presentation_voice ||
                (card.id === 'face' ? (status === 'registered' ? 'face_ok' : 'face_no') : 'brand_ok');
              void speakCheck(event, observation.name || observation.brand);
            }
            test.signature = signature;
          }
          if (test.outcomes.size) showSensorResult(card, garageObservationText(card, observation),
            observation?.status === 'unregistered' ? 'warn' : 'ok');
        } else if (scopedStages.has(card.id) && s.demo_mode !== test.boardMode) {
          message = 'Тақша бұл датчик режимін растауды тоқтатты.';
        } else if (card.id === 'distance') {
          const cycles = Math.max(0, (s.gate_seq || 0) - test.gates);
          showSensorResult(card, `Шлагбаум: ${Math.min(5, cycles)}/5 ашылды · ${s.servo ? 'ашық' : 'жабық'}`, 'pending');
          if (cycles >= 5) triggerPresentationJoke(test, 'distance', 'Шлагбаум бес рет көтерілді.');
          passed = cycles >= 5 && s.servo === 0;
        } else if (card.id === 'rfid') {
          const students = Math.max(0, (s.counts?.students || 0) - test.students);
          const parents = Math.max(0, (s.counts?.parents || 0) - test.parents);
          const teachers = Math.max(0, (s.counts?.teachers || 0) - test.teachers);
          const reader = s.rfid_link_ready === false ? ' · RC522 байланысы тұрақсыз' : '';
          showSensorResult(card, `Оқушы ${Math.min(5, students)}/5 · Ата-ана ${Math.min(5, parents)}/5 · Мұғалім ${Math.min(1, teachers)}/1${reader}`, 'pending');
          const role = s.last_event?.type === 'rfid_scan' && s.last_event?.granted && s.last_event?.role_code;
          if (role && ((role === 'student' && students === 1) || (role === 'teacher' && teachers === 1)
            || (role === 'parent' && parents === 1))) triggerPresentationJoke(test, 'rfid_welcome_' + role, '');
          if (students >= 5) triggerPresentationJoke(test, 'rfid_student', 'Оқушы картасы бес рет оқылды.');
          if (parents >= 5) triggerPresentationJoke(test, 'rfid_parent', 'Ата-ана картасы бес рет оқылды.');
          passed = students >= 5 && parents >= 5 && teachers >= 1;
        } else if (card.id === 'sound') {
          const noises = Math.max(0, (s.noise_seq || 0) - test.noises);
          test.sawRed ||= Boolean(s.red_led && noises);
          showSensorResult(card, `Шу ${Math.min(5, noises)}/5 · қызыл диод ${s.red_led ? 'жанып тұр' : 'сөнді'}`, 'pending');
          passed = noises >= 5 && test.sawRed;
        } else if (card.id === 'light') {
          test.brightSeen ||= !s.white_led && s.light <= 470;
          passed = test.brightSeen && s.white_led && s.light > 500;
        } else if (card.id === 'soil') {
          passed = s.moisture > 70 && !s.relay;
        } else if (card.id === 'camera') {
          const queue = data?.cafeteria_queue;
          if (queue?.generation === ownedCafeteriaGeneration && queue?.fresh) {
            showSensorResult(card, queue.school_notice || 'Асханада кезек жоқ.', 'pending');
            passed = queue.crowd_ready;
          }
        } else if (sample != null && test.base != null) {
          passed = sample > test.base;
        }
        if (passed && !card.cameraMode && card.id !== 'rfid' && card.id !== 'camera') {
          triggerPresentationJoke(test, card.id, card.value(s, data));
          if (card.id === 'qr') SM()?.drawRobotScreen?.('ok', 'САБАҚТА ✓');
        }
        if ((!card.cameraMode && passed) || message || Date.now() >= test.expires) {
          const outcomes = [...test.outcomes.values()].join(' · ');
          message ||= passed ? (outcomes || `Жауап бар. ${card.value(s, data)}.`)
            : `${outcomes ? outcomes + ' · ' : ''}Нәтиже толық расталмады. Қайта тексеруге болады.`;
          showSensorResult(card, message, passed ? 'ok' : 'warn');
          currentCheck = null;
          if (card.cameraMode || card.id === 'distance') presentationCameraMode = 'paused';
          if (card.id === 'camera' && !passed) stopAiCamera();
          checkPassed = passed;
          checkNeedsRetry = !passed;
          void speakCheck(passed ? 'passed' : 'retry');
        }
      }
      const button = $(`[data-sensor-check="${card.id}"]`);
      if (button) {
        button.disabled = !ready || runPending || voiceActionPending || ledTestPending || Boolean(isCurrent && currentCheck);
        button.textContent = isCurrent && currentCheck ? 'Тексеріліп жатыр' : isCurrent && (checkNeedsRetry || checkPassed) ? 'Қайта тексеру' : 'Тексеру';
      }
      const panel = $(`[data-sensor-card="${card.id}"]`);
      if (panel) panel.dataset.current = String(isCurrent);
    }
    const next = sensorCards[sensorIndex];
    const following = sensorCards[sensorIndex + 1];
    setText('v-sensor-step', !next ? 'Қорғау сынақтары аяқталды'
      : checkPassed ? `${next.title} тексерілді · Келесі сынақты таңдаңыз`
      : `${sensorIndex + 1} / ${sensorCards.length} · ${next.title}`);
    if (nextSensorBtn) {
      nextSensorBtn.hidden = !next || !presentationActive;
      nextSensorBtn.disabled = runPending;
      const postCamera = $('#v-post-camera-mode');
      if (postCamera) postCamera.disabled = Boolean(currentCheck);
      nextSensorBtn.textContent = !next ? 'Қайта бастау'
        : following ? 'Келесі' : 'Аяқтау';
    }
    $$('#vg-prev-btn, #vg-next-btn, [data-gstep]').forEach(button => {
      button.disabled = runPending;
    });
    if (!runButton || runPending) return;
    const active = presentationActive || s.work_enabled === true || !!camStream;
    runButton.textContent = active ? 'Жұмысты тоқтату' : 'Жұмысты бастау';
    runButton.dataset.running = String(active);
    const school = s.connected ? `Мектеп ${s.port}` : 'Мектепті күтіп тұр';
    const garageLabel = garage?.connected ? `Гараж ${garage.port}` : 'Гаражды күтіп тұр';
    const camera = camStream ? 'Камера қосулы' : 'Камера күту күйінде';
    const status = data ? `${school} · ${garageLabel} · ${camera}` : 'Python серверімен байланыс жоқ.';
    if ($('#v-run-status')?.textContent !== status) setText('v-run-status', status);
  }

  async function setSchoolWork(enabled) {
    const { data } = await apiJson('/api/school/command', 'POST', {
      command: enabled ? 'WORK_START' : 'WORK_STOP', allow_virtual: false,
    });
    if (!data.ok) throw new Error(data.error || 'Мектеп тақшасы жауап бермеді.');
  }

  runButton?.addEventListener('click', async () => {
    if (runPending || voiceActionPending) return;
    const stopping = presentationActive || lastLiveSnapshot?.school?.work_enabled === true || !!camStream;
    runPending = true;
    runButton.disabled = true;
    try {
      cancelAyuMic();
      await window.SchoolMindCommandMic?.stop();
      await releaseVoiceBoard();
      if (stopping) {
        await stopPresentation();
        resetSensorSequence();
        return;
      }
      selectVerifyDockTab('sensors');
      setText('v-run-status', 'Тақшалар тексеріліп жатыр…');
      const { data: before } = await apiJson('/api/live/state');
      if (!before.dual?.both_connected) await apiJson('/api/hardware/auto-connect', 'POST');
      const { data: state } = await apiJson('/api/live/state');
      stopAudio();
      presentationCameraMode = 'paused';
      if (state.school?.connected) await setDemoBoardMode('idle');
      presentationActive = true;
      renderAyuMic();
      resetSensorSequence();
      await loadPresentationLines();
      goToGuideStep(0);
      speakCheck('next_face');
    } catch (err) {
      notify(err.message || 'Іске қосу қатесі.', true);
    } finally {
      await pollLiveState();
      runPending = false;
      renderAyuMic();
      runButton.disabled = false;
      renderSensorChecks(backendOnline ? lastLiveSnapshot : null);
    }
  });

  $('#v-cam-start')?.addEventListener('click', startAiCamera);
  $('#v-cam-mode')?.addEventListener('change', event => {
    if (camStream && event.target.value === 'cafeteria') void startAiCamera();
  });
  $('#v-cam-stop')?.addEventListener('click', stopAiCamera);
  $('#v-pip-stop-btn')?.addEventListener('click', stopAiCamera);
  $('#v-dual-cam-quick')?.addEventListener('click', () => {
    if (camStream) stopAiCamera();
    else startAiCamera();
  });

  $('#v-cam-enroll-face')?.addEventListener('click', async () => {
    if (!currentUser || currentUser.role !== 'admin') {
      openAuthModal();
      return notify('Face ID тіркеу үшін алдымен Бас Админ (admin) ретінде кіріңіз', true);
    }
    if (!camStream || !camVideo || camVideo.readyState < 2) {
      return notify('Алдымен «▶ Камераны қосу» батырмасын басыңыз', true);
    }
    const defName = currentUser.full_name.split('(')[0].trim().split(' ')[0] || 'Нұрдәулет';
    const nameKk = prompt('Тіркелетін адамның есімін енгізіңіз:', defName);
    if (!nameKk) return;
    const snap = document.createElement('canvas');
    snap.width = camVideo.videoWidth || 640;
    snap.height = camVideo.videoHeight || 480;
    snap.getContext('2d').drawImage(camVideo, 0, 0);
    const { data } = await apiJson('/api/admin/faces/enroll', 'POST', {
      name_kk: nameKk,
      role_kk: 'Админ / Оқушы',
      gender: 'm',
      image_base64: snap.toDataURL('image/jpeg', 0.9),
    });
    if (data.ok) notify(data.message);
    else notify(data.error || 'Бет табылмады', true);
  });

  /* ---------------- Real-Time Polling & Full 3D Campus Sync ---------------- */
  function setText(id, val) {
    const el = document.getElementById(id);
    if (el && el.textContent !== String(val)) el.textContent = String(val);
  }

  function renderSpotsMini(spots) {
    const box = $('#v-garage-spots');
    if (!box || !Array.isArray(spots)) return;
    if (box.children.length !== spots.length) {
      box.innerHTML = '';
      spots.forEach((_, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'vd-spot';
        b.addEventListener('click', async () => {
          await apiJson('/api/garage/spot-toggle', 'POST', { spot_index: idx });
          pollLiveState();
        });
        box.appendChild(b);
      });
    }
    spots.forEach((sp, idx) => {
      const el = box.children[idx];
      el.dataset.busy = sp.occupied ? 'true' : 'false';
      el.dataset.guided = sp.guided ? 'true' : 'false';
      el.textContent = `${sp.name}:${sp.guided ? '→' : (sp.occupied ? '×' : '✓')}`;
    });
  }

  function updateAuthHeader(user) {
    currentUser = user || null;
    const roleNames = { admin: 'Админ', teacher: 'Мұғалім', parent: 'Ата-ана', student: 'Оқушы' };
    const roleIcons = { admin: '👑', teacher: '👨‍🏫', parent: '👨‍👩‍👧', student: '🎒' };
    const btn = $('#top-auth-btn');
    if (btn) {
      if (currentUser) {
        btn.dataset.role = currentUser.role;
        const icon = roleIcons[currentUser.role] || '👤';
        const rName = roleNames[currentUser.role] || 'Қолданушы';
        btn.textContent = `${icon} ${currentUser.full_name.split(' ')[0]} (${rName})`;
      } else {
        btn.dataset.role = '';
        btn.textContent = '🔐 Кіру / Демо';
      }
    }
    setText('vd-user-summary', currentUser ? `${currentUser.full_name} (@${currentUser.username})` : 'Жүйеге кірмеген');
    setText(
      'sc-active-role-label',
      currentUser
        ? `${roleIcons[currentUser.role] || '👤'} Белсенді: ${currentUser.full_name} (@${currentUser.username})`
        : 'Қонақ · Демо шолу'
    );
    $$('.sc-rpill[data-demo-login]').forEach(p => {
      p.classList.toggle('active', !!currentUser && p.dataset.demoLogin === currentUser.username);
    });
    if (currentUser && currentUser.student_no) {
      const sel1 = $('#sc-student-select');
      const sel2 = $('#sc-mobile-student-sel');
      if (sel1) sel1.value = String(currentUser.student_no);
      if (sel2) sel2.value = String(currentUser.student_no);
    }
  }

  /* ---------------- Smart Classroom (#smart-class): Teacher QR, 10 Students ЭЦҚ & Parent Alerts ---------------- */
  let adminAttendanceSignature = '';
  function renderAdminAttendance(cls) {
    const panel = $('#v-admin-attendance');
    if (!panel) return;
    panel.hidden = currentUser?.role !== 'admin';
    if (panel.hidden) return;
    const rows = (cls.parent_notifications || []).slice(0, 8);
    const signature = rows.map(item => item.id).join(',');
    if (signature === adminAttendanceSignature && $('#v-admin-attendance-list')?.children.length) return;
    adminAttendanceSignature = signature;
    const entries = (rows.length ? rows : [{ message_kk: 'Қатысу ескертулері әлі жоқ.' }]).map(item => {
      const line = document.createElement('li');
      line.textContent = item.message_kk;
      return line;
    });
    $('#v-admin-attendance-list')?.replaceChildren(...entries);
  }

  function renderSmartClassroom(cls) {
    if (!cls || !cls.session) return;
    const sess = cls.session;
    setText('sc-live-subject-tag', sess.subject_kk || 'Информатика');
    const subjSel = $('#sc-subject-select');
    if (subjSel && document.activeElement !== subjSel && [...subjSel.options].some(o => o.value === sess.subject_kk)) {
      subjSel.value = sess.subject_kk;
    }

    const total = cls.total_students || 10;
    const present = cls.present_count || 0;
    setText('sc-present-summary', `${present} / ${total} оқушы`);
    const barEl = $('#sc-present-bar');
    if (barEl) barEl.style.width = `${Math.round((present / Math.max(1, total)) * 100)}%`;

    const sites = lastLiveSnapshot?.classroom_sites;
    const qrLink = mobileAttendanceLink(lastLiveSnapshot, sess) || (sites?.configured ? null
      : `${window.location.origin}/?qr_session=${encodeURIComponent(sess.qr_token)}#smart-class`);
    setText('sc-qr-url-text', qrLink || sites?.error || 'Сабақ QR-ы Sites-қа жіберіліп жатыр…');
    const qrImg = $('#sc-qr-img');
    if (qrImg) qrImg.hidden = !qrLink;
    if (qrLink !== lastQrTokenRendered) {
      lastQrTokenRendered = qrLink;
      if (qrImg && qrLink) qrImg.src = `/api/classroom/qr.svg?url=${encodeURIComponent(qrLink)}&t=${Date.now()}`;
    }

    const students = cls.students || [];
    const sig = JSON.stringify({
      st: students.map(s => [s.student_no, s.present, s.checked_at, s.method]),
      pn: (cls.parent_notifications || []).map(n => n.id),
      uid: currentUser?.username || '',
    });
    if (sig === lastClassroomSignature) return;
    lastClassroomSignature = sig;

    // Populate student selectors if needed
    ['#sc-student-select', '#sc-mobile-student-sel'].forEach(selId => {
      const sel = $(selId);
      if (!sel) return;
      const prevVal = sel.value;
      if (sel.options.length !== students.length) {
        sel.innerHTML = students
          .map(s => `<option value="${s.student_no}">#${s.student_no} · ${s.full_name} (@${s.username} · ${s.cert_serial})</option>`)
          .join('');
      }
      if (currentUser?.student_no) sel.value = String(currentUser.student_no);
      else if (prevVal) sel.value = prevVal;
    });

    // Render 10-student matrix
    const grid = $('#sc-students-grid');
    if (grid) {
      grid.innerHTML = students
        .map(s => {
          const initials = s.full_name.split(' ').map(w => w[0]).join('').slice(0, 2);
          return `
            <div class="sc-st-card" data-present="${s.present ? 'true' : 'false'}">
              <div class="sc-st-top">
                <div style="display:flex;align-items:center;gap:9px;min-width:0">
                  <div class="sc-st-avatar">${initials}</div>
                  <div style="min-width:0">
                    <div class="sc-st-name">${s.student_no}. ${s.full_name}</div>
                    <div class="sc-st-sub">@${s.username} · ${s.seat_label} · Ата-ана: ${s.parent_name}</div>
                  </div>
                </div>
                <span class="sc-st-badge">${s.present ? `✅ БАР · ${s.checked_at}` : '⏳ Күтуде'}</span>
              </div>
              <div style="font-size:11px;color:${s.present ? '#a7f3d0' : '#94a3b8'};display:flex;justify-content:space-between;gap:6px">
                <span>${s.present ? s.method : `ЭЦҚ: ${s.cert_serial}`}</span>
                ${s.signature_hash ? `<code style="font-size:10px;opacity:.85">#${s.signature_hash.slice(0, 8)}</code>` : ''}
              </div>
              <div class="sc-st-actions">
                <button type="button" class="sc-mini-btn" data-st-login="${s.username}" title="Осы оқушы аккаунтына кіру">👤 Кіру</button>
                <button type="button" class="sc-mini-btn" data-st-qr="${s.student_no}" title="Телефон QR арқылы белгілеу">📱 QR басу</button>
                <a class="sc-mini-btn" href="/api/classroom/student/${s.student_no}/ecp" download title="Жеке .ecp ЭЦҚ кілтін жүктеу">⬇️ .ecp</a>
              </div>
            </div>
          `;
        })
        .join('');

      $$('[data-st-login]', grid).forEach(b => {
        b.addEventListener('click', () => performDemoLogin(b.dataset.stLogin));
      });
      $$('[data-st-qr]', grid).forEach(b => {
        b.addEventListener('click', () => submitStudentQrCheckin(Number(b.dataset.stQr)));
      });
    }

    // Render Parent Notification Feed
    const pFeed = $('#sc-parent-feed');
    const notifs = cls.parent_notifications || [];
    if (pFeed) {
      if (!notifs.length) {
        pFeed.innerHTML = '<div style="font-size:12.5px;color:#94a3b8">Оқушы QR-кодты сканерлеген немесе ЭЦҚ кілтін енгізген сәтте ата-анаға осы жерде хабарлама түсіп, AYU дауыстап баяндайды.</div>';
      } else {
        pFeed.innerHTML = notifs
          .map(
            n => `
              <div class="sc-pnotif">
                <small><span>👨‍👩‍👧 ${n.parent_name} · ${n.subject_kk}</span><span>${n.created_at}</span></small>
                <div>${n.message_kk}</div>
                <button type="button" class="ayu-replay-btn" data-speak-notif="${encodeURIComponent(n.message_kk)}" style="margin-top:6px">🔊 Озвучканы тыңдау</button>
              </div>
            `
          )
          .join('');
        $$('[data-speak-notif]', pFeed).forEach(b => {
          b.addEventListener('click', () => speakViaGemini(decodeURIComponent(b.dataset.speakNotif)));
        });
      }
    }
  }

  async function pollLiveState() {
    try {
      const res = await fetch('/api/live/state', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      backendOnline = true;
      lastLiveSnapshot = data;
      showCafeteriaQueue(data.cafeteria_queue);
      showRfidReader(data.school || {});
      showTimedRule(data.timed_rule, data.school);
      renderSensorChecks(data);

      const s = data.school || {};
      const g = data.garage || {};
      const ai = data.ai || {};
      const dual = data.dual || {};

      // Cockpit Status Pills (with USB vs Type-C cable labels!)
      const pSrv = $('#vcp-server');
      if (pSrv) { pSrv.dataset.state = 'online'; pSrv.querySelector('span').textContent = 'Python ONLINE'; }
      const pU1 = $('#vcp-uno1');
      if (pU1) {
        pU1.dataset.state = s.connected ? 'online' : (s.mode === 'virtual' ? 'virtual' : '');
        const c1 = dual.uno1_cable ? ` · ${dual.uno1_cable.split(' ')[0]}` : '';
        pU1.querySelector('span').textContent = s.connected ? `Uno #1: ${s.port}${c1}` : 'Uno #1: 3D Тест';
      }
      const pU2 = $('#vcp-uno2');
      if (pU2) {
        pU2.dataset.state = g.connected ? 'online' : (g.mode === 'virtual' ? 'virtual' : '');
        const c2 = dual.uno2_cable ? ` · ${dual.uno2_cable.split(' ')[0]}` : '';
        pU2.querySelector('span').textContent = g.connected ? `Uno #2: ${g.port}${c2}` : 'Uno #2: 3D Тест';
      }

      const dualSumEl = $('#v-dual-summary-text');
      if (dualSumEl) {
        if (dual.probing) {
          dualSumEl.textContent = '⏳ USB + Type-C порттары тексерілуде...';
        } else if (dual.both_connected) {
          dualSumEl.textContent = `✅ Екеуі де қосулы: ${dual.uno1_port} + ${dual.uno2_port}`;
        } else if (s.connected || g.connected) {
          dualSumEl.textContent = `1/2 қосулы (${s.connected ? s.port : g.port}) · 2-ші кабельді күтуде`;
        } else {
          dualSumEl.textContent = 'USB + Type-C кабельдерін жалғасаңыз өзі таниды';
        }
      }
      const hpBtn = $('#v-dual-hotplug-btn');
      if (hpBtn && typeof dual.hotplug_enabled === 'boolean') {
        hpBtn.dataset.on = dual.hotplug_enabled ? 'true' : 'false';
        hpBtn.textContent = dual.hotplug_enabled ? '🔌 Авто-тану: ON' : '🔌 Авто-тану: OFF';
      }
      window.SchoolMindGeminiReady = !!ai.configured;
      geminiVoiceAvailable = !!ai.configured && ai.tts_enabled === true;
      const pAi = $('#vcp-ai');
      if (pAi) {
        pAi.dataset.state = ai.configured ? 'online' : 'warn';
        pAi.querySelector('span').textContent = ai.configured ? `AYU · ${ai.voice} (3.8 TTS)` : 'API Кілт жоқ';
      }
      if (topKeyBtn) {
        topKeyBtn.dataset.ready = ai.configured ? 'true' : 'false';
        topKeyBtn.textContent = ai.configured ? '>_ API ✓' : '>_ API Кілт';
      }

      if (btnSchoolConnect) {
        btnSchoolConnect.textContent = s.connected ? 'Ажырату' : 'Қосу';
        btnSchoolConnect.className = s.connected ? 'vd-btn danger' : 'vd-btn emerald';
      }
      if (btnSchoolWork) {
        btnSchoolWork.disabled = schoolWorkPending || !s.connected || typeof s.work_enabled !== 'boolean';
        btnSchoolWork.textContent = s.work_enabled ? 'Жұмысты тоқтату' : 'Жұмысты бастау';
        btnSchoolWork.className = s.work_enabled ? 'vd-btn danger' : 'vd-btn emerald';
      }
      if (btnGarageConnect) {
        btnGarageConnect.textContent = g.connected ? 'Ажырату' : 'Қосу';
        btnGarageConnect.className = g.connected ? 'vd-btn danger' : 'vd-btn emerald';
      }

      // Dock Uno #1 Telemetry
      setText('vs-dist', s.distance !== null && s.distance !== undefined ? `${s.distance} см` : '— см');
      $('#vzs-dist')?.setAttribute('data-level', s.parking_near ? 'warn' : 'ok');
      setText('vs-light', s.light !== null && s.light !== undefined ? `${s.light}` : '—');
      $('#vzs-light')?.setAttribute('data-level', s.white_led ? 'warn' : 'ok');
      setText('vs-soil', s.moisture !== null && s.moisture !== undefined ? `${s.moisture}%` : '—%');
      $('#vzs-soil')?.setAttribute('data-level', s.relay || (s.moisture !== null && s.moisture < 50) ? 'warn' : 'ok');
      setText('vs-sound', s.sound === null || s.sound === undefined ? '—' : (s.red_led || s.sound === 0 ? 'ДЫБЫС!' : 'ТЫНЫШ'));
      $('#vzs-sound')?.setAttribute('data-level', s.red_led ? 'deny' : 'ok');

      // Cockpit Live Occupancy Counter & Comfort Index
      const counts = s.attendance_counts || s.counts || {};
      setText('vco-students', counts.students ?? 0);
      setText('vco-teachers', counts.teachers ?? 0);
      setText('vco-parents', counts.parents ?? 0);
      setText('vco-total', counts.total ?? 0);
      setText('vc-comfort-badge', s.lockdown_active ? '🛑 БҰҒАТ ҚОСУЛЫ' : `★ Жайлылық: ${s.comfort_index ?? 98}%`);
      const lockBtn = $('#v-btn-lockdown');
      if (lockBtn) {
        lockBtn.querySelector('span').innerHTML = s.lockdown_active
          ? '✅ Бұғатты ашу <small>Қалыпты режимге оралу</small>'
          : '🛑 Өтуге болмайды <small>Қауіпсіздік бұғаты</small>';
      }

      // Cockpit 16x2 LCD & Garage Gate State
      $('#vc-lcd-text')?.classList.toggle('is-standby', s.work_enabled === false);
      setText('vc-lcd-text', s.work_enabled === false ? 'КҮТУ РЕЖИМІ' :
        `${(s.lcd_line1 || 'SMART SCHOOL').slice(0, 16)}\n${(s.lcd_line2 || 'O:0 M:0 A:0').slice(0, 16)}`);
      const gStateEl = $('#vc-gate-state');
      if (gStateEl) {
        gStateEl.dataset.open = g.gate_open ? 'true' : 'false';
        gStateEl.textContent = g.gate_open ? 'АШЫҚ (D3: 0°)' : 'ЖАБЫҚ (D3: 90°)';
      }
      setText('vc-free-spots', `БОС ОРЫН: ${g.free_spots ?? 8}/8`);

      // Dock Uno #2 Telemetry
      setText('vg-gate', g.gate_open ? 'АШЫҚ 0°' : 'ЖАБЫҚ 90°');
      $('#vzs-gate')?.setAttribute('data-level', g.gate_open ? 'ok' : 'warn');
      setText('vg-free', `${g.free_spots ?? 8} / 8`);
      setText('vg-det', g.last_detection || 'Күтуде');
      renderSpotsMini(g.spots);

      if (ai.voice && ai.voice !== currentVoice) {
        currentVoice = ai.voice;
        const vs = $('#ayu-voice-select');
        if (vs) vs.value = currentVoice;
      }

      updateAuthHeader(data.auth?.user);
      if (data.classroom) {
        renderSmartClassroom(data.classroom);
        renderAdminAttendance(data.classroom);
      }

      // Stream latest serial lines from BOTH Uno #1 (Type-C/USB) AND Uno #2 (USB/Type-C) simultaneously into PYTHON КОНСОЛЬ (#log)!
      const lastSLog = (s.serial_logs || []).slice(-1)[0];
      if (lastSLog && SM()?.isVerifyMode?.()) {
        const sk = `${lastSLog.ts}|${lastSLog.dir}|${lastSLog.text}`;
        if (sk !== lastLoggedSerialKey) {
          lastLoggedSerialKey = sk;
          SM().pyLog(`[UNO#1 ${lastSLog.dir}] ${lastSLog.text}`, 'dim');
        }
      }
      const lastGLog = (g.serial_logs || g.logs || []).slice(-1)[0];
      if (lastGLog && SM()?.isVerifyMode?.()) {
        const gDir = lastGLog.dir || lastGLog.tag || 'GARAGE';
        const gk = `${lastGLog.ts}|${gDir}|${lastGLog.text || ''}`;
        if (gk !== lastLoggedGarageKey) {
          lastLoggedGarageKey = gk;
          SM().pyLog(`[UNO#2 ${gDir}] ${lastGLog.text || ''}`, 'ok');
        }
      }

      renderVoiceTelemetry(data);
      if (voiceTestMode === 'noise_watch' && s.connected && s.demo_mode === 'sound' && Number.isSafeInteger(s.noise_seq)) {
        const freshNoise = voiceNoiseSeq !== null && s.noise_seq > voiceNoiseSeq;
        voiceNoiseSeq = s.noise_seq;
        if (freshNoise && !ayuMicTurn && !presentationActive && !window.SchoolMindVoicePlaybackActive &&
            Date.now() - voiceNoiseAlertAt >= 6000) {
          voiceNoiseAlertAt = Date.now();
          void speakPresentedLine('control_noise_detected', { caption: 'ayu-voice-chat-status' });
        }
      }

      // Drive the main 3D SchoolMind Campus in real time!
      if (SM() && SM().applyLiveHardwareState) {
        const stage = presentationActive
          ? ((currentCheck || checkPassed) ? sensorCards[sensorIndex]?.id : 'idle')
          : voiceTestMode === 'noise_watch' ? 'sound' : voiceTestMode && voiceTestMode !== 'manual' ? voiceTestMode : null;
        SM().applyLiveHardwareState({ ...data, presentationStage: stage });
      }

      // Trigger full 3D role character walk when a new physical/virtual RFID scan arrives from Uno #1!
      if (typeof s.event_seq === 'number') {
        if (lastSchoolEventSeq === null) {
          lastSchoolEventSeq = s.event_seq;
        } else if (s.event_seq > lastSchoolEventSeq) {
          lastSchoolEventSeq = s.event_seq;
          if (s.last_event?.type === 'rfid_scan' && SM()?.runLiveRfidWalk
              && !rfidWalkActive && (!presentationActive || s.demo_mode === 'rfid')) {
            if (!SM().isVerifyMode()) activateVerifyMode(true);
            rfidWalkActive = true;
            SM().runLiveRfidWalk(
              s.last_event.student,
              s.last_event.uid,
              s.last_event.granted,
              s.last_event.role_code || 'student',
              s.last_event.role_count || 1
            ).finally(() => { rfidWalkActive = false; });
          }
        }
      }

      // Trigger 3D garage animation when live camera AI detects a vehicle/face on Uno #2!
      if (typeof g.event_seq === 'number') {
        if (lastGarageEventSeq === null) {
          lastGarageEventSeq = g.event_seq;
        } else if (g.event_seq > lastGarageEventSeq) {
          lastGarageEventSeq = g.event_seq;
          if (g.last_event?.type === 'garage_activation' && camStream) {
            trigger3DGarageVisual(g.last_event.category, g.last_event.person);
          }
        }
      }

      // Auto-speak newly arrived hardware & parent voice events (`gemini-3.8-flash-tts`) + Siren & Banner!
      const ve = data.voice_event;
      if (ve && typeof ve.seq === 'number') {
        if (lastVoiceEventSeq === null) lastVoiceEventSeq = ve.seq;
        if (ve.seq > lastVoiceEventSeq) {
          lastVoiceEventSeq = ve.seq;
          if (ve.alert_banner) {
            showLiveAlertBanner(ve.alert_banner);
          }
          if (ve.tts_error) {
            notify(`TTS қатесі: ${ve.tts_error}`, true);
          } else if (ve.audio_url || ve.text) {
            playAudioUrl(ve.audio_url, ve.text, { siren: ve.siren_kind, background: true });
          }
        }
      }
    } catch (_) {
      backendOnline = false;
      renderSensorChecks(null);
      const pSrv = $('#vcp-server');
      if (pSrv) { pSrv.dataset.state = 'warn'; pSrv.querySelector('span').textContent = 'py app.py қосыңыз'; }
    }
  }

  refreshComPorts();
  pollLiveState();
  setInterval(pollLiveState, 450);

  /* ---------------- AYU Gemini AI Chat, Voice STT & Video Check ---------------- */
  const chatBox = $('#ayu-chat-messages');
  const chatInput = $('#ayu-chat-input');
  const quickInput = $('#vc-ayu-quick-input');

  function appendChatMsg(role, text, subtitle = '', audioUrl = null) {
    if (!chatBox) return;
    const div = document.createElement('div');
    div.className = `ayu-msg ${role}`;
    if (subtitle) {
      const sm = document.createElement('small');
      sm.textContent = subtitle;
      div.appendChild(sm);
    }
    const body = document.createElement('div');
    body.textContent = text;
    div.appendChild(body);
    if (role === 'bot') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ayu-replay-btn';
      btn.textContent = `🔊 ${currentVoice}`;
      btn.addEventListener('click', () => {
        if (presentationActive || runPending || ayuMicTurn) return;
        if (audioUrl) void playAudioUrl(audioUrl, text, { presentation: true });
        else void speakViaGemini(text, { presentation: true });
      });
      div.appendChild(btn);
    }
    chatBox.appendChild(div);
    chatBox.scrollTop = chatBox.scrollHeight;
  }

  async function askAyuText(rawMsg) {
    if (presentationActive || runPending || ayuMicTurn) return notify('Ағымдағы кезеңді аяқтап барып, Аюға сұрақ қойыңыз.', true);
    const msg = (rawMsg || '').trim();
    if (!msg) return;
    if (!SM()?.isVerifyMode?.()) activateVerifyMode(true);
    selectVerifyDockTab('ayu');
    appendChatMsg('user', msg, 'Сіз');

    if (!backendOnline) {
      return appendChatMsg('bot', 'Gemini AI жұмыс істеуі үшін `py app.py` серверін қосыңыз.', 'Ескерту');
    }
    try {
      const { data } = await apiJson('/api/ai/chat', 'POST', {
        message: msg,
        previous_interaction_id: chatInteractionId,
        speak: autoSpeakEnabled,
        voice: currentVoice,
      });
      if (data.ok) {
        chatInteractionId = data.interaction_id || chatInteractionId;
        appendChatMsg('bot', data.reply, `AYU · ${data.model} · ${currentVoice}`, data.audio_url);
        if (autoSpeakEnabled && data.audio_url && !presentationActive && !runPending && !ayuMicTurn) {
          void playAudioUrl(data.audio_url, data.reply);
        }
      } else {
        appendChatMsg('bot', data.error || 'Қате', 'Ескерту');
      }
    } catch (err) {
      appendChatMsg('bot', `Байланыс қатесі: ${err.message}`, 'Қате');
    }
  }

  $('#ayu-chat-send')?.addEventListener('click', () => {
    const v = chatInput?.value || '';
    if (chatInput) chatInput.value = '';
    askAyuText(v);
  });
  chatInput?.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); $('#ayu-chat-send')?.click(); }
  });

  $('#vc-ayu-quick-send')?.addEventListener('click', () => {
    const v = quickInput?.value || '';
    if (quickInput) quickInput.value = '';
    askAyuText(v);
  });
  quickInput?.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); $('#vc-ayu-quick-send')?.click(); }
  });

  $('#ayu-voice-select')?.addEventListener('change', async e => {
    currentVoice = e.target.value;
    if (backendOnline) await apiJson('/api/ai/voice-select', 'POST', { voice: currentVoice });
    notify(`AYU дауысы: ${currentVoice}`);
  });

  $('#ayu-autospeak-btn')?.addEventListener('click', e => {
    autoSpeakEnabled = !autoSpeakEnabled;
    e.currentTarget.textContent = autoSpeakEnabled ? '🔊 Озвучка' : '🔇 Дыбыссыз';
    if (!autoSpeakEnabled) stopAudio();
  });

  function renderAyuMic(message) {
    const blocked = presentationActive || runPending;
    const start = $('#ayu-voice-chat-start');
    const cancel = $('#ayu-voice-chat-cancel');
    if (!start || !cancel) return;
    start.disabled = blocked || (!!ayuMicTurn && ayuMicTurn.phase !== 'recording');
    start.textContent = ayuMicTurn?.phase === 'recording' ? 'Жіберу' : 'Бастау';
    cancel.hidden = !ayuMicTurn;
    if (blocked) setText('ayu-voice-chat-status', 'Дауыспен басқаруға өту үшін датчиктер таныстырылымын тоқтатыңыз.');
    else if (message) setText('ayu-voice-chat-status', message);
    else if (!ayuMicTurn) setText('ayu-voice-chat-status', 'Ноутбук микрофоны арқылы бір пәрмен айтыңыз.');
  }

  function releaseAyuMicrophone(turn) {
    clearInterval(turn.listenTimer);
    clearTimeout(turn.recordingTimer);
    turn.stream?.getTracks().forEach(track => track.stop());
    turn.context?.close().catch(() => {});
    turn.context = null;
  }

  function cancelAyuMic() {
    const turn = ayuMicTurn;
    if (!turn) return;
    ayuMicTurn = null;
    turn.abort.abort();
    if (turn.recorder?.state === 'recording') turn.recorder.stop();
    releaseAyuMicrophone(turn);
    stopAudio();
    renderAyuMic('Жазба тоқтатылды.');
  }

  function finishAyuRecording(turn) {
    if (ayuMicTurn !== turn || turn.recorder?.state !== 'recording') return;
    turn.phase = 'processing';
    clearInterval(turn.listenTimer);
    clearTimeout(turn.recordingTimer);
    renderAyuMic('Аю дауысыңызды түсініп жатыр…');
    turn.recorder.stop();
  }

  async function replyToAyuRecording(turn) {
    releaseAyuMicrophone(turn);
    if (ayuMicTurn !== turn) return;
    try {
      const mime = turn.recorder.mimeType || turn.chunks[0]?.type || 'audio/webm';
      const blob = new Blob(turn.chunks, { type: mime });
      if (blob.size < 400) throw new Error('Сөз естілмеді. Қайта айтып көріңіз.');
      const fd = new FormData();
      const extension = mime.includes('mp4') ? 'mp4' : mime.includes('ogg') ? 'ogg' : 'webm';
      fd.append('audio', blob, 'voice.' + extension);
      if (chatInteractionId) fd.append('previous_interaction_id', chatInteractionId);
      fd.append('voice', currentVoice);
      fd.append('speak', $('#t-sound')?.getAttribute('aria-pressed') === 'false' ? '0' : '1');
      const reply = await fetch('/api/ai/voice-chat', {
        method: 'POST', body: fd,
        signal: AbortSignal.any([turn.abort.signal, AbortSignal.timeout(25000)]),
      });
      const answer = await reply.json();
      turn.abort.signal.throwIfAborted();
      if (!answer.ok) throw new Error(answer.error || 'Аю жауап бере алмады.');
      chatInteractionId = answer.interaction_id || chatInteractionId;
      appendChatMsg('user', answer.transcript, 'Сіздің сөзіңіз');
      if (answer.command) {
        const actionSignal = AbortSignal.any([turn.abort.signal, AbortSignal.timeout(5000)]);
        const result = await voiceAction(answer.command, actionSignal);
        actionSignal.throwIfAborted();
        appendChatMsg('bot', result, 'AYU · Құрылғы жауабы');
        renderAyuMic(result);
        await speakPresentedLine('control_' + answer.command, { caption: 'ayu-voice-chat-status', requestSignal: turn.abort.signal });
      } else {
        appendChatMsg('bot', answer.reply, 'AYU · ' + currentVoice, answer.audio_url);
        renderAyuMic('Аю жауап берді.');
        if (answer.audio_url) await playAudioUrl(answer.audio_url, answer.reply, { presentation: true });
        else if (answer.tts_warning) turn.finalStatus = answer.tts_warning;
      }
    } catch (error) {
      if (turn.abort.signal.aborted) return;
      const note = error.name === 'TimeoutError' ? 'Жауап кешікті. Қайта айтып көріңіз.' : error.message;
      appendChatMsg('bot', note, 'Ескерту');
      turn.finalStatus = note;
    } finally {
      if (ayuMicTurn === turn) {
        ayuMicTurn = null;
        renderAyuMic(turn.finalStatus || 'Келесі сұрақ немесе пәрмен үшін «Бастау» батырмасын басыңыз.');
      }
    }
  }

  async function startAyuMic() {
    if (presentationActive || runPending || ayuMicTurn || voiceActionPending) return;
    if (!backendOnline || !navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      renderAyuMic('Микрофон немесе SchoolMind сервері қолжетімсіз.');
      return;
    }
    const turn = { phase:'opening', abort:new AbortController(), chunks:[], context:null };
    ayuMicTurn = turn;
    renderAyuMic('Ноутбук микрофоны ашылып жатыр…');
    try {
      await window.SchoolMindCommandMic?.stop();
      turn.abort.signal.throwIfAborted();
      stopAudio();
      const media = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount:1, echoCancellation:true, noiseSuppression:true, autoGainControl:true },
      });
      turn.stream = media;
      if (ayuMicTurn !== turn) return releaseAyuMicrophone(turn);
      const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus']
        .find(type => MediaRecorder.isTypeSupported(type));
      turn.recorder = new MediaRecorder(media, mime ? { mimeType:mime } : undefined);
      turn.recorder.ondataavailable = event => { if (event.data.size) turn.chunks.push(event.data); };
      turn.recorder.onstop = () => void replyToAyuRecording(turn);
      turn.recorder.onerror = () => {
        if (ayuMicTurn === turn) {
          cancelAyuMic();
          renderAyuMic('Микрофон жазбасы үзілді. Қайта бастаңыз.');
        }
      };
      turn.recorder.start();
      turn.phase = 'recording';
      renderAyuMic('Сөйлей беріңіз. Кідіргенде жауап автоматты түрде келеді.');
      turn.recordingTimer = setTimeout(() => finishAyuRecording(turn), 23000);
      try {
        turn.context = new AudioContext();
        const meter = turn.context.createAnalyser();
        turn.context.createMediaStreamSource(media).connect(meter);
        await turn.context.resume();
        if (ayuMicTurn !== turn || turn.phase !== 'recording') return;
        const samples = new Float32Array(meter.fftSize);
        let noise = .004;
        let voicedFrames = 0;
        let lastVoice = 0;
        turn.listenTimer = setInterval(() => {
          meter.getFloatTimeDomainData(samples);
          let energy = 0;
          for (const sample of samples) energy += sample * sample;
          const rms = Math.sqrt(energy / samples.length);
          const now = performance.now();
          if (rms > Math.max(.010, Math.min(.038, noise * 2.7))) {
            voicedFrames++;
            lastVoice = now;
          } else if (voicedFrames >= 3 && now - lastVoice >= 1000) {
            finishAyuRecording(turn);
          } else if (!voicedFrames) {
            noise = noise * .94 + rms * .06;
          }
        }, 60);
      } catch (_) {
        if (ayuMicTurn === turn && turn.phase === 'recording') {
          renderAyuMic('Сөйлеп болғанда «Жіберу» батырмасын басыңыз.');
        }
      }
    } catch (error) {
      if (ayuMicTurn !== turn) return;
      cancelAyuMic();
      renderAyuMic(error.name === 'NotAllowedError' ? 'Браузерде микрофонға рұқсат беріңіз.' : 'Микрофон ашылмады.');
    }
  }
  $('#ayu-voice-chat-start')?.addEventListener('click', () => {
    if (ayuMicTurn?.phase === 'recording') finishAyuRecording(ayuMicTurn);
    else void startAyuMic();
  });
  $('#ayu-voice-chat-cancel')?.addEventListener('click', cancelAyuMic);

  function openVoiceControl() {
    if (!SM()?.isVerifyMode?.()) activateVerifyMode(true);
    setDockCollapsed(false);
    const panel = $('#verify-dock-panel');
    panel?.classList.remove('is-folded');
    const fold = panel?.querySelector('[data-fold-panel]');
    if (fold) fold.textContent = '▾';
    selectVerifyDockTab('ayu');
    $('#vdpane-voice-control')?.scrollIntoView({ block: 'nearest' });
    $('#ayu-control-once')?.focus({ preventScroll: true });
  }

  $$('.ayu-mic-trigger, a[href="#voice-control"]').forEach(button => button.addEventListener('click', event => {
    event.preventDefault();
    history.replaceState(null, '', '#voice-control');
    openVoiceControl();
  }));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAyuMic();
  });
  window.addEventListener('pagehide', cancelAyuMic);

  // Video / Audio Sound Quality Check
  const videoFileInput = $('#ayu-video-file');
  $('#ayu-video-btn')?.addEventListener('click', () => videoFileInput?.click());
  videoFileInput?.addEventListener('change', async () => {
    if (presentationActive || runPending || ayuMicTurn) {
      videoFileInput.value = '';
      return notify('Алдымен ағымдағы кезеңді аяқтаңыз.', true);
    }
    const file = videoFileInput.files?.[0];
    if (!file) return;
    videoFileInput.value = '';
    selectVerifyDockTab('ayu');
    appendChatMsg('user', `🎬 Видео дауысын тексеру: ${file.name}`, 'Видео тексерісі');
    const fd = new FormData();
    fd.append('media', file);
    fd.append('voice', currentVoice);
    fd.append('speak', autoSpeakEnabled ? '1' : '0');
    const r = await fetch('/api/ai/video-check', { method: 'POST', body: fd });
    const d = await r.json();
    if (d.ok) {
      appendChatMsg('bot', d.report, `Видео сараптамасы · ${d.model}`, d.audio_url);
      if (autoSpeakEnabled && d.audio_url && !presentationActive && !runPending && !ayuMicTurn) {
        void playAudioUrl(d.audio_url, d.report);
      }
    } else {
      appendChatMsg('bot', d.error || 'Қате', 'Ескерту');
    }
  });

  $('#top-ayu-btn')?.addEventListener('click', () => {
    history.replaceState(null, '', '#verify');
    activateVerifyMode(true);
    selectVerifyDockTab('ayu');
    setTimeout(() => chatInput?.focus(), 250);
  });

  /* ---------------- Smart Classroom Interactive Actions (QR, Mobile Scanner & .ecp Digital Signature) ---------------- */
  async function submitStudentQrCheckin(studentNo, explicitToken = '') {
    const sno = studentNo || Number($('#sc-student-select')?.value || 1);
    const qr_token = explicitToken || lastLiveSnapshot?.classroom?.session?.qr_token || '';
    const { data } = await apiJson('/api/classroom/checkin/qr', 'POST', { student_no: sno, qr_token });
    if (data.ok) {
      notify(`✅ ${data.message}`);
      if (data.classroom) renderSmartClassroom(data.classroom);
      pollLiveState();
    } else {
      notify(data.error || 'QR қатесі', true);
    }
  }

  // Detect Smartphone QR URL parameter (?qr_session=SM10A-...)
  const urlParams = new URLSearchParams(window.location.search);
  const incomingQrSession = urlParams.get('qr_session');
  if (incomingQrSession) {
    const mobCard = $('#sc-mobile-qr-card');
    if (mobCard) mobCard.hidden = false;
    setTimeout(() => $('#smart-class')?.scrollIntoView({ behavior: 'smooth' }), 350);
  }

  $('#sc-mobile-confirm-btn')?.addEventListener('click', () => {
    const sno = Number($('#sc-mobile-student-sel')?.value || 1);
    submitStudentQrCheckin(sno, incomingQrSession || '');
  });

  $('#sc-btn-scan-qr')?.addEventListener('click', () => {
    const sno = Number($('#sc-student-select')?.value || 1);
    submitStudentQrCheckin(sno);
  });

  $('#sc-refresh-qr-btn')?.addEventListener('click', async () => {
    const subject_kk = $('#sc-subject-select')?.value || 'Информатика';
    const { data } = await apiJson('/api/classroom/session', 'POST', { subject_kk });
    if (!data.ok) return notify(data.error || 'Сабақ ашылмады.', true);
    if (data.ok) {
      renderSmartClassroom(data);
      notify(`🔄 Мұғалімнің жаңа QR-коды шығарылды: ${subject_kk}`);
    }
  });

  $('#sc-subject-select')?.addEventListener('change', async e => {
    const subject_kk = e.target.value;
    const { data } = await apiJson('/api/classroom/session', 'POST', { subject_kk });
    if (!data.ok) return notify(data.error || 'Сабақ ашылмады.', true);
    if (data.ok) {
      renderSmartClassroom(data);
      notify(`Пән ауыстырылды: ${subject_kk}`);
    }
  });

  $('#sc-reset-class-btn')?.addEventListener('click', async () => {
    const { data } = await apiJson('/api/classroom/reset', 'POST');
    if (data.ok) {
      renderSmartClassroom(data);
      notify('10 оқушының қатысу тізімі тазартылды');
    }
  });

  $('#sc-copy-qr-link')?.addEventListener('click', async () => {
    const txt = $('#sc-qr-url-text')?.textContent || '';
    if (!txt) return;
    try {
      await navigator.clipboard.writeText(txt);
      notify('🔗 Телефонға арналған QR сілтеме көшірілді!');
    } catch (_) {
      notify(txt);
    }
  });

  // Optional Real Smartphone Rear-Camera QR Reader via HTML5 BarcodeDetector
  $('#sc-btn-phone-cam')?.addEventListener('click', async () => {
    const wrap = $('#sc-cam-qr-wrap');
    const vid = $('#sc-cam-qr-video');
    if (!wrap || !vid) return;
    if (phoneQrStream) {
      clearInterval(phoneQrTimer);
      phoneQrStream.getTracks().forEach(t => t.stop());
      phoneQrStream = null;
      wrap.hidden = true;
      return;
    }
    try {
      phoneQrStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      vid.srcObject = phoneQrStream;
      await vid.play();
      wrap.hidden = false;
      notify('📷 Камераны Мұғалім панеліндегі QR-кодқа бағыттаңыз...');
      if ('BarcodeDetector' in window) {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        phoneQrTimer = setInterval(async () => {
          if (!phoneQrStream || vid.readyState < 2) return;
          try {
            const codes = await detector.detect(vid);
            if (codes.length > 0 && codes[0].rawValue) {
              const raw = codes[0].rawValue;
              let tok = '';
              try { tok = new URL(raw).searchParams.get('qr_session') || ''; } catch (_) {}
              clearInterval(phoneQrTimer);
              phoneQrStream.getTracks().forEach(t => t.stop());
              phoneQrStream = null;
              wrap.hidden = true;
              const sno = Number($('#sc-student-select')?.value || 1);
              submitStudentQrCheckin(sno, tok);
            }
          } catch (_) {}
        }, 500);
      }
    } catch (err) {
      notify(`Камера рұқсаты берілмеді: ${err.message}`, true);
    }
  });

  // Download & Verify Student's Personal Cryptographic `.ecp` Digital Signature File
  $('#sc-download-ecp-btn')?.addEventListener('click', () => {
    const sno = Number($('#sc-student-select')?.value || 1);
    window.location.href = `/api/classroom/student/${sno}/ecp`;
    notify(`⬇️ Оқушы #${sno} жеке ЭЦҚ (.ecp) кілт файлы жүктелді!`);
  });

  $('#sc-submit-ecp-file')?.addEventListener('click', async () => {
    const fileInput = $('#sc-ecp-file-input');
    const file = fileInput?.files?.[0];
    const pin = ($('#sc-ecp-pin-input')?.value || '1234').trim();
    const sno = Number($('#sc-student-select')?.value || 1);
    if (!file) {
      return notify('Алдымен «⬇️ .ecp Кілт жүктеу» басып, сол .ecp файлын таңдаңыз (немесе ⚡ ЭЦҚ басыңыз)', true);
    }
    const fd = new FormData();
    fd.append('ecp_file', file);
    fd.append('pin', pin);
    fd.append('student_no', String(sno));
    const r = await fetch('/api/classroom/checkin/ecp', { method: 'POST', body: fd });
    const data = await r.json();
    if (data.ok) {
      fileInput.value = '';
      notify(`🔐 ${data.message}`);
      if (data.classroom) renderSmartClassroom(data.classroom);
      pollLiveState();
    } else {
      notify(data.error || 'ЭЦҚ қатесі', true);
    }
  });

  $('#sc-quick-ecp-btn')?.addEventListener('click', async () => {
    const sno = Number($('#sc-student-select')?.value || 1);
    const pin = ($('#sc-ecp-pin-input')?.value || '1234').trim();
    const { data } = await apiJson('/api/classroom/checkin/ecp', 'POST', {
      student_no: sno,
      pin,
      quick_self: true,
    });
    if (data.ok) {
      notify(`🔐 ${data.message}`);
      if (data.classroom) renderSmartClassroom(data.classroom);
      pollLiveState();
    } else {
      notify(data.error || 'ЭЦҚ қатесі', true);
    }
  });

  /* ---------------- Authentication, 3-Tab Role Demo Showcase & Master Admin Modal ---------------- */
  const authModal = $('#v-auth-modal');
  const adminModal = $('#v-admin-modal');

  function selectAuthModalTab(tabKey) {
    const isDemo = tabKey === 'demo';
    const isLogin = tabKey === 'login';
    const isReg = tabKey === 'register';
    const demoPane = $('#v-demo-showcase-pane');
    if (demoPane) demoPane.hidden = !isDemo;
    if ($('#v-login-form')) $('#v-login-form').hidden = !isLogin;
    if ($('#v-register-form')) $('#v-register-form').hidden = !isReg;
    $('#v-tab-demo')?.classList.toggle('active', isDemo);
    $('#v-tab-login')?.classList.toggle('active', isLogin);
    $('#v-tab-register')?.classList.toggle('active', isReg);
  }

  function openAuthModal(defaultTab = 'demo') {
    if (authModal) {
      authModal.hidden = false;
      selectAuthModalTab(defaultTab);
    }
  }
  function closeAuthModal() { if (authModal) authModal.hidden = true; }
  function closeAdminModal() { if (adminModal) adminModal.hidden = true; }

  async function performDemoLogin(targetRoleOrUser) {
    const { data } = await apiJson('/api/auth/demo-login', 'POST', { target: targetRoleOrUser });
    if (!data.ok) return notify(data.error || 'Аккаунт табылмады.', true);
    openAuthModal('login');
    $('#v-login-user').value = data.username;
    $('#v-login-pass').value = '';
    $('#v-login-pass').focus();
  }

  $$('[data-demo-login]').forEach(btn => {
    btn.addEventListener('click', () => performDemoLogin(btn.dataset.demoLogin));
  });
  $('#v-demo-student-go')?.addEventListener('click', () => {
    const pick = $('#v-demo-student-pick')?.value || 'student1';
    performDemoLogin(pick);
  });
  $('#sc-open-demo-modal')?.addEventListener('click', () => openAuthModal('demo'));

  async function openAdminModal() {
    if (!backendOnline) return notify('Алдымен `py app.py` серверін іске қосыңыз', true);
    if (!currentUser || currentUser.role !== 'admin') return openAuthModal('demo');
    if (adminModal) adminModal.hidden = false;
    await loadAdminOverview();
  }

  $('#top-auth-btn')?.addEventListener('click', () => {
    if (currentUser && currentUser.role === 'admin') openAdminModal();
    else openAuthModal('demo');
  });
  $('#vd-open-admin')?.addEventListener('click', openAdminModal);
  $('#v-close-auth')?.addEventListener('click', closeAuthModal);
  $('#v-close-admin')?.addEventListener('click', closeAdminModal);

  $('#v-tab-demo')?.addEventListener('click', () => selectAuthModalTab('demo'));
  $('#v-tab-login')?.addEventListener('click', () => selectAuthModalTab('login'));
  $('#v-tab-register')?.addEventListener('click', () => selectAuthModalTab('register'));

  $('#v-login-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const { data } = await apiJson('/api/auth/login', 'POST', {
      username: $('#v-login-user').value.trim(),
      password: $('#v-login-pass').value,
    });
    if (data.ok) {
      updateAuthHeader(data.user);
      closeAuthModal();
      notify(`Қош келдіңіз, ${data.user.full_name}!`);
      if (data.user.role === 'admin') openAdminModal();
      else $('#smart-class')?.scrollIntoView({ behavior: 'smooth' });
      pollLiveState();
    } else notify(data.error || 'Қате', true);
  });

  $('#v-register-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const { data } = await apiJson('/api/auth/register', 'POST', {
      full_name: $('#v-reg-name').value.trim(),
      username: $('#v-reg-user').value.trim(),
      password: $('#v-reg-pass').value,
    });
    if (data.ok) {
      updateAuthHeader(data.user);
      selectAuthModalTab('demo');
      notify(`🎉 ${data.message}! Төмендегі Демо-режим мүмкіндіктерімен танысып көріңіз.`);
      pollLiveState();
    } else notify(data.error || 'Қате', true);
  });

  $('#v-logout-btn')?.addEventListener('click', async () => {
    await apiJson('/api/auth/logout', 'POST');
    updateAuthHeader(null);
    closeAdminModal();
    closeAuthModal();
    notify('Жүйеден шықтыңыз');
  });

  $$('[data-admintab]').forEach(btn => {
    btn.addEventListener('click', () => {
      $$('[data-admintab]').forEach(b => b.classList.remove('active'));
      $$('.v-admin-pane').forEach(p => { p.hidden = true; });
      btn.classList.add('active');
      const pane = $(`#vapane-${btn.dataset.admintab}`);
      if (pane) pane.hidden = false;
    });
  });

  async function loadAdminOverview() {
    const { data } = await apiJson('/api/admin/overview');
    if (!data.ok) return notify(data.error, true);

    const rfidTbody = $('#va-rfid-tbody');
    if (rfidTbody) {
      rfidTbody.innerHTML = (data.rfid_cards || []).map(c => `
        <tr>
          <td><code>${c.uid}</code></td>
          <td><b>${c.name_kk}</b></td>
          <td>${c.grade} · ${c.role_kk}</td>
          <td><span style="color:${c.authorized ? '#34d399' : '#f87171'};font-weight:700">${c.authorized ? 'Рұқсат' : 'Бұғат'}</span></td>
          <td><button type="button" class="vd-btn danger" data-del-rfid="${c.id}" style="padding:3px 8px;font-size:11.5px">Өшіру</button></td>
        </tr>
      `).join('');
      $$('[data-del-rfid]', rfidTbody).forEach(b => b.addEventListener('click', async () => {
        await apiJson(`/api/admin/rfid/${b.dataset.delRfid}`, 'DELETE');
        loadAdminOverview();
      }));
    }

    const faceGrid = $('#va-face-grid');
    if (faceGrid) {
      faceGrid.innerHTML = !(data.faces || []).length
        ? '<div style="grid-column:1/-1;color:#94a3b8;font-size:13px">Тіркелген Face ID жоқ. Жоғарыдан фото жүктеңіз немесе «3 Камера» қойындысынан тіркеңіз.</div>'
        : data.faces.map(f => `
          <div class="v-face-card">
            <img src="/api/admin/faces/${f.id}/photo?t=${Date.now()}" alt="${f.name_kk}">
            <div><b>${f.name_kk}</b></div>
            <div style="font-size:11px;color:#94a3b8;margin-bottom:6px">${f.role_kk}</div>
            <button type="button" class="vd-btn danger" data-del-face="${f.id}" style="width:100%;padding:4px">Өшіру</button>
          </div>
        `).join('');
      $$('[data-del-face]', faceGrid).forEach(b => b.addEventListener('click', async () => {
        await apiJson(`/api/admin/faces/${b.dataset.delFace}`, 'DELETE');
        loadAdminOverview();
      }));
    }

    const usersTbody = $('#va-users-tbody');
    if (usersTbody) {
      usersTbody.innerHTML = (data.users || []).map(u => `
        <tr>
          <td><b>${u.full_name}</b><br><small style="color:#94a3b8">@${u.username}</small></td>
          <td>
            <select data-role-uid="${u.id}" class="vd-select" style="padding:4px 8px">
              <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Бас Админ</option>
              <option value="teacher" ${u.role === 'teacher' ? 'selected' : ''}>Мұғалім</option>
              <option value="parent" ${u.role === 'parent' ? 'selected' : ''}>Ата-ана</option>
              <option value="student" ${u.role === 'student' ? 'selected' : ''}>Оқушы</option>
            </select>
          </td>
          <td><small>${u.last_login || u.created_at}</small></td>
          <td><button type="button" class="vd-btn danger" data-del-uid="${u.id}" style="padding:3px 8px;font-size:11.5px">Өшіру</button></td>
        </tr>
      `).join('');
      $$('[data-role-uid]', usersTbody).forEach(sel => sel.addEventListener('change', async () => {
        await apiJson(`/api/admin/users/${sel.dataset.roleUid}/role`, 'POST', { role: sel.value });
        notify('Рөл жаңартылды');
      }));
      $$('[data-del-uid]', usersTbody).forEach(b => b.addEventListener('click', async () => {
        const { data: dr } = await apiJson(`/api/admin/users/${b.dataset.delUid}`, 'DELETE');
        if (!dr.ok) notify(dr.error, true);
        else loadAdminOverview();
      }));
    }

    const keyInfo = $('#va-key-status');
    if (keyInfo) {
      keyInfo.innerHTML = data.ai?.configured
        ? `✅ Белсенді кілт: <code>${data.ai.masked_key}</code> · Чат: <b>${data.ai.chat_model}</b> · Озвучка: <b>${data.ai.tts_model}</b>`
        : '⚠️ GEMINI_API_KEY енгізілмеген. Төменге енгізіп сақтаңыз немесе терминалда <code>py setup_key.py</code> іске қосыңыз.';
    }
    if ($('#va-voice-select') && data.settings?.tts_voice) {
      $('#va-voice-select').value = data.settings.tts_voice;
    }
  }

  $('#va-grab-last-uid')?.addEventListener('click', () => {
    const uid = lastLiveSnapshot?.school?.last_uid;
    if (!uid) return notify('Алдымен Uno #1 RFID оқығышына картаны тигізіңіз', true);
    $('#va-rfid-uid').value = uid;
    notify(`UID толтырылды: ${uid}`);
  });

  $('#va-rfid-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const { data } = await apiJson('/api/admin/rfid', 'POST', {
      uid: $('#va-rfid-uid').value.trim(),
      name_kk: $('#va-rfid-name').value.trim(),
      grade: $('#va-rfid-grade').value.trim(),
      role_kk: $('#va-rfid-role').value.trim(),
      authorized: true,
    });
    if (data.ok) {
      notify(data.message);
      $('#va-rfid-uid').value = '';
      $('#va-rfid-name').value = '';
      loadAdminOverview();
    } else notify(data.error, true);
  });

  $('#va-face-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const file = $('#va-face-file').files[0];
    const name_kk = $('#va-face-name').value.trim();
    if (!file || !name_kk) return notify('Есімі мен фотоны таңдаңыз', true);
    const fd = new FormData();
    fd.append('name_kk', name_kk);
    fd.append('role_kk', 'Тұрғын / Оқушы');
    fd.append('gender', $('#va-face-gender').value);
    fd.append('photo', file);
    const r = await fetch('/api/admin/faces/enroll', { method: 'POST', body: fd });
    const d = await r.json();
    if (d.ok) { notify(d.message); loadAdminOverview(); }
    else notify(d.error, true);
  });

  $('#va-save-key-btn')?.addEventListener('click', async () => {
    const val = ($('#va-api-key-input')?.value || '').trim();
    if (!val) return notify('Кілтті енгізіңіз', true);
    const { data } = await apiJson('/api/admin/api-key', 'POST', { api_key: val });
    if (data.ok) {
      $('#va-api-key-input').value = '';
      notify(data.message);
      loadAdminOverview();
      pollLiveState();
    } else notify(data.error, true);
  });

  $('#va-save-voice-btn')?.addEventListener('click', async () => {
    const tts_voice = $('#va-voice-select').value;
    const { data } = await apiJson('/api/admin/settings', 'POST', { tts_voice });
    if (data.ok) {
      currentVoice = tts_voice;
      if ($('#ayu-voice-select')) $('#ayu-voice-select').value = tts_voice;
      notify(`Негізгі дауыс сақталды: ${tts_voice}`);
    }
  });

  $('#va-test-voice-btn')?.addEventListener('click', () => {
    currentVoice = $('#va-voice-select')?.value || currentVoice;
    speakViaGemini('Сәлеметсіз бе! Мен SchoolMind ақылды мектеп және ақылды гараж жүйесінің AYU көмекшісімін. Дауыс жүйесі мен датчиктер тамаша жұмыс істеп тұр!');
  });

  $('#va-clear-logs-btn')?.addEventListener('click', async () => {
    await apiJson('/api/admin/logs/clear', 'POST');
    notify('Журнал тазартылды');
  });

  /* ---------------- Ordered garage and school presentation ---------------- */
  const GUIDE_STEPS = sensorCards.map((card, i) => ({
    boardType: card.cameraMode ? 'usb' : ['qr', 'camera'].includes(card.id) ? 'shared' : 'typec',
    badge: card.pin,
    title: `${i + 1}. ${card.title}`,
    pins: card.code,
    desc: card.hint,
    vzone: card.zone,
    dockTab: 'sensors',
    voiceIntro: `${card.title}. ${card.hint}`,
    runDemo: () => {
      const panel = $(`[data-sensor-card="${card.id}"]`);
      panel?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      const button = $(`[data-sensor-check="${card.id}"]`);
      if (button && !button.disabled) button.click();
    },
  }));

  let currentGuideIdx = 0;
  const vgDotsBox = $('#vg-steps-dots');
  if (vgDotsBox) {
    vgDotsBox.innerHTML = GUIDE_STEPS.map((_, idx) => `<button type="button" class="vg-dot" data-gstep="${idx}">${idx + 1}</button>`).join('');
    $$('[data-gstep]', vgDotsBox).forEach(b => {
      b.addEventListener('click', () => void navigateSensorChecks(Number(b.dataset.gstep)));
    });
  }

  function goToGuideStep(idx) {
    currentGuideIdx = (idx + GUIDE_STEPS.length) % GUIDE_STEPS.length;
    const st = GUIDE_STEPS[currentGuideIdx];
    setText('vg-step-num', `${String(currentGuideIdx + 1).padStart(2, '0')} / ${String(GUIDE_STEPS.length).padStart(2, '0')}`);
    const badge = $('#vg-board-badge');
    if (badge) {
      badge.dataset.board = st.boardType;
      badge.textContent = st.badge;
    }
    setText('vg-title', st.title);
    setText('vg-pins', st.pins);
    setText('vg-desc', st.desc);

    $$('.vg-dot').forEach((d, i) => d.classList.toggle('active', i === currentGuideIdx));
    selectVerifyDockTab(st.dockTab);

    $$('[data-vzone]').forEach(c => c.classList.toggle('active', c.dataset.vzone === st.vzone));
    if (SM() && SM().focusVerifyZone) {
      SM().focusVerifyZone(st.vzone);
    }
  }

  $('#vg-prev-btn')?.addEventListener('click', () => {
    const previous = (currentGuideIdx + GUIDE_STEPS.length - 1) % GUIDE_STEPS.length;
    void navigateSensorChecks(previous);
  });
  $('#vg-next-btn')?.addEventListener('click', () => {
    if (sensorSequenceInProgress()) {
      if (!nextSensorBtn.hidden && !nextSensorBtn.disabled) nextSensorBtn.click();
    } else {
      goToGuideStep(currentGuideIdx + 1);
    }
  });
  $('#vg-speak-btn')?.addEventListener('click', () => {
    const st = GUIDE_STEPS[currentGuideIdx];
    if (st && (!sensorSequenceInProgress() || currentGuideIdx === sensorIndex)) {
      speakCheck(`test_${sensorCards[currentGuideIdx].id}`);
    }
  });
  $('#vg-demo-btn')?.addEventListener('click', () => {
    const st = GUIDE_STEPS[currentGuideIdx];
    if (st && st.runDemo) st.runDemo();
  });
  $('#vg-fold-btn')?.addEventListener('click', e => {
    const card = $('#verify-guide-card');
    if (!card) return;
    const folded = card.classList.toggle('is-folded');
    e.currentTarget.textContent = folded ? '▸' : '▾';
    e.currentTarget.setAttribute('aria-expanded', String(!folded));
  });

  function openVerificationPanel(hash) {
    const camera = hash === '#cafeteria-queue';
    if (!camera && hash !== '#rfid-check') return false;
    if (!SM()?.isVerifyMode?.()) activateVerifyMode(true);
    setDockCollapsed(false);
    $('#verify-dock-panel')?.classList.remove('is-folded');
    const foldButton = $('[data-fold-panel="#verify-dock-panel"]');
    if (foldButton) foldButton.textContent = '▾';
    selectVerifyDockTab(camera ? 'cam' : 'uno1');
    SM()?.focusVerifyZone?.(camera ? 'cafeteria' : 'rfid');
    const button = $(camera ? '#v-cafe-start' : '#v-rfid-camera');
    button?.scrollIntoView({ block: 'nearest' });
    button?.focus({ preventScroll: true });
    return true;
  }

  window.addEventListener('hashchange', () => {
    openVerificationPanel(window.location.hash.toLowerCase());
  });

  // Open directly on «🔬 Тексеру · Live» -> Step 01 (1-Плата USB: Ақылды Гараж) by default!
  setTimeout(() => {
    const h = (window.location.hash || '').toLowerCase();
    const conceptHashes = ['#stage', '#smart-class', '#dashboard', '#about', '#algo', '#devices', '#wiring', '#code', '#faq'];
    if (h === '#voice-control') {
      openVoiceControl();
    } else if (openVerificationPanel(h)) {
      return;
    } else if (h === '#smart-class') {
      $('#smart-class')?.scrollIntoView({ behavior: 'smooth' });
    } else if (!conceptHashes.includes(h) && !h.startsWith('#tour-') && !h.startsWith('#zone-')) {
      history.replaceState(null, '', '#verify');
      activateVerifyMode(true, true);
    }
  }, 180);
})();
