// The microphone as raw 16 kHz, 16-bit samples - what the streaming speech
// model on the Pulse path reads (listen.ts). It cannot read the browser's own
// compressed recording, so the audio is taken here, in step with the audio
// itself, brought down from whatever rate the microphone runs at (usually
// 48 kHz) by averaging each run of samples, and posted every 100ms as one
// chunk: 1600 samples, 3200 bytes. listen.ts decides whether a chunk is sent
// at all - only while somebody is speaking (voice.ts).
const OUT_RATE = 16000;
const CHUNK = 1600;

class PcmCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.step = sampleRate / OUT_RATE;
    this.sum = 0;
    this.count = 0;
    this.taken = 0;
    this.out = new Int16Array(CHUNK);
    this.at = 0;
  }

  process(inputs) {
    const input = inputs[0] && inputs[0][0];
    if (!input) return true;
    for (let i = 0; i < input.length; i += 1) {
      this.sum += input[i];
      this.count += 1;
      this.taken += 1;
      if (this.taken < this.step) continue;
      this.taken -= this.step;
      const s = Math.max(-1, Math.min(1, this.sum / this.count));
      this.out[this.at] = s < 0 ? s * 0x8000 : s * 0x7fff;
      this.at += 1;
      this.sum = 0;
      this.count = 0;
      if (this.at === CHUNK) {
        this.port.postMessage(this.out.buffer, [this.out.buffer]);
        this.out = new Int16Array(CHUNK);
        this.at = 0;
      }
    }
    return true;
  }
}

registerProcessor('pcm-capture', PcmCapture);
