// Reuse the student's local ringtone for incoming calls and playback on demand.
export function createLabRingtone(onChange) {
  const audio = new Audio('/static/assets/labs/iphone-11-pro.mp3');
  audio.preload = 'none';
  audio.volume = .48;
  let state = 'idle';
  let generation = 0;

  function update(next) {
    state = next;
    onChange();
  }

  function stop() {
    generation++;
    audio.pause();
    if (audio.readyState) audio.currentTime = 0;
    if (state !== 'idle') update('idle');
  }

  function play(loop) {
    if (state === 'loading' || state === 'playing') return;
    audio.loop = loop;
    if (audio.error) audio.load();
    const attempt = ++generation;
    update('loading');
    audio.play().then(() => {
      if (attempt === generation) update('playing');
    }).catch(error => {
      if (attempt === generation) update(error.name === 'NotAllowedError' ? 'blocked' : 'error');
    });
  }

  function set(shouldPlay) {
    if (!shouldPlay) stop();
    else if (state === 'idle') play(true);
  }

  audio.addEventListener('ended', stop);
  audio.addEventListener('error', () => {
    if (state === 'loading' || state === 'playing') update('error');
  });

  return {set, stop, play, get state() {return state;}, available: Boolean(audio.canPlayType('audio/mpeg'))};
}

