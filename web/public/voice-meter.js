// The microphone's two levels, measured in step with the audio itself - see
// src/lib/voice.ts and meter() in src/lib/listen.ts. Input 0 is the whole
// microphone, input 1 the same signal through a 300-3400 Hz band. One frame
// is posted every 20ms. An AudioWorklet rather than a timer because a browser
// slows a background tab's timers to once a second, and somebody who starts
// talking with another tab in front must still be heard from their first word.
class VoiceMeter extends AudioWorkletProcessor {
  constructor() {
    super();
    this.full = 0;
    this.band = 0;
    this.count = 0;
    this.size = Math.round(sampleRate / 50);
  }

  process(inputs) {
    const full = inputs[0] && inputs[0][0];
    const band = inputs[1] && inputs[1][0];
    if (full) {
      for (let i = 0; i < full.length; i += 1) this.full += full[i] * full[i];
      if (band) for (let i = 0; i < band.length; i += 1) this.band += band[i] * band[i];
      this.count += full.length;
    }
    if (this.count >= this.size) {
      this.port.postMessage({
        rms: Math.sqrt(this.full / this.count),
        band: Math.sqrt(this.band / this.count),
        ms: (this.count / sampleRate) * 1000,
      });
      this.full = 0;
      this.band = 0;
      this.count = 0;
    }
    return true;
  }
}

registerProcessor('voice-meter', VoiceMeter);
