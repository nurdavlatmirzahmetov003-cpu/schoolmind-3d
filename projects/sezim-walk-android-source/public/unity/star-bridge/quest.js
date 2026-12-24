(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const game = $('game');
  const canvas = $('unity-canvas');
  const intro = $('intro');
  const dialogue = $('question');
  const winner = $('winner');
  const moveKeys = new Map([
    ['KeyW', [0, 1]], ['ArrowUp', [0, 1]], ['KeyS', [0, -1]], ['ArrowDown', [0, -1]],
    ['KeyA', [-1, 0]], ['ArrowLeft', [-1, 0]], ['KeyD', [1, 0]], ['ArrowRight', [1, 0]]
  ]);
  const zones = ['Тыңдау аралы', 'Қолдау бағы', 'Көзқарас алаңы', 'Жұлдыз обсерваториясы'];
  const input = new Set();
  const touch = { x: 0, y: 0, id: null };
  const drag = { x: 0, y: 0, id: null };
  const tones = { start: [392, 523], gem: [523, 784], open: [440], star: [523, 659, 784], try: [349], portal: [392, 523, 659, 784], win: [523, 659, 784, 1046] };
  let unity = null;
  let state = null;
  let sentWin = false;
  let muted = false;
  let audio = null;
  let focusedOption = null;

  function send(command) {
    unity?.SendMessage('StarBridge', 'Command', command);
  }

  function audioReady() {
    if (muted) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      audio ||= new Ctx();
      if (audio.state === 'suspended') void audio.resume().catch(() => {});
    } catch { audio = null; }
  }

  function chime(effect) {
    if (muted || !audio || audio.state !== 'running' || !tones[effect]) return;
    tones[effect].forEach((frequency, index) => {
      const at = audio.currentTime + index * .095;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(.13, at + .018);
      gain.gain.exponentialRampToValueAtTime(.0001, at + .38);
      osc.connect(gain).connect(audio.destination);
      osc.start(at);
      osc.stop(at + .4);
    });
  }

  function movement() {
    let x = touch.x, y = touch.y;
    for (const key of input) {
      const [dx, dy] = moveKeys.get(key);
      x += dx;
      y += dy;
    }
    const length = Math.max(1, Math.hypot(x, y));
    send('move:' + (x / length).toFixed(3) + ',' + (y / length).toFixed(3));
  }

  function resetMove() {
    input.clear();
    touch.id = drag.id = null;
    touch.x = touch.y = 0;
    $('joystick').firstElementChild.style.transform = '';
    send('stop');
  }

  function useStation() {
    if (state?.phase !== 'play' || !state.nearby) return;
    resetMove();
    send('interact');
  }

  function showQuest(next, firstOpen) {
    $('quest-number').textContent = '0' + (next.stage + 1) + '-КВЕСТ';
    $('quest-title').textContent = next.quest.title;
    $('situation').textContent = next.quest.situation;
    const options = next.quest.options.map((option, index) => {
      const button = document.createElement('button');
      button.className = 'option';
      button.type = 'button';
      button.dataset.index = index;
      button.disabled = next.correct;
      const key = document.createElement('strong');
      key.textContent = String(index + 1);
      button.append(key, document.createTextNode(option));
      if (next.selected === index) button.classList.add(next.correct ? 'correct' : 'retry');
      button.addEventListener('click', () => { focusedOption = index; send('answer:' + index); });
      return button;
    });
    $('options').replaceChildren(...options);
    const feedback = $('feedback');
    feedback.hidden = next.selected < 0;
    feedback.classList.toggle('correct', next.correct);
    feedback.textContent = next.quest.explanations[next.selected] || '';
    $('next').hidden = !next.correct;
    if (next.correct) $('next').focus();
    else if (firstOpen || focusedOption !== null) options[focusedOption ?? 0]?.focus();
  }

  window.sezimQuestState = json => {
    const next = JSON.parse(json);
    const previous = state?.phase;
    state = next;
    game.dataset.phase = next.phase;
    intro.hidden = next.phase !== 'intro';
    dialogue.hidden = next.phase !== 'question';
    winner.hidden = next.phase !== 'won';
    $('stage-title').textContent = zones[next.stage];
    $('zone').textContent = '0' + (next.stage + 1) + ' / 04';
    $('stars').setAttribute('aria-label', next.stars + ' / 3 жұлдыз');
    [...$('stars').children].forEach((star, index) => star.classList.toggle('lit', index < next.stars));
    $('gems').textContent = next.stage === 3 ? '6 / 6' : next.crystalCount + ' / 2';
    $('hint').textContent = next.hint;
    $('interact').disabled = !next.nearby;
    $('interact').lastElementChild.textContent = next.nearby ? next.hint : 'Әрекет';
    if (next.phase === 'question') showQuest(next, previous !== 'question');
    if (next.phase === 'play' && previous !== 'play') {
      focusedOption = null;
      canvas.focus({ preventScroll: true });
    }
    if (next.phase === 'won') {
      if (previous !== 'won') $('replay').focus();
      if (!sentWin && window.parent !== window) {
        sentWin = true;
        window.parent.postMessage({ type: 'sezim:star-bridge-completed', stars: next.stars }, window.location.origin);
      }
    }
    chime(next.effect);
  };

  $('start').addEventListener('click', () => { audioReady(); send('start'); });
  $('interact').addEventListener('click', useStation);
  $('close').addEventListener('click', () => send('continue'));
  $('next').addEventListener('click', () => send('continue'));
  $('replay').addEventListener('click', () => { resetMove(); send('replay'); });
  $('retry').addEventListener('click', () => window.location.reload());
  $('mute').addEventListener('click', () => {
    muted = !muted;
    $('mute').textContent = muted ? '×♪' : '♪';
    $('mute').setAttribute('aria-pressed', String(muted));
    $('mute').setAttribute('aria-label', muted ? 'Дыбысты қосу' : 'Дыбысты өшіру');
    if (!muted) audioReady();
  });
  $('fullscreen').addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await game.requestFullscreen();
    } catch { /* fullscreen availability varies by device */ }
  });
  if (!document.fullscreenEnabled) $('fullscreen').hidden = true;

  window.addEventListener('keydown', event => {
    if (state?.phase === 'question') {
      if (event.key === 'Escape') send('continue');
      if (/^[1-3]$/.test(event.key) && !event.repeat) send('answer:' + (Number(event.key) - 1));
      if (event.key === 'Tab') {
        const items = [...dialogue.querySelectorAll('button:not(:disabled)')].filter(button => !button.hidden);
        const index = items.indexOf(document.activeElement);
        if (event.shiftKey && index <= 0) { event.preventDefault(); items.at(-1)?.focus(); }
        else if (!event.shiftKey && index === items.length - 1) { event.preventDefault(); items[0]?.focus(); }
      }
      return;
    }
    if (state?.phase !== 'play' || event.altKey || event.ctrlKey || event.metaKey) return;
    if (moveKeys.has(event.code)) {
      event.preventDefault();
      if (!input.has(event.code)) { input.add(event.code); movement(); }
    } else if (event.code === 'KeyE' && !event.repeat) {
      event.preventDefault();
      useStation();
    }
  });
  window.addEventListener('keyup', event => { if (input.delete(event.code)) movement(); });
  window.addEventListener('blur', resetMove);
  document.addEventListener('visibilitychange', () => { if (document.hidden) resetMove(); });

  canvas.addEventListener('pointerdown', event => {
    if (state?.phase !== 'play' || drag.id !== null || event.button > 0) return;
    drag.id = event.pointerId;
    drag.x = event.clientX;
    drag.y = event.clientY;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== drag.id) return;
    send('look:' + (event.clientX - drag.x).toFixed(2) + ',' + (event.clientY - drag.y).toFixed(2));
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(type, event => { if (drag.id === event.pointerId) drag.id = null; });

  const joystick = $('joystick');
  function steer(event) {
    if (touch.id !== event.pointerId) return;
    const rect = joystick.getBoundingClientRect();
    const x = (event.clientX - rect.left - rect.width / 2) / 26;
    const y = (event.clientY - rect.top - rect.height / 2) / 26;
    const scale = Math.max(1, Math.hypot(x, y));
    touch.x = x / scale;
    touch.y = -y / scale;
    joystick.firstElementChild.style.transform = 'translate(' + (touch.x * 21) + 'px,' + (-touch.y * 21) + 'px)';
    movement();
  }
  joystick.addEventListener('pointerdown', event => {
    if (state?.phase !== 'play' || touch.id !== null) return;
    event.preventDefault();
    touch.id = event.pointerId;
    joystick.setPointerCapture(event.pointerId);
    steer(event);
  });
  joystick.addEventListener('pointermove', steer);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    joystick.addEventListener(type, event => {
      if (touch.id !== event.pointerId) return;
      touch.id = null;
      touch.x = touch.y = 0;
      joystick.firstElementChild.style.transform = '';
      movement();
    });

  function failed() {
    $('loading').hidden = true;
    $('error').hidden = false;
    $('retry').hidden = false;
  }

  const build = window.sezimBuild;
  const loader = document.createElement('script');
  loader.src = build.loader;
  loader.onerror = failed;
  loader.onload = async () => {
    try {
      unity = await window.createUnityInstance(canvas, build, progress => {
        $('progress').value = progress;
        $('progress-label').textContent = '3D әлем жүктелуде… ' + Math.round(progress * 100) + '%';
      });
      send('sync');
      $('loading').hidden = true;
      $('start').hidden = false;
      $('start').focus();
    } catch { failed(); }
  };
  document.head.appendChild(loader);
})();
