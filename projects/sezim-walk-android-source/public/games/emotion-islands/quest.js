(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const game = $('game');
  const canvas = $('unity-canvas');
  const storeKey = 'sezim-emotion-islands-v2';
  const phasePanels = {
    intro: 'intro', profile: 'profile', map: 'islands', dialogue: 'question',
    rhythm: 'rhythm', order: 'team', missionWon: 'mission-won', won: 'winner'
  };
  const islands = [
    ['Татуласу көпірі', 'Екі роботты тыңда, ортақ шешім тап.', '↔', 'blue'],
    ['Жылы сөз бағы', 'Жалғыз Lumi-мен сөйлесіп, қолдау көрсет.', '♥', 'pink'],
    ['Сезім детективі', 'Үш белгі іздеп, Echo-дан сезімін сұра.', '◈', 'violet'],
    ['Тыныштық айлағы', 'Жарық шарының ырғағына ілес.', '◌', 'mint'],
    ['Достық шыңы', 'Секіріп кристалл жина, топтық жоспар құр.', '◇', 'gold'],
    ['Жұлдыз обсерваториясы', 'Бес белгіні жинап, финал порталын аш.', '✦', 'final']
  ];
  const robots = ['orbit', 'airi', 'nova', 'luma'];
  const tones = {
    start: [392, 523], travel: [440, 660], gem: [523, 784], open: [440],
    ok: [523, 659], try: [349], beat: [392], grow: [523, 659, 784], portal: [392, 523, 659, 784], win: [523, 659, 784, 1046]
  };
  const movementKeys = new Map([
    ['KeyW', [0, 1]], ['ArrowUp', [0, 1]], ['KeyS', [0, -1]], ['ArrowDown', [0, -1]],
    ['KeyA', [-1, 0]], ['ArrowLeft', [-1, 0]], ['KeyD', [1, 0]], ['ArrowRight', [1, 0]]
  ]);
  const pressed = new Set();
  const touch = { x: 0, y: 0, id: null };
  const drag = { x: 0, y: 0, id: null };
  const setup = { age: null, style: null, robot: null };
  let unity = null, state = null, audio = null;
  let muted = false, running = false, sentWin = false;
  let priorBeat = null, activeChoice = null;

  function send(command) { unity?.SendMessage('StarBridge', 'Command', command); }

  function audioReady() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio || muted) return;
    try {
      audio ||= new Audio();
      if (audio.state === 'suspended') void audio.resume().catch(() => {});
    } catch { audio = null; }
  }

  function chime(effect) {
    if (muted || !audio || audio.state !== 'running' || !tones[effect]) return;
    tones[effect].forEach((frequency, i) => {
      const now = audio.currentTime + i * .095;
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(.0001, now);
      gain.gain.exponentialRampToValueAtTime(.09, now + .018);
      gain.gain.exponentialRampToValueAtTime(.0001, now + .36);
      tone.connect(gain).connect(audio.destination);
      tone.start(now);
      tone.stop(now + .39);
    });
  }

  function savedGame() {
    try {
      const save = JSON.parse(localStorage.getItem(storeKey));
      const fields = ['age', 'style', 'robot', 'mask', 'zone', 'finished'];
      return save?.v === 2 && fields.every(key => Number.isInteger(save[key])) ? save : null;
    } catch { return null; }
  }

  function saveGame(next) {
    if (next.age < 0) return;
    try {
      const save = { v: 2, age: next.age, style: next.style, robot: next.robot, mask: next.mask, zone: next.zone, finished: Number(next.finished) };
      const json = JSON.stringify(save);
      if (localStorage.getItem(storeKey) !== json) localStorage.setItem(storeKey, json);
    } catch { /* Game remains playable with browser storage disabled. */ }
  }

  function fillSetup(next) {
    setup.age = next.editing ? next.age : null;
    setup.style = next.editing ? next.style : null;
    setup.robot = next.editing ? next.robot : null;
    for (const input of $('setup').querySelectorAll('input[type="radio"]')) {
      input.checked = setup[input.name] === Number(input.value);
    }
    updateRobotCards();
  }

  function updateRobotCards() {
    for (const button of $('robots').querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.robot) === setup.robot));
    }
    $('setup-next').disabled = setup.age === null || setup.style === null || setup.robot === null;
  }

  function renderMap(next) {
    $('map-score').textContent = '✦ ' + (next.level - 1) + ' / 5 белгі';
    $('island-grid').replaceChildren(...islands.map(([name, detail, icon, color], index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'island-card ' + color;
      button.dataset.island = index;
      button.disabled = index === 5 && next.mask !== 31;
      if (button.disabled) button.setAttribute('aria-label', name + ' · 5 белгі қажет');
      const art = document.createElement('span');
      art.className = 'island-art';
      art.setAttribute('aria-hidden', 'true');
      art.textContent = icon;
      const title = document.createElement('b');
      title.textContent = name;
      const text = document.createElement('small');
      text.textContent = detail;
      const done = index === 5 ? next.finished : Boolean(next.mask & (1 << index));
      const status = document.createElement('span');
      status.className = 'island-state';
      status.textContent = done ? '✓ Аяқталды' : button.disabled ? '5 белгі қажет' : 'Аралға бару →';
      button.append(art, title, text, status);
      button.addEventListener('click', () => send('island:' + index));
      return button;
    }));
    $('resume').disabled = next.zone === 5 && next.mask !== 31;
  }

  function optionButton(label, index, click) {
    const button = document.createElement('button');
    button.className = 'option';
    button.type = 'button';
    button.dataset.option = index;
    const key = document.createElement('strong');
    key.textContent = String(index + 1);
    button.append(key, document.createTextNode(label));
    button.addEventListener('click', click);
    return button;
  }

  function renderDialogue(next, previous) {
    const line = next.dialogue;
    const changed = previous?.dialogue?.title !== line.title;
    if (changed) activeChoice = null;
    $('speaker').textContent = line.speaker;
    $('quest-title').textContent = line.title;
    $('situation').textContent = line.text;
    const options = line.choices.map((label, i) => {
      const button = optionButton(label, i, () => { activeChoice = i; send('answer:' + i); });
      button.disabled = next.correct;
      if (next.selected === i) button.classList.add(next.correct ? 'correct' : 'retry');
      return button;
    });
    $('options').replaceChildren(...options);
    const feedback = $('feedback');
    feedback.hidden = next.selected < 0;
    feedback.classList.toggle('correct', next.correct);
    feedback.textContent = line.feedback[next.selected] || '';
    $('next').hidden = options.length !== 0 && !next.correct;
    $('next').firstChild.textContent = options.length === 0 ? 'Белгіні алу ' : 'Жалғастыру ';
    if (!$('next').hidden) $('next').focus();
    else if (changed || activeChoice !== null) options[activeChoice ?? 0]?.focus();
  }

  function renderRhythm(next, previous) {
    const beat = next.rhythmBeat;
    const inhale = beat % 2 === 0;
    const orb = $('orb');
    if (priorBeat !== beat || previous?.phase !== 'rhythm') {
      orb.dataset.motion = '';
      void orb.offsetWidth;
      orb.dataset.motion = beat < 0 ? 'idle' : inhale ? 'in' : 'out';
      priorBeat = beat;
    }
    const button = $('beat-action');
    button.disabled = beat >= 0 && !next.rhythmReady;
    button.textContent = beat < 0 ? 'Ырғақты бастау' : next.rhythmReady ? 'Дайын' : 'Шарды бақыла';
    $('beat-label').textContent = beat < 0 ? 'Дайынсың ба?' : inhale ? 'Шар ұлғайып жатыр' : 'Шар кішірейіп жатыр';
    $('beat-count').textContent = beat < 0 ? '3 айналым · әр айналымда 2 белгі' : 'Айналым ' + (Math.floor(beat / 2) + 1) + ' / 3';
    if (!button.disabled) button.focus({ preventScroll: true });
  }

  function renderOrder(next, previous) {
    const steps = next.teamSteps, order = next.order;
    $('team-options').replaceChildren(...steps.map((label, index) => {
      const button = optionButton(label, index, () => send('order:' + index));
      button.disabled = order.includes(index);
      return button;
    }));
    $('team-order').replaceChildren(...order.map((index, i) => {
      const li = document.createElement('li');
      li.textContent = index < 0 ? (i + 1) + '-қадам' : steps[index];
      if (index >= 0) li.className = 'filled';
      return li;
    }));
    $('team-feedback').hidden = !next.message;
    $('team-feedback').textContent = next.message;
    $('team-check').disabled = order.includes(-1);
    if (previous?.phase !== 'order') $('team-options').querySelector('button')?.focus();
  }

  window.sezimQuestState = json => {
    const next = JSON.parse(json);
    const previous = state;
    const changed = previous?.phase !== next.phase;
    state = next;
    game.dataset.phase = next.phase;
    if (changed) waypoint.hidden = true;
    for (const [phase, id] of Object.entries(phasePanels)) $(id).hidden = phase !== next.phase;
    $('stage-title').textContent = next.island;
    $('zone').textContent = '0' + (next.zone + 1) + ' / 06';
    $('player-name').textContent = next.robotName;
    $('player-level').textContent = next.level + '-деңгей';
    $('robot-glyph').className = robots[next.robot];
    $('hint').textContent = next.hint;
    $('interact').disabled = !next.nearby;
    $('interact').lastElementChild.textContent = next.action;
    saveGame(next);
    if (changed && previous?.phase === 'play') clearMove();
    if (next.phase === 'profile' && changed) {
      fillSetup(next);
      $('setup').querySelector('input')?.focus();
    }
    if (next.phase === 'map' && changed) {
      renderMap(next);
      $('island-grid').querySelector('button:not(:disabled)')?.focus();
    }
    if (next.phase === 'play' && changed) canvas.focus({ preventScroll: true });
    if (next.phase === 'dialogue') renderDialogue(next, previous);
    if (next.phase === 'rhythm') renderRhythm(next, previous);
    if (next.phase === 'order') renderOrder(next, previous);
    if (next.phase === 'missionWon') {
      $('mission-result').textContent = next.message;
      $('growth-level').textContent = next.robotName + ' · ' + next.level + '-деңгей · ' + next.xp + ' XP';
      if (changed) $('mission-map').focus();
    }
    if (next.phase === 'won' && changed) {
      $('win-map').focus();
      if (!sentWin && window.parent !== window) {
        sentWin = true;
        window.parent.postMessage({ type: 'sezim:emotion-islands-completed', version: 2, badges: 5, level: 6 }, window.location.origin);
      }
    }
    chime(next.effect);
  };

  window.sezimQuestGuide = json => {
    const guide = JSON.parse(json);
    $('waypoint').hidden = !guide.visible;
    $('way-arrow').style.transform = 'rotate(' + guide.heading + 'deg)';
    $('way-distance').textContent = 'Мақсат · ' + Math.round(guide.distance) + ' м';
  };

  function movement() {
    let x = touch.x, y = touch.y;
    for (const code of pressed) {
      const [dx, dy] = movementKeys.get(code);
      x += dx;
      y += dy;
    }
    const length = Math.max(1, Math.hypot(x, y));
    send('move:' + (x / length).toFixed(3) + ',' + (y / length).toFixed(3));
  }

  function run(value) {
    running = value;
    $('run').setAttribute('aria-pressed', String(value));
    send(value ? 'run:on' : 'run:off');
  }

  function clearMove() {
    pressed.clear();
    touch.id = drag.id = null;
    touch.x = touch.y = 0;
    $('joystick').firstElementChild.style.transform = '';
    run(false);
    send('stop');
  }

  const bind = (id, command) => $(id).addEventListener('click', () => send(command));
  $('new').addEventListener('click', () => { audioReady(); send('new'); });
  $('restore').addEventListener('click', () => {
    const save = savedGame();
    if (!save) return;
    audioReady();
    send('restore:' + [save.age, save.style, save.robot, save.mask, save.zone, save.finished].join(','));
  });
  $('setup').addEventListener('change', event => {
    const control = event.target;
    if (control.name === 'age') setup.age = Number(control.value);
    if (control.name === 'style') {
      setup.style = Number(control.value);
      setup.robot = setup.style === 1 ? 1 : 0;
    }
    updateRobotCards();
  });
  $('robots').addEventListener('click', event => {
    const button = event.target.closest('[data-robot]');
    if (!button) return;
    setup.robot = Number(button.dataset.robot);
    updateRobotCards();
  });
  $('setup').addEventListener('submit', event => {
    event.preventDefault();
    if ($('setup-next').disabled) return;
    send('setup:' + [setup.age, setup.style, setup.robot].join(','));
  });
  bind('profile-back', 'back'); bind('character', 'profile'); bind('map', 'map'); bind('resume', 'resume');
  bind('interact', 'interact'); bind('jump', 'jump'); bind('next', 'next'); bind('close-question', 'leave');
  bind('close-rhythm', 'leave'); bind('close-team', 'leave'); bind('team-clear', 'order:clear'); bind('team-check', 'order:check');
  bind('mission-map', 'map'); bind('mission-stay', 'leave'); bind('win-map', 'map');
  $('beat-action').addEventListener('click', () => send(state.rhythmBeat < 0 ? 'rhythm:start' : 'rhythm:tap'));
  $('run').addEventListener('click', () => run(!running));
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
    } catch { /* Device policy can disable fullscreen. */ }
  });
  if (!document.fullscreenEnabled) $('fullscreen').hidden = true;

  window.addEventListener('keydown', event => {
    const phase = state?.phase;
    if (event.key === 'Escape') {
      if (['dialogue', 'rhythm', 'order', 'missionWon'].includes(phase)) send('leave');
      else if (phase === 'profile') send('back');
      else if (phase === 'play') send('map');
      return;
    }
    if (phase === 'dialogue' && /^[1-3]$/.test(event.key) && !event.repeat) {
      send('answer:' + (Number(event.key) - 1));
      return;
    }
    if (phase !== 'play' || event.altKey || event.ctrlKey || event.metaKey) return;
    if (movementKeys.has(event.code)) {
      event.preventDefault();
      if (!pressed.has(event.code)) { pressed.add(event.code); movement(); }
    } else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') run(true);
    else if (event.code === 'Space' && !event.repeat && document.activeElement?.tagName !== 'BUTTON') {
      event.preventDefault();
      send('jump');
    } else if (event.code === 'KeyE' && !event.repeat) send('interact');
    else if (event.code === 'KeyM' && !event.repeat) send('map');
  });
  window.addEventListener('keyup', event => {
    if (pressed.delete(event.code)) movement();
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') run(false);
  });
  window.addEventListener('blur', clearMove);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearMove(); });

  canvas.addEventListener('pointerdown', event => {
    if (state?.phase !== 'play' || drag.id !== null || event.button > 0) return;
    canvas.focus({ preventScroll: true });
    drag.id = event.pointerId; drag.x = event.clientX; drag.y = event.clientY;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== drag.id) return;
    send('look:' + (event.clientX - drag.x).toFixed(2) + ',' + (event.clientY - drag.y).toFixed(2));
    drag.x = event.clientX; drag.y = event.clientY;
  });
  const endEvents = ['pointerup', 'pointercancel', 'lostpointercapture'];
  for (const type of endEvents)
    canvas.addEventListener(type, event => { if (drag.id === event.pointerId) drag.id = null; });

  const joystick = $('joystick');
  function steer(event) {
    if (touch.id !== event.pointerId) return;
    const rect = joystick.getBoundingClientRect();
    const x = (event.clientX - rect.left - rect.width / 2) / 27;
    const y = (event.clientY - rect.top - rect.height / 2) / 27;
    const length = Math.max(1, Math.hypot(x, y));
    touch.x = x / length; touch.y = -y / length;
    joystick.firstElementChild.style.transform = 'translate(' + (touch.x * 23) + 'px,' + (-touch.y * 23) + 'px)';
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
  for (const type of endEvents) joystick.addEventListener(type, event => {
    if (touch.id !== event.pointerId) return;
    touch.id = null; touch.x = touch.y = 0;
    joystick.firstElementChild.style.transform = '';
    movement();
  });

  function failed(error) {
    if (error) console.error(error);
    $('loading').hidden = true; $('error').hidden = false; $('retry').hidden = false;
  }

  const config = window.sezimBuild;
  const loader = document.createElement('script');
  loader.src = config.loader;
  loader.onerror = () => failed();
  loader.onload = async () => {
    try {
      unity = await window.createUnityInstance(canvas, config, progress => {
        $('progress').value = progress;
        $('progress-label').textContent = '3D әлем жүктелуде… ' + Math.round(progress * 100) + '%';
      });
      send('sync');
      $('loading').hidden = true;
      $('new').hidden = false;
      $('restore').hidden = !savedGame();
      (savedGame() ? $('restore') : $('new')).focus();
    } catch (error) { failed(error); }
  };
  document.head.appendChild(loader);
})();
