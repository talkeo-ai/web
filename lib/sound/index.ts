"use client";

/**
 * The interface's sounds.
 *
 * A component never names a file. It says what happened (`playSound(
 * "onboarding.start")`) and the two tables below decide what that sounds
 * like: `EVENTS` maps what happened to a sound, `SOUNDS` maps a sound to its
 * file. So two events can share a sound, and a sound can be swapped for the
 * whole app in one line.
 *
 * Adding one: the file in `public/sounds/` (made the way its README says, so
 * it matches the others in format and level), a line in `SOUNDS`, and a line
 * in `EVENTS` per place that uses it.
 *
 * Each sound is one element, reused. Building a new `Audio` per press leaks a
 * decoder per tap, and on a fast list the garbage outruns the collector.
 */

const SOUNDS = {
  select: "/sounds/select.wav",
  snap: "/sounds/snap.wav",
  tick: "/sounds/tick.wav",
  press: "/sounds/press.wav",
  start: "/sounds/start.wav",
  next: "/sounds/next.wav",
  swipe: "/sounds/swipe.wav",
} as const;

const EVENTS = {
  "option.select": "select",
  "option.deselect": "tick",
  "option.check": "snap",
  "option.uncheck": "tick",
  "onboarding.start": "start",
  "question.next": "next",
  "question.back": "press",
  "card.swipe": "swipe",
} as const satisfies Record<string, keyof typeof SOUNDS>;

export type SoundEvent = keyof typeof EVENTS;
type SoundName = keyof typeof SOUNDS;

/**
 * Sounds heard many times in a row, and how far each playing may sit from
 * the file's own speed. The same sample thirty times over is heard as a
 * machine repeating itself; a few percent either way, pitch and all, and it
 * is heard as the same gesture made thirty times. Little, because the card's
 * sound has a note in it and a note that wanders is heard as out of tune.
 */
const VARIED: Partial<Record<SoundName, number>> = { swipe: 0.025 };

const MUTED_STORAGE_KEY = "talkeo:sounds-muted";

const elements = new Map<SoundName, HTMLAudioElement>();
const listeners = new Set<() => void>();
let muted: boolean | null = null;

function elementFor(name: SoundName): HTMLAudioElement | null {
  if (typeof Audio === "undefined") return null;

  let element = elements.get(name);
  if (!element) {
    element = new Audio(SOUNDS[name]);
    element.preload = "auto";
    elements.set(name, element);
  }
  return element;
}

/**
 * Whether the visitor turned the sounds off. Remembered on this device.
 *
 * Reading the store throws under some privacy settings; then the sounds are
 * simply on, and the choice lasts for the visit.
 */
export function soundsMuted(): boolean {
  if (muted === null) {
    try {
      muted = localStorage.getItem(MUTED_STORAGE_KEY) === "1";
    } catch {
      muted = false;
    }
  }
  return muted;
}

export function setSoundsMuted(next: boolean): void {
  muted = next;
  try {
    if (next) localStorage.setItem(MUTED_STORAGE_KEY, "1");
    else localStorage.removeItem(MUTED_STORAGE_KEY);
  } catch {
    // Kept for the visit only.
  }
  if (next) for (const element of elements.values()) element.pause();
  for (const listener of listeners) listener();
}

/** For `useSyncExternalStore`, so a control can show the setting. */
export function subscribeSoundsMuted(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Plays the sound of something that happened, if the visitor has sounds on
 * and the browser lets it.
 *
 * These fire on a press, which is the gesture autoplay policy asks for, so a
 * rejection means the visitor has muted the tab or the file is missing —
 * neither is worth interrupting the interaction over.
 */
export function playSound(event: SoundEvent): void {
  if (soundsMuted()) return;

  const name = EVENTS[event];
  const element = elementFor(name);
  if (!element) return;

  // Rewound rather than restarted: a second press during the first must be
  // heard, and an element already playing ignores `play()`.
  element.currentTime = 0;

  const spread = VARIED[name];
  if (spread) {
    element.preservesPitch = false;
    element.playbackRate = 1 + (Math.random() * 2 - 1) * spread;
  }

  // `play()` reports refusal two ways — a rejected promise, or a throw where
  // playback is not implemented at all — and neither is worth interrupting an
  // interaction over.
  try {
    void element.play()?.catch(() => {});
  } catch {
    // Nothing to hear here.
  }
}

/**
 * Fetches the files before the first press, so the first one is not silent or
 * late. With no argument, all of them; a screen can ask for only its own.
 */
export function preloadSounds(...events: SoundEvent[]): void {
  if (soundsMuted()) return;

  const names = events.length
    ? events.map((event) => EVENTS[event])
    : (Object.keys(SOUNDS) as SoundName[]);
  for (const name of new Set(names)) {
    const element = elementFor(name);
    // An element that already has data is left alone: `load()` would drop it.
    if (element && element.readyState === 0) element.load();
  }
}
