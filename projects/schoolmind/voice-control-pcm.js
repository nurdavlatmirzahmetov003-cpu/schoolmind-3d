class SchoolMindMicrophone extends AudioWorkletProcessor {
  constructor() {
    super();
    this.length = Math.round(sampleRate * .04);
    this.samples = new Float32Array(this.length);
    this.used = 0;
  }

  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    for (const sample of channel) {
      this.samples[this.used++] = sample;
      if (this.used === this.length) {
        let energy = 0;
        for (const value of this.samples) energy += value * value;
        const rms = Math.sqrt(energy / this.length);
        this.port.postMessage({ rms, samples: this.samples }, [this.samples.buffer]);
        this.samples = new Float32Array(this.length);
        this.used = 0;
      }
    }
    return true;
  }
}

registerProcessor('schoolmind-microphone', SchoolMindMicrophone);

