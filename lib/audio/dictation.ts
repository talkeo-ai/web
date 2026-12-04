/**
 * Dictating a short answer: the microphone out, the words back as they are
 * heard.
 *
 * Not a call. A call is a conversation held open with a room that decides
 * whose turn it is; this is one sentence said into a field, and it ends when
 * the person stops it or stops talking. The samples go out raw over a socket
 * as they are captured, and the text comes back over the same one.
 *
 * ⚠ `startDictation` has to be called from the handler of the press that asks
 * for it, with nothing awaited before it: the first thing it does is ask for
 * the microphone, and a browser only shows that prompt to a gesture.
 */

/** The rate the samples are sent at. What the microphone gives is brought down to it. */
export const DICTATION_RATE = 16_000;

/** Why there is no dictation. `refused` is the person or the browser saying no. */
export type DictationFailure = "refused" | "no microphone" | "unavailable";

export type Heard = {
  /** What will not change any more. */
  settled: string;
  /** What is being heard right now, and may still be replaced. */
  guess: string;
};

export type DictationEvents = {
  /** Every time what was heard changes. */
  onHeard: (heard: Heard) => void;
  /** It is over, with everything that was heard. Called once. */
  onEnd: (text: string, failure?: DictationFailure) => void;
};

export type Dictation = {
  /** The person is done: what is still on its way arrives, then `onEnd`. */
  stop: () => void;
  /** Dropped where it stands. Nothing more is reported. */
  cancel: () => void;
  /** How loud the microphone is right now, 0 to 1. */
  level: () => number;
};

/** One message from the service folded into what was heard so far. */
export function hear(heard: Heard, message: unknown): Heard {
  if (typeof message !== "object" || message === null) return heard;
  const { type, delta, is_final } = message as Record<string, unknown>;
  if (type !== "transcript" || typeof delta !== "string") return heard;
  return is_final === true
    ? { settled: heard.settled + delta, guess: "" }
    : { settled: heard.settled, guess: delta };
}

/** What a field shows for it: one line, the way somebody would have typed it. */
export function textOf(heard: Heard): string {
  return (heard.settled + heard.guess).replace(/\s+/g, " ").trim();
}

/**
 * The microphone's samples as the service takes them: 16-bit, at
 * `DICTATION_RATE`. Brought down by averaging each stretch of input that one
 * output sample covers, which is enough for speech and keeps a hiss above the
 * new rate from folding into the voice.
 */
export function toPcm16(samples: Float32Array, fromRate: number): Int16Array {
  const step = fromRate / DICTATION_RATE;
  if (step <= 1) {
    const out = new Int16Array(samples.length);
    for (let i = 0; i < samples.length; i += 1) out[i] = int16(samples[i]!);
    return out;
  }
  const out = new Int16Array(Math.floor(samples.length / step));
  for (let i = 0; i < out.length; i += 1) {
    const from = Math.floor(i * step);
    const to = Math.min(samples.length, Math.max(from + 1, Math.floor((i + 1) * step)));
    let sum = 0;
    for (let at = from; at < to; at += 1) sum += samples[at]!;
    out[i] = int16(sum / (to - from));
  }
  return out;
}

function int16(sample: number): number {
  const clipped = Math.max(-1, Math.min(1, sample));
  return Math.round(clipped < 0 ? clipped * 0x8000 : clipped * 0x7fff);
}

/** How loud a stretch of samples is, 0 to 1, on a curve that makes speech fill it. */
export function loudness(samples: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) sum += samples[i]! * samples[i]!;
  const rms = Math.sqrt(sum / Math.max(1, samples.length));
  return Math.min(1, Math.sqrt(rms) * 1.8);
}

