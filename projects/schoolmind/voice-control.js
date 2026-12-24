(() => {
  'use strict';

  const panel = document.querySelector('#vdpane-voice-control');
  if (!panel) return;

  const control = window.SchoolMindVoiceControl;
  const $ = id => document.getElementById(id);
  const status = $('ayu-control-status');
  const meter = $('ayu-control-meter');
  const heard = $('ayu-control-transcript');
  const level = $('ayu-control-level');
  const replay = $('ayu-control-replay');
  const playback = $('ayu-control-audio');
  let recordingUrl = null;
  const toggle = $('ayu-control-listen');
  const one = $('ayu-control-once');
  const stop = $('ayu-control-stop');
  const ruleButton = $('ayu-control-rule');
  const input = $('ayu-control-input');
  let session = null;
  let settling = false;

  function show(message, state = 'idle') {
    status.textContent = message;
    panel.dataset.state = state;
  }

  function buttons() {
    toggle.disabled = one.disabled = input.disabled = ruleButton.disabled = !!session || settling;
    toggle.setAttribute('aria-pressed', String(session?.mode === 'wake'));
  }

  function teardown(run) {
    if (session === run) session = null;
    run.abort.abort();
    clearTimeout(run.timeout);
    run.stream?.getTracks().forEach(track => track.stop());
    run.capture?.disconnect();
    run.context?.close().catch(() => {});
    meter.value = 0;
    level.textContent = '0%';
    buttons();
  }

  async function stopListening(showMessage = true) {
    if (session) teardown(session);
    settling = true;
    buttons();
    try {
      await control.stop();
      if (showMessage) show('Тыңдау тоқтатылды.');
    } catch (error) {
      if (showMessage) show(error.message, 'error');
    } finally {
      settling = false;
      buttons();
    }
  }

  function wav(frames, sampleRate) {
    const count = frames.reduce((sum, frame) => sum + frame.length, 0);
    const buffer = new ArrayBuffer(44 + count * 2);
    const header = new DataView(buffer);
    const label = (offset, text) => [...text].forEach((char, index) => header.setUint8(offset + index, char.charCodeAt(0)));
    label(0, 'RIFF'); header.setUint32(4, buffer.byteLength - 8, true);
    label(8, 'WAVE'); label(12, 'fmt '); header.setUint32(16, 16, true);
    header.setUint16(20, 1, true); header.setUint16(22, 1, true);
    header.setUint32(24, sampleRate, true); header.setUint32(28, sampleRate * 2, true);
    header.setUint16(32, 2, true); header.setUint16(34, 16, true);
    label(36, 'data'); header.setUint32(40, count * 2, true);
    let offset = 44;
    for (const frame of frames) {
      for (const sample of frame) {
        const value = Math.max(-1, Math.min(1, sample));
        header.setInt16(offset, Math.round(value * (value < 0 ? 32768 : 32767)), true);
        offset += 2;
      }
    }
    return new Blob([buffer], { type: 'audio/wav' });
  }

  function clearUtterance(run) {
    run.ring = [];
    run.frames = [];
    run.speech = run.quiet = 0;
  }

  async function recognize(run, frames) {
    run.busy = true;
    clearTimeout(run.timeout);
    show('Gemini пәрменді тыңдап, мәтінге айналдырып жатыр…', 'working');
    const recording = wav(frames, run.context.sampleRate);
    playback.pause();
    if (recordingUrl) URL.revokeObjectURL(recordingUrl);
    recordingUrl = URL.createObjectURL(recording);
    playback.src = recordingUrl;
    replay.hidden = false;
    const body = new FormData();
    body.append('audio', recording, 'command.wav');
    body.append('mode', run.mode);
    const actionSignal = AbortSignal.any([run.abort.signal, AbortSignal.timeout(5000)]);
    try {
      const response = await fetch('/api/voice-control/recognize', {
        method: 'POST', body, signal: actionSignal,
      });
      const answer = await response.json();
      actionSignal.throwIfAborted();
      if (!answer.ok) throw new Error(answer.error || 'Пәрменді тану қатесі.');
      heard.textContent = answer.transcript || 'Дыбыс анық естілмеді.';
      if (run.mode === 'rule') {
        if (!answer.rule) throw new Error('Уақыт пен құрылғыны нақты айтыңыз. Мысалы, әр бес секунд сайын ақ шам жанып өшсін.');
        show('Уақыттық пәрмен танылды. Тақшаға жіберіліп жатыр…', 'working');
        await control.runRule(answer.rule, run.abort.signal);
        show('Пәрмен тақшаға жіберілді. Төменде таймер көрсетіледі.', 'ready');
        return;
      }
      if (answer.status === 'wake_required') {
        show('Тыңдап тұр. «Аю» деп бастап, бір пәрмен айтыңыз.', 'listening');
        return;
      }
      if (!answer.command) {
        show('Пәрмен анық емес. Бір әрекетті қайта айтыңыз.', 'error');
        return;
      }
      show('Пәрмен танылды. Құрылғының жауабын күтіп тұр…', 'working');
      const message = await control.run(answer.command, actionSignal);
      actionSignal.throwIfAborted();
      show(message?.message || message, 'ready');
      await control.speak(answer.command, run.abort.signal, message);
    } catch (error) {
      if (!run.abort.signal.aborted) {
        show(error.name === 'TimeoutError' ? 'Gemini жауабы кешікті. Пәрменді қайта айтыңыз.' : error.message, 'error');
      }
    } finally {
      clearUtterance(run);
      run.busy = false;
      run.cooldown = performance.now() + 550;
      if (run.mode !== 'wake' && session === run) teardown(run);
    }
  }

  function onFrame(run, { rms, samples }) {
    if (session !== run) return;
    meter.value = Math.min(1, rms * 14);
    const measured = Math.round(meter.value * 100) + '%';
    if (level.textContent !== measured) level.textContent = measured;
    if (run.busy || !playback.paused || window.SchoolMindVoicePlaybackActive || performance.now() < run.cooldown) {
      clearUtterance(run);
      return;
    }
    const recording = run.frames.length > 0;
    const threshold = recording
      ? Math.max(.005, Math.min(.026, run.noise * 1.7))
      : Math.max(.008, Math.min(.034, run.noise * 2.6));
    const voiced = rms >= threshold;
    if (!voiced && !run.frames.length) run.noise = .985 * run.noise + .015 * rms;
    if (run.overlong) {
      run.quiet = voiced ? 0 : run.quiet + 1;
      if (run.quiet >= 14) {
        run.overlong = false;
        clearUtterance(run);
      }
      return;
    }
    if (!run.frames.length) {
      run.ring.push(samples);
      if (run.ring.length > 10) run.ring.shift();
      if (!voiced) {
        run.speech = 0;
        return;
      }
      run.speech++;
      if (run.speech < 3) return;
      run.frames = run.ring.slice();
      heard.textContent = 'Жазба аяқталғанда сөзіңіз осы жерге шығады.';
      show('Жазылып жатыр… Сөйлей беріңіз.', 'recording');
    } else {
      run.frames.push(samples);
      if (voiced) run.speech++;
    }
    run.quiet = voiced ? 0 : run.quiet + 1;
    if (run.frames.length >= 210) {
      clearUtterance(run);
      run.overlong = true;
      show('Сөйлем тым ұзақ. Кідіріп, бір қысқа пәрмен айтыңыз.', 'error');
    } else if (run.quiet >= 18) {
      const frames = run.frames;
      const enoughSpeech = run.speech >= 7;
      clearUtterance(run);
      if (enoughSpeech) void recognize(run, frames);
      else show('Тыңдап тұр. Бір пәрмен айтыңыз.', 'listening');
    }
  }

  function microphoneConstraints(deviceId) {
    return {
      audio: {
        channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true,
        ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
      },
      video: false,
    };
  }

  async function getLaptopMicrophone(run) {
    const selected = input.value;
    const stream = await navigator.mediaDevices.getUserMedia(microphoneConstraints(selected));
    run.stream = stream;
    if (session !== run) return stream;
    try {
      const devices = (await navigator.mediaDevices.enumerateDevices())
        .filter(device => device.kind === 'audioinput' && !['default', 'communications'].includes(device.deviceId));
      input.replaceChildren(new Option('Ноутбук микрофоны (авто)', ''));
      for (const device of devices) input.add(new Option(device.label || 'Микрофон', device.deviceId));
      if (selected && devices.some(device => device.deviceId === selected)) input.value = selected;
      const builtIn = devices.find(device => /microphone array|массив микрофон|встроен|realtek|intel.*smart sound|internal mic|built.in mic/i.test(device.label));
      if (selected || !builtIn || session !== run || stream.getAudioTracks()[0]?.getSettings().deviceId === builtIn.deviceId) {
        return stream;
      }
      const laptop = await navigator.mediaDevices.getUserMedia(microphoneConstraints(builtIn.deviceId));
      stream.getTracks().forEach(track => track.stop());
      run.stream = laptop;
      return laptop;
    } catch (_) {
      return stream;
    }
  }

  async function listen(mode) {
    if (session || settling) return;
    if (!control?.canListen()) {
      show('Алдымен ағымдағы таныстырылымды немесе дауыстық чатты аяқтаңыз.', 'error');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext || !control) {
      show('Микрофонға қолжетімділік жоқ. SchoolMind-ты localhost мекенжайымен ашыңыз.', 'error');
      return;
    }
    const run = { mode, abort: new AbortController(), noise: .004, cooldown: 0, busy: false };
    clearUtterance(run);
    session = run;
    buttons();
    void control.prepare().catch(() => {});
    show('Ноутбук микрофоны ашылып жатыр…', 'working');
    try {
      run.context = new AudioContext({ sampleRate: 16000 });
      await run.context.resume();
      const stream = await getLaptopMicrophone(run);
      if (session !== run) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      run.stream = stream;
      await run.context.audioWorklet.addModule('/voice-control-pcm.js');
      if (session !== run) return;
      run.capture = new AudioWorkletNode(run.context, 'schoolmind-microphone');
      run.capture.port.onmessage = event => onFrame(run, event.data);
      const silent = run.context.createGain();
      silent.gain.value = 0;
      run.context.createMediaStreamSource(stream).connect(run.capture).connect(silent).connect(run.context.destination);
      stream.getAudioTracks()[0]?.addEventListener('ended', () => {
        if (session === run) void stopListening();
      }, { once: true });
      show(mode === 'wake' ? 'Тыңдап тұр. Мысалы, «Аю, гаражды аш» деңіз.' :
        mode === 'rule' ? 'Мысалы, «Әр бес секунд сайын ақ шам жанып өшсін» деп айтыңыз.' :
          'Тыңдап тұр. Бір пәрмен айтыңыз.', 'listening');
      if (mode !== 'wake') {
        run.timeout = setTimeout(() => {
          if (session === run && !run.busy) {
            teardown(run);
            show('Пәрмен естілмеді. Микрофонды қайта қосуға болады.', 'error');
          }
        }, 18000);
      }
    } catch (error) {
      if (session === run) {
        teardown(run);
        show(error.name === 'NotAllowedError' ? 'Микрофонды пайдалану рұқсатын тексеріңіз.' : 'Микрофон ашылмады.', 'error');
      }
    }
  }

  toggle.addEventListener('click', () => void listen('wake'));
  one.addEventListener('click', () => void listen('single'));
  ruleButton.addEventListener('click', () => void listen('rule'));
  stop.addEventListener('click', () => void stopListening());
  window.SchoolMindCommandMic = {
    start: () => listen('single'),
    stop: async () => { if (session) await stopListening(false); },
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void stopListening(false);
  });
  window.addEventListener('pagehide', () => {
    if (session) teardown(session);
    if (recordingUrl) URL.revokeObjectURL(recordingUrl);
    // The board has its own keepalive timeout when the tab closes.
  });
})();

