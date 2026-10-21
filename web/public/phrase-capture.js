// The microphone, for the phrase-by-phrase speech model (src/lib/listen.ts,
// src/lib/phrases.ts). One worklet does both jobs so they cannot drift apart:
//  - the audio, brought down to 16 kHz 16-bit mono from whatever rate the
//    microphone runs at (usually 48 kHz) by averaging each run of samples,
//    in chunks of 100ms (1600 samples, 3200 bytes);
//  - the two levels voice.ts decides "is somebody speaking" from, every 20ms:
//    the whole signal (input 0) and the 300-3400 Hz band (input 1).
// Each 100ms it posts { pcm, frames } where frames is [rms, band, ms, ...].
// It runs on the audio thread, so a backgrounded tab keeps time.
const OUT_RATE = 16000;
const CHUNK = 1600;

class PhraseCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.step = sampleRate / OUT_RATE;
    this.sum = 0;
    this.count = 0;
    this.taken = 0;
    this.out = new Int16Array(CHUNK);
    this.at = 0;
    this.frameSize = Math.round(sampleRate / 50);
    this.full = 0;
    this.band = 0;
    this.seen = 0;
    this.frames = [];
  }

  process(inputs) {
    const input = inputs[0] && inputs[0][0];
    const band = inputs[1] && inputs[1][0];
    if (!input) return true;
    for (let i = 0; i < input.length; i += 1) {
      const x = input[i];
      // The levels, every 20ms.
      this.full += x * x;
      if (band) this.band += band[i] * band[i];
      this.seen += 1;
      if (this.seen >= this.frameSize) {
        this.frames.push(Math.sqrt(this.full / this.seen), Math.sqrt(this.band / this.seen), (this.seen / sampleRate) * 1000);
        this.full = 0;
        this.band = 0;
        this.seen = 0;
      }
      // The audio. A microphone slower than 16 kHz (a headset in call mode
      // runs at 8) gives more than one output per input sample.
      this.sum += x;
      this.count += 1;
      this.taken += 1;
      let emitted = false;
      while (this.taken >= this.step) {
        this.taken -= this.step;
        this.emit(this.sum / this.count);
        emitted = true;
      }
      if (emitted) {
        this.sum = 0;
        this.count = 0;
      }
    }
    return true;
  }

  emit(level) {
    const s = Math.max(-1, Math.min(1, level));
    this.out[this.at] = s < 0 ? s * 0x8000 : s * 0x7fff;
    this.at += 1;
    if (this.at === CHUNK) {
      const frames = new Float32Array(this.frames);
      this.frames = [];
      this.port.postMessage({ pcm: this.out.buffer, frames: frames.buffer }, [this.out.buffer, frames.buffer]);
      this.out = new Int16Array(CHUNK);
      this.at = 0;
    }
  }
}

registerProcessor('phrase-capture', PhraseCapture);