export async function startDictation(url: string, events: DictationEvents): Promise<Dictation> {
  let heard: Heard = { settled: "", guess: "" };
  let level = 0;
  let over = false;
  let stream: MediaStream | null = null;
  let context: AudioContext | null = null;
  let socket: WebSocket | null = null;
  let quiet: ReturnType<typeof setTimeout> | undefined;

  const release = () => {
    stream?.getTracks().forEach((track) => track.stop());
    void context?.close().catch(() => {});
    stream = null;
    context = null;
    level = 0;
  };
  const end = (failure?: DictationFailure) => {
    if (over) return;
    over = true;
    clearTimeout(quiet);
    release();
    if (socket && socket.readyState <= WebSocket.OPEN) socket.close();
    events.onEnd(textOf(heard), failure);
  };
  const failed: Dictation = { stop: () => {}, cancel: () => {}, level: () => 0 };

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    end(name === "NotAllowedError" || name === "SecurityError" ? "refused" : "no microphone");
    return failed;
  }

  try {
    context = new AudioContext();
    await context.audioWorklet.addModule("/pcm-capture.worklet.js");
  } catch {
    end("unavailable");
    return failed;
  }
  if (over || !context || !stream) return failed;

  const rate = context.sampleRate;
  const capture = new AudioWorkletNode(context, "pcm-capture");
  // Samples captured before the socket opens are kept and sent first: the
  // first word is usually said while it is still opening.
  const waiting: ArrayBuffer[] = [];
  const opened = new WebSocket(url);
  socket = opened;
  opened.binaryType = "arraybuffer";

  capture.port.onmessage = (event: MessageEvent<Float32Array>) => {
    if (over) return;
    level = loudness(event.data);
    const frame = toPcm16(event.data, rate).buffer as ArrayBuffer;
    if (opened.readyState === WebSocket.OPEN) opened.send(frame);
    else if (opened.readyState === WebSocket.CONNECTING) waiting.push(frame);
  };
  context.createMediaStreamSource(stream).connect(capture);
  // A node nothing listens to is not run by every browser. Its output is
  // silence, so wiring it through costs nothing and is heard by nobody.
  capture.connect(context.destination);

  opened.onopen = () => {
    opened.send(JSON.stringify({ type: "start", sample_rate: DICTATION_RATE }));
    for (const frame of waiting.splice(0)) opened.send(frame);
  };
  opened.onmessage = (event: MessageEvent<unknown>) => {
    if (over || typeof event.data !== "string") return;
    let message: unknown;
    try {
      message = JSON.parse(event.data);
    } catch {
      return;
    }
    const type = (message as { type?: unknown } | null)?.type;
    if (type === "done") return end();
    if (type === "dictation_error") return end("unavailable");
    const next = hear(heard, message);
    if (next !== heard) {
      const before = textOf(heard);
      heard = next;
      events.onHeard(heard);
      if (textOf(heard) !== before) stopAfter(QUIET_MS);
    }
  };
  // Closed without having said it was done: whatever was heard is kept, and
  // with nothing heard it is a dictation that could not be had.
  opened.onclose = () => end(textOf(heard) ? undefined : "unavailable");
  opened.onerror = () => end(textOf(heard) ? undefined : "unavailable");

  let stopping = false;
  const stop = () => {
    clearTimeout(quiet);
    if (over || stopping) return;
    stopping = true;
    // The microphone goes off at once, which is what the person asked for;
    // the socket stays for the words still on their way.
    release();
    if (opened.readyState === WebSocket.OPEN) opened.send(JSON.stringify({ type: "stop" }));
    else end();
    setTimeout(() => end(), STOP_GRACE_MS);
  };
  // What ends it without a press is the words themselves: none new for a
  // while. Not how loud the room is, which says nothing in a noisy one.
  const stopAfter = (ms: number) => {
    clearTimeout(quiet);
    if (!over && !stopping) quiet = setTimeout(stop, ms);
  };
  stopAfter(NOTHING_MS);

  return {
    stop,
    cancel: () => {
      clearTimeout(quiet);
      if (over) return;
      over = true;
      release();
      opened.close();
    },
    level: () => level,
  };
}

/** How long after the last new word the microphone goes off by itself. */
const QUIET_MS = 2_200;
/** How long it stays open for somebody who has not said anything yet. */
const NOTHING_MS = 10_000;

/** How long the last words are waited for once the microphone is off. */
const STOP_GRACE_MS = 6_000;
