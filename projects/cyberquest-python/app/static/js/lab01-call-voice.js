const clips = [
  {file:'caller-01.mp3', title:'Таныстыру', text:'Өзін банк қауіпсіздік қызметкері деп таныстырып, есептік жазбадағы күмәнді әрекетті тексеруді ұсынады.'},
  {file:'caller-02.mp3', title:'Кодты сұрау', text:'Қауіпсіздікті тексеру үшін телефонға келген бір реттік SMS кодын айтуды сұрайды.'},
  {file:'caller-03.mp3', title:'Әңгіменің соңы', text:'Телефон арқылы тексеруден бас тартсаңыз, банкке өзіңіз хабарласуға болатынын айтып, қоштасады.'},
];

export function createCallVoice({icon, esc}) {
  const audio = new Audio();
  audio.preload = 'none';
  audio.volume = .85;
  const supported = Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  const replies = new Map();
  let host = null;
  let active = false;
  let muted = false;
  let part = 0;
  let phase = 'idle';
  let audioKind = 'caller';
  let message = '';
  let stream = null;
  let recorder = null;
  let generation = 0;
  let recordingGeneration = 0;
  let started = 0;
  let timeout = 0;
  let counter = 0;
  let graph = null;
  let source = null;
  let analyser = null;
  let levels = null;

  const button = (action, text, glyph, primary = false, disabled = false) =>
    `<button type="button" class="case-act ${primary ? 'is-main' : ''}" data-l1-action="call-voice" data-l1-value="${action}" ${disabled ? 'disabled' : ''}>${icon(glyph)}<span>${text}</span></button>`;

  function render() {
    if (!host?.isConnected) return;
    const recording = phase === 'recording';
    const requesting = phase === 'requesting';
    const playing = phase === 'playing';
    const own = phase === 'reply';
    const reply = replies.get(part);
    const status = {
      idle:'Репликаны тыңдаңыз.',
      playing:'Қоңырау шалушы сөйлеп жатыр.',
      paused:'Аудио кідіртілді.',
      ready:'Өз жауабыңызды айта аласыз.',
      requesting:'Браузерден микрофонға рұқсат беріңіз.',
      recording:'Жауабыңыз жазылып жатыр.',
      saving:'Жауап дайындалып жатыр.',
      review:'Жауабыңыз жазылды. Тыңдап көруге немесе келесі репликаға өтуге болады.',
      reply:'Жазылған жауабыңыз ойнатылып жатыр.',
    }[phase] || '';
    const wait = requesting || phase === 'saving';
    const handset = host.closest('.iv-call-workspace')?.querySelector('[data-handset-mic]');
    if (handset) {
      handset.hidden = !supported;
      handset.disabled = playing || own || wait;
      handset.dataset.l1Value = recording ? 'finish' : 'record';
      handset.setAttribute('aria-pressed', String(recording));
      handset.querySelector('span').textContent = recording ? 'Жазуды тоқтату' : 'Микрофон';
    }
    host.dataset.voicePhase = phase;
    host.innerHTML = `<div class="case-voice-top"><strong>Дауыстық диалог</strong><span>${part+1} / ${clips.length}</span></div>
      <p class="case-voice-status" role="status">${esc(message || status)}</p>
      <div class="case-voice-controls">
        ${button('play', playing ? 'Кідірту' : phase === 'paused' ? 'Тыңдауды жалғастыру' : 'Репликаны тыңдау', playing ? 'volume' : 'play', !recording, recording || wait)}
        ${supported ? button(recording ? 'finish' : 'record', recording ? 'Жауапты аяқтау' : reply ? 'Қайта жазу' : 'Микрофонмен жауап беру', 'mic', recording, playing || own || wait) : ''}
        ${reply ? button('reply', own ? 'Жауапты кідірту' : 'Жауабымды тыңдау', 'volume', false, recording || wait || playing) : ''}
        ${part < clips.length-1 ? button('next', 'Келесі реплика', 'arrow', false, playing || recording || wait || own) : ''}
        ${button('mute', muted ? 'Дыбысты қосу' : 'Дыбысты өшіру', 'volume', false, requesting || recording || phase === 'saving')}
      </div>
      ${recording ? '<div class="case-mic-live"><span class="case-mic-dot"></span><span id="lab01-mic-time">00:00</span><meter id="lab01-mic-meter" min="0" max="1" value="0" aria-label="Микрофон дыбысының деңгейі"></meter></div>' : ''}
      <details class="case-voice-caption"><summary>Реплика мазмұны · ${clips[part].title}</summary><p>${clips[part].text}</p></details>
      <p class="case-voice-note">${supported ? 'Жауабыңыз осы браузерде уақытша сақталады. Репликалар ретімен ойнатылады.' : 'Бұл браузерде микрофонмен жазу қолжетімсіз. Репликаларды тыңдап, әрекет батырмаларымен жауап бере аласыз.'}</p>`;
  }

  function releaseMicrophone() {
    clearTimeout(timeout);
    clearInterval(counter);
    timeout = 0;
    counter = 0;
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
    source?.disconnect();
    source = null;
    analyser = null;
    levels = null;
    if (graph) {
      void graph.close().catch(() => {});
      graph = null;
    }
  }

  function updateLevel() {
    const time = host?.querySelector('#lab01-mic-time');
    const elapsed = Math.floor((performance.now() - started)/1000);
    if (time) time.textContent = '00:' + String(Math.min(60, elapsed)).padStart(2, '0');
    const meter = host?.querySelector('#lab01-mic-meter');
    if (meter && analyser) {
      analyser.getByteTimeDomainData(levels);
      let sum = 0;
      for (const value of levels) sum += ((value-128)/128)**2;
      meter.value = Math.min(1, Math.sqrt(sum / levels.length)*3);
    }
  }

  function finish() {
    if (recorder?.state === 'recording') {
      phase = 'saving';
      recorder.stop();
      releaseMicrophone();
      render();
    }
  }

  function cancelCapture() {
    generation++;
    if (recorder?.state === 'recording') finish();
    else releaseMicrophone();
    if (phase === 'requesting') phase = 'ready';
  }

  async function record() {
    if (!supported || !active || ['playing','reply','saving','requesting','recording'].includes(phase)) return;
    audio.pause();
    const request = ++generation;
    const thisPart = part;
    phase = 'requesting';
    message = '';
    render();
    let granted;
    try {
      granted = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});
      if (request !== generation || !active) {
        granted.getTracks().forEach(track => track.stop());
        return;
      }
      stream = granted;
      const mimeType = ['audio/webm;codecs=opus','audio/mp4','audio/webm'].find(type => MediaRecorder.isTypeSupported(type));
      const rec = new MediaRecorder(stream, mimeType ? {mimeType} : {});
      const token = ++recordingGeneration;
      const chunks = [];
      recorder = rec;
      rec.addEventListener('dataavailable', event => {if(event.data.size) chunks.push(event.data);});
      rec.addEventListener('stop', () => {
        if (token !== recordingGeneration) return;
        const blob = new Blob(chunks, {type:rec.mimeType || 'audio/webm'});
        if (blob.size) {
          const previous = replies.get(thisPart);
          if (previous) URL.revokeObjectURL(previous);
          replies.set(thisPart, URL.createObjectURL(blob));
          phase = 'review';
          message = '';
        } else {
          phase = 'ready';
          message = 'Жазба бос шықты. Микрофонды тексеріп, қайта көріңіз.';
        }
        recorder = null;
        releaseMicrophone();
        render();
      }, {once:true});
      rec.addEventListener('error', () => {
        cancelCapture();
        message = 'Жауапты жазу сәтсіз болды. Қайта көріңіз.';
        render();
      });
      rec.start();
      phase = 'recording';
      started = performance.now();
      const Context = window.AudioContext || window.webkitAudioContext;
      if (Context) {
        try {
          graph = new Context();
          source = graph.createMediaStreamSource(stream);
          analyser = graph.createAnalyser();
          analyser.fftSize = 256;
          levels = new Uint8Array(analyser.fftSize);
          source.connect(analyser);
          void graph.resume().catch(() => {});
        } catch {
          // Recording remains usable when the level meter is unavailable.
        }
      }
      timeout = setTimeout(finish,60000);
      counter = setInterval(updateLevel,100);
      render();
    } catch (error) {
      granted?.getTracks().forEach(track => track.stop());
      if (request !== generation) return;
      releaseMicrophone();
      phase = 'ready';
      message = error.name === 'NotAllowedError' ? 'Микрофонға рұқсат берілмеді. Браузердегі рұқсатты өзгертіп, қайта қосуға болады.'
        : error.name === 'NotFoundError' ? 'Микрофон табылмады. Құрылғыны қосып, қайта көріңіз.'
        : 'Микрофонды қосу мүмкін болмады. Басқа бағдарламаның қолданып тұрмағанын тексеріңіз.';
      render();
    }
  }

  function playCaller() {
    if (!active || ['recording','requesting','saving','reply'].includes(phase)) return;
    if (phase === 'playing') {
      audio.pause();
      phase = 'paused';
      render();
      return;
    }
    if (phase !== 'paused' || audioKind !== 'caller') {
      audio.src = '/static/assets/labs/call-voice/' + clips[part].file;
      audio.currentTime = 0;
    }
    audioKind = 'caller';
    phase = 'playing';
    message = '';
    audio.muted = muted;
    const playback = ++generation;
    render();
    audio.play().catch(() => {
      if (!active || phase !== 'playing' || playback !== generation) return;
      phase = 'ready';
      message = 'Аудионы ойнату мүмкін болмады. «Репликаны тыңдау» арқылы қайта көріңіз.';
      render();
    });
  }

  audio.addEventListener('ended', () => {
    phase = audioKind === 'reply' ? 'review' : 'ready';
    render();
  });
  audio.addEventListener('error', () => {
    if (!active) return;
    phase = 'ready';
    message = 'Аудио жүктелмеді. Репликаны қайта қосыңыз.';
    render();
  });

  function command(value) {
    if (!active) return;
    if (value === 'play') playCaller();
    if (value === 'record') void record();
    if (value === 'finish') finish();
    if (value === 'next' && part<clips.length-1 && !['playing','recording','requesting','saving','reply'].includes(phase)) {
      part++;
      phase = 'idle';
      message = '';
      playCaller();
    }
    if (value === 'reply' && replies.has(part) && !['playing','recording','requesting','saving'].includes(phase)) {
      if (phase === 'reply') {
        audio.pause();
        phase = 'review';
      } else {
        audio.pause();
        audio.src = replies.get(part);
        audioKind = 'reply';
        audio.muted = false;
        phase = 'reply';
        void audio.play().catch(() => {
          phase = 'review';
          message = 'Жазылған жауапты ойнату мүмкін болмады.';
          render();
        });
      }
      render();
    }
    if (value === 'mute' && !['recording','requesting','saving'].includes(phase)) {
      muted = !muted;
      audio.muted = muted;
      render();
    }
  }

  function setActive(value) {
    if (value === active) return;
    active = value;
    if (!active) {
      audio.pause();
      cancelCapture();
      if (phase === 'playing') phase = 'paused';
      if (phase === 'reply') phase = 'review';
      render();
    } else {
      render();
      if (phase === 'idle') playCaller();
    }
  }

  function reset() {
    audio.pause();
    cancelCapture();
    recordingGeneration++;
    recorder = null;
    for (const url of replies.values()) URL.revokeObjectURL(url);
    replies.clear();
    part = 0;
    phase = 'idle';
    message = '';
  }

  function attach(element) {
    host = element;
    render();
  }

  function dispose() {
    active = false;
    reset();
    audio.removeAttribute('src');
    audio.load();
    host = null;
  }

  return {attach, setActive, command, reset, dispose};
}
