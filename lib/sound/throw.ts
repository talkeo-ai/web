import { soundsMuted } from "./index";

/**
 * How a thrown card sounds. One recording (`swipe.wav`), never played the same
 * way twice and never changed for the sake of changing: what differs from one
 * card to the next is what the hand did.
 *
 * - **How hard it was thrown.** A slow drag let go past the line is the
 *   recording as it is: full and unhurried. A flick is the same sound played
 *   faster, so shorter and higher, with its top lifted and a little louder,
 *   the way anything thrown harder sounds.
 * - **Which way.** The sound sits slightly to the side the card went, and in
 *   the middle for a card put down instead of thrown. Not a different sound
 *   for yes and for no: that would be the screen grading the answer.
 * - **How fast they are going.** Cards answered in a run are each a little
 *   quieter and tighter than the one that opens the run, so thirty in a row
 *   do not add up to noise.
 * - **Nothing at all.** A few percent of speed and level either way, so two
 *   throws that were the same to the hand are still two sounds to the ear.
 */

/** Where a card goes: to a side, or down when it is put away without one. */
export type Way = "left" | "right" | "down";

export type Throw = {
  side: Way;
  /** px/ms as the card was let go; absent for a button or a key. */
  speed?: number;
  /** How long since the card before this one, or null for the first. */
  sinceLastMs: number | null;
};

export type Voicing = {
  /** Playback speed, pitch and all. */
  rate: number;
  /** Lift of everything above ~1.2 kHz, in dB. */
  brightDb: number;
  gainDb: number;
  /** -1 left to 1 right. */
  pan: number;
};

const SLOW = 0.3;
const FAST = 2.2;
/** A button has no hand behind it: a throw of middling strength. */
const PRESSED = 0.3;
/** Closer together than this and the cards are a run. */
const RUN_MS = 550;

/** `random` gives numbers in [0, 1), like `Math.random`. */
export function voicing(thrown: Throw, random: () => number = Math.random): Voicing {
  const hard =
    thrown.speed === undefined
      ? PRESSED
      : Math.min(1, Math.max(0, (thrown.speed - SLOW) / (FAST - SLOW)));
  const inRun = thrown.sinceLastMs !== null && thrown.sinceLastMs < RUN_MS;
  const spread = (amount: number) => (random() * 2 - 1) * amount;

  return {
    rate: 1 + 0.22 * hard + (inRun ? 0.04 : 0) + spread(0.02),
    brightDb: 1 + 6 * hard,
    gainDb: -1.5 + 2.5 * hard - (inRun ? 2.5 : 0) + spread(0.7),
    pan: thrown.side === "down" ? 0 : thrown.side === "left" ? -0.22 : 0.22,
  };
}

const FILE = "/sounds/swipe.wav";
const BRIGHT_FROM_HZ = 1200;

// Through the audio graph and not an <audio> element, which is what the other
// sounds use: an element cannot be made brighter or put to a side, and a
// phone ignores its volume.
let context: AudioContext | null = null;
let recording: Promise<AudioBuffer | null> | null = null;
let lastAt: number | null = null;

function load(): Promise<AudioBuffer | null> | null {
  if (typeof AudioContext === "undefined") return null;
  context ??= new AudioContext();
  const graph = context;
  recording ??= fetch(FILE)
    .then((response) => response.arrayBuffer())
    .then((bytes) => graph.decodeAudioData(bytes))
    .catch(() => {
      // Asked for again on the next throw.
      recording = null;
      return null;
    });
  return recording;
}

/** Fetches the recording before the first card, so the first throw is not silent. */
export function preloadThrow(): void {
  if (!soundsMuted()) void load();
}

/**
 * Plays a card being thrown, if the visitor has sounds on. A throw is the
 * gesture a browser asks for before it lets a page make a sound.
 */
export function playThrow(side: Way, speed?: number): void {
  const now = performance.now();
  const sinceLastMs = lastAt === null ? null : now - lastAt;
  lastAt = now;
  if (soundsMuted()) return;

  const how = voicing({ side, speed, sinceLastMs });
  const loaded = load();
  // Woken here, inside the gesture: a phone refuses it a moment later.
  void context?.resume().catch(() => {});
  void loaded?.then((buffer) => {
    if (!buffer || !context) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = how.rate;
    const bright = context.createBiquadFilter();
    bright.type = "highshelf";
    bright.frequency.value = BRIGHT_FROM_HZ;
    bright.gain.value = how.brightDb;
    const level = context.createGain();
    level.gain.value = 10 ** (how.gainDb / 20);
    const place = context.createStereoPanner();
    place.pan.value = how.pan;
    source.connect(bright).connect(level).connect(place).connect(context.destination);
    source.start();
  });
}
