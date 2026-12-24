class ColonyAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private droneGain: GainNode | null = null;
  private roverOsc: OscillatorNode | null = null;
  private roverGain: GainNode | null = null;
  private thrusterGain: GainNode | null = null;
  private muted = true;
  private initialized = false;

  private ensureInit() {
    if (this.initialized) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.35;
    this.masterGain.connect(this.ctx.destination);

    // 1. Martian wind noise buffer
    const bufferSize = this.ctx.sampleRate * 3;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 2.4;
    }

    const windSource = this.ctx.createBufferSource();
    windSource.buffer = noiseBuffer;
    windSource.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 320;
    this.windFilter.Q.value = 1.6;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.09;

    windSource.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    windSource.start();

    // 2. Ambient deep sci-fi habitat drone
    const padOsc1 = this.ctx.createOscillator();
    const padOsc2 = this.ctx.createOscillator();
    padOsc1.type = 'sine';
    padOsc2.type = 'triangle';
    padOsc1.frequency.value = 55;
    padOsc2.frequency.value = 82.4;

    const padFilter = this.ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 180;

    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.06;

    padOsc1.connect(padFilter);
    padOsc2.connect(padFilter);
    padFilter.connect(this.droneGain);
    this.droneGain.connect(this.masterGain);
    padOsc1.start();
    padOsc2.start();

    // 3. Rover electric drive hum
    this.roverOsc = this.ctx.createOscillator();
    this.roverOsc.type = 'sawtooth';
    this.roverOsc.frequency.value = 65;

    const roverFilter = this.ctx.createBiquadFilter();
    roverFilter.type = 'lowpass';
    roverFilter.frequency.value = 260;

    this.roverGain = this.ctx.createGain();
    this.roverGain.gain.value = 0;

    this.roverOsc.connect(roverFilter);
    roverFilter.connect(this.roverGain);
    this.roverGain.connect(this.masterGain);
    this.roverOsc.start();

    // 4. Spacecraft thruster rumble
    const thrustSrc = this.ctx.createBufferSource();
    thrustSrc.buffer = noiseBuffer;
    thrustSrc.loop = true;

    const thrustFilter = this.ctx.createBiquadFilter();
    thrustFilter.type = 'lowpass';
    thrustFilter.frequency.value = 160;

    this.thrusterGain = this.ctx.createGain();
    this.thrusterGain.gain.value = 0;

    thrustSrc.connect(thrustFilter);
    thrustFilter.connect(this.thrusterGain);
    this.thrusterGain.connect(this.masterGain);
    thrustSrc.start();

    this.initialized = true;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (!muted) {
      this.ensureInit();
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.35, this.ctx.currentTime, 0.12);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateAtmosphere(isStorm: boolean, isInside: boolean) {
    if (!this.ctx || !this.windGain || !this.windFilter || !this.droneGain) return;
    const t = this.ctx.currentTime;
    const windLevel = isInside ? 0.02 : isStorm ? 0.38 : 0.09;
    const windFreq = isInside ? 180 : isStorm ? 560 : 310;
    this.windGain.gain.setTargetAtTime(windLevel, t, 0.35);
    this.windFilter.frequency.setTargetAtTime(windFreq, t, 0.35);
    this.droneGain.gain.setTargetAtTime(isInside ? 0.1 : 0.055, t, 0.3);
  }

  public updateRoverSpeed(speedMps: number, drivingActive: boolean) {
    if (!this.ctx || !this.roverOsc || !this.roverGain) return;
    const t = this.ctx.currentTime;
    const absSpd = Math.abs(speedMps);
    const active = drivingActive && absSpd > 0.2;
    this.roverOsc.frequency.setTargetAtTime(60 + absSpd * 14, t, 0.08);
    this.roverGain.gain.setTargetAtTime(active ? Math.min(0.11, absSpd * 0.01) : 0, t, 0.1);
  }

  public updateThruster(intensity: number) {
    if (!this.ctx || !this.thrusterGain) return;
    this.thrusterGain.gain.setTargetAtTime(intensity * 0.45, this.ctx.currentTime, 0.15);
  }

  public playUiClick(pitch = 680) {
    if (this.muted) return;
    this.ensureInit();
    if (!this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') void this.ctx.resume();

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.45, now + 0.07);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playAirlockCycle() {
    if (this.muted) return;
    this.ensureInit();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.25);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }
}

export const audioEngine = new ColonyAudioEngine();
