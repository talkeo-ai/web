/**
 * Hands the microphone's samples to the page as they are captured.
 *
 * A dictation is sent as raw PCM while the person is still talking, so there
 * is no file to record and nothing for a `MediaRecorder` to do: its chunks are
 * a container format, and the service wants the samples. The audio thread
 * collects them here and posts them out a few times a second.
 *
 * Mono: only the first channel is read.
 *
 * Plain JavaScript and in `public/` because a worklet is fetched by URL and
 * compiled in its own scope, not bundled.
 *
 * ⚠ Not a module: `addModule` evaluates this in the audio worklet global scope,
 * which has no imports and no `window`.
 */

/** About 85 ms at 48 kHz: often enough to feel live, seldom enough to be cheap. */
const CHUNK_FRAMES = 4096;

class PcmCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.chunk = new Float32Array(CHUNK_FRAMES);
    this.filled = 0;
  }

  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (!channel) return true;
    let read = 0;
    while (read < channel.length) {
      const take = Math.min(channel.length - read, CHUNK_FRAMES - this.filled);
      this.chunk.set(channel.subarray(read, read + take), this.filled);
      this.filled += take;
      read += take;
      if (this.filled === CHUNK_FRAMES) {
        this.port.postMessage(this.chunk, [this.chunk.buffer]);
        this.chunk = new Float32Array(CHUNK_FRAMES);
        this.filled = 0;
      }
    }
    return true;
  }
}

registerProcessor("pcm-capture", PcmCapture);
