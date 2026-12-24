// Voice: microphone through Python (sounddevice + Gemini transcribe), speech through Gemini TTS.
// The 3D avatars follow the real audio level for lip-sync.
import { api } from './api.js';
import { t, getLang } from './i18n.js';
import { setAllAvatars } from './nova3d.js';

const listeners = new Set();
let state = 'idle';
let audioCtx = null;
let currentSource = null;
let speakToken = 0;
let levelTimer = null;

export const onVoiceState = (fn) => listeners.add(fn);
export const voiceState = () => state;

export function setState(next, extra = {}) {
  state = next;
  setAllAvatars((a) => a.setState(next === 'hearing' ? 'listening' : next));
  for (const fn of listeners) fn(next, extra);
}

function setLevel(v) {
  setAllAvatars((a) => a.setLevel(v));
  for (const fn of listeners) fn(state, { level: v });
}

// ---------- browser microphone (web / phone version) ----------
let micStop = null;

function wavBase64(samples, rate) {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data');
  v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 32767, true);
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function downsample(chunks, from, to = 16000) {
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const all = new Float32Array(total);
  let o = 0;
  for (const c of chunks) { all.set(c, o); o += c.length; }
  if (from === to) return all;
  const ratio = from / to;
  const out = new Float32Array(Math.floor(total / ratio));
  for (let i = 0; i < out.length; i++) {
    const a = Math.floor(i * ratio), b = Math.min(total, Math.floor((i + 1) * ratio));
    let s = 0;
    for (let j = a; j < b; j++) s += all[j];
    out[i] = s / Math.max(1, b - a);
  }
  return out;
}

// Records until the speaker pauses (same rules as the desktop app), then Gemini transcribes it on the server.
async function browserListen() {
  audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') await audioCtx.resume();
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch (e) {
    return { error: t('voice.micDenied') !== 'voice.micDenied' ? t('voice.micDenied') : `Microphone: ${e.message}` };
  }
  const rate = audioCtx.sampleRate;
  const src = audioCtx.createMediaStreamSource(stream);
  const proc = audioCtx.createScriptProcessor(4096, 1, 1);
  const mute = audioCtx.createGain();
  mute.gain.value = 0;
  src.connect(proc); proc.connect(mute); mute.connect(audioCtx.destination);
  const blockSec = 4096 / rate;
  return new Promise((resolve) => {
    let chunks = [], started = false, silent = 0, waited = 0, total = 0, threshold = 0.012;
    const noise = [];
    const finish = async (cancel) => {
      proc.onaudioprocess = null;
      try { src.disconnect(); proc.disconnect(); mute.disconnect(); } catch { /* ignore */ }
      stream.getTracks().forEach((tr) => tr.stop());
      micStop = null;
      setLevel(0);
      if (cancel) return resolve({ cancelled: true });
      if (!started) return resolve({ text: '', silence: true });
      setState('thinking');
      try { resolve(await api('voice_transcribe', wavBase64(downsample(chunks, rate), 16000), getLang())); }
      catch (e) { resolve({ error: e.message }); }
    };
    micStop = () => finish(true);
    proc.onaudioprocess = (ev) => {
      const data = new Float32Array(ev.inputBuffer.getChannelData(0));
      let sum = 0;
      for (const x of data) sum += x * x;
      const rms = Math.sqrt(sum / data.length);
      total += blockSec;
      setLevel(Math.min(1, rms * 12 * 4));
      chunks.push(data);
      if (noise.length < 3) { noise.push(rms); threshold = Math.max(0.012, (noise.reduce((a, b) => a + b, 0) / noise.length) * 2.8); return; }
      if (rms > threshold) {
        if (!started) { started = true; setState('hearing'); chunks = chunks.slice(-3); }
        silent = 0;
      } else if (started) {
        silent += blockSec;
        if (silent > 1.2) return finish(false);
      } else {
        waited += blockSec;
        chunks = chunks.slice(-3);
        if (waited > 7) return finish(false);
      }
      if (total > 15) finish(false);
    };
  });
}

// ---------- listening ----------
export async function listen() {
  if (window.NOVA_CLOUD) {
    if (['listening', 'hearing', 'thinking'].includes(state)) { micStop?.(); return { cancelled: true }; }
    stopSpeaking();
    setState('listening');
    try { return await browserListen(); }
    finally { setLevel(0); if (['listening', 'hearing', 'thinking'].includes(state)) setState('idle'); }
  }
  if (['listening', 'hearing', 'thinking'].includes(state)) { await api('voice_stop').catch(() => {}); return { cancelled: true }; }
  stopSpeaking();
  setState('listening');
  clearInterval(levelTimer);
  levelTimer = setInterval(async () => {
    try {
      const s = await api('voice_status');
      if (s.state === 'hearing' && state === 'listening') setState('hearing');
      if (s.state === 'thinking' && state !== 'thinking') setState('thinking');
      setLevel(Math.min(1, (s.level || 0) * 4));
    } catch { /* ignore */ }
  }, 120);
  try {
    const res = await api('voice_listen', getLang());
    return res;
  } catch (e) {
    return { error: e.message };
  } finally {
    clearInterval(levelTimer);
    setLevel(0);
    if (['listening', 'hearing', 'thinking'].includes(state)) setState('idle');
  }
}

// ---------- speaking ----------
export function stopSpeaking() {
  speakToken++;
  try { currentSource?.stop(); } catch { /* ignore */ }
  currentSource = null;
  window.speechSynthesis?.cancel();
  if (state === 'speaking') setState('idle');
}

export async function speak(text, voice) {
  const clean = String(text || '').trim();
  if (!clean) return;
  stopSpeaking();
  const token = ++speakToken;
  setState('speaking');
  try {
    const res = await api('voice_speak', clean.slice(0, 1200), voice || null);
    if (token !== speakToken) return;
    if (res?.audio) { await playWav(res.audio, token); return; }
    await browserSpeak(clean, token);
  } catch {
    if (token === speakToken) await browserSpeak(clean, token);
  } finally {
    if (token === speakToken && state === 'speaking') setState('idle');
  }
}

async function playWav(b64, token) {
  audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') await audioCtx.resume();
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const buffer = await audioCtx.decodeAudioData(bytes.buffer);
  if (token !== speakToken) return;
  const src = audioCtx.createBufferSource();
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 512;
  src.buffer = buffer;
  src.connect(analyser);
  analyser.connect(audioCtx.destination);
  currentSource = src;
  const data = new Uint8Array(analyser.fftSize);
  let raf = 0;
  const loop = () => {
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (const v of data) { const d = (v - 128) / 128; sum += d * d; }
    setLevel(Math.min(1, Math.sqrt(sum / data.length) * 5));
    raf = requestAnimationFrame(loop);
  };
  await new Promise((resolve) => {
    src.onended = resolve;
    src.start();
    loop();
  });
  cancelAnimationFrame(raf);
  setLevel(0);
}

function browserSpeak(text, token) {
  return new Promise((resolve) => {
    const synth = window.speechSynthesis;
    if (!synth) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = t('lang.speech');
    u.rate = 0.98;
    let pulse = setInterval(() => setLevel(0.2 + Math.random() * 0.5), 110);
    u.onend = u.onerror = () => { clearInterval(pulse); setLevel(0); resolve(); };
    if (token !== speakToken) { clearInterval(pulse); return resolve(); }
    synth.speak(u);
  });
}
