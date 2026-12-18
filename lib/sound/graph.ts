/**
 * The audio graph the played-by-hand sounds share (`throw.ts`, `dial.ts`):
 * one context, so the gesture that woke it for one has woken it for all, and
 * each recording fetched and decoded once.
 */

let context: AudioContext | null = null;
const loading = new Map<string, Promise<AudioBuffer | null>>();
const decoded = new Map<string, AudioBuffer>();

export function graph(): AudioContext | null {
  if (typeof AudioContext === "undefined") return null;
  context ??= new AudioContext();
  return context;
}

// A browser keeps the graph asleep until the page is pressed. Any press or
// key wakes it, not only the ones that make a sound: the dial's sounds come
// with no press of their own, and may be the first the page plays.
if (typeof window !== "undefined") {
  const wake = () => void graph()?.resume().catch(() => {});
  window.addEventListener("pointerdown", wake, { capture: true, passive: true });
  window.addEventListener("keydown", wake, { capture: true, passive: true });
}

/** Fetches and decodes a recording, once. A failure is asked for again the next time. */
export function recording(file: string): Promise<AudioBuffer | null> | null {
  const at = graph();
  if (!at) return null;
  let asked = loading.get(file);
  if (!asked) {
    asked = fetch(file)
      .then((response) => response.arrayBuffer())
      .then((bytes) => at.decodeAudioData(bytes))
      .then((buffer) => {
        decoded.set(file, buffer);
        return buffer;
      })
      .catch(() => {
        loading.delete(file);
        return null;
      });
    loading.set(file, asked);
  }
  return asked;
}

/** A recording if it is ready this instant, for a sound that is not worth playing late. */
export function ready(file: string): AudioBuffer | null {
  return decoded.get(file) ?? null;
}
