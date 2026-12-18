import { graph, ready, recording } from "./graph";
import { soundsMuted } from "./index";

/**
 * How the level being worked out sounds, from the dial to the level's own
 * card: one phrase in one material, wood.
 *
 * - **The needle looking.** Each time it goes for a level there is a breath
 *   of air as it travels and a small wooden knock as it lands (`seek.wav`).
 *   The knock is higher the further up the level, and sits to the side the
 *   needle points. The first is the loudest, each one after is quieter, and
 *   after a few there are none: a long wait is not a metronome.
 * - **The climb.** The same knock for each level passed on the way to
 *   theirs, a tone higher each time, so it is heard going up.
 * - **Their level.** A short level-up phrase (`found.wav`), a recording,
 *   played under its level so it does not stand over the rest.
 */

export type Voicing = {
  /** Playback speed, pitch and all. */
  rate: number;
  gainDb: number;
  /** -1 left to 1 right. */
  pan: number;
};

/** The needle's reach either way, in degrees from straight up. */
const REACH = 75;
/** How many of the needle's tries are heard. */
export const SEEKS_HEARD = 8;

/** The knock's own pitch and the first note of `found.wav`, in Hz. */
const KNOCK_HZ = 780;
const FOUND_HZ = 880;

/**
 * The needle going for a level: `angle` is where it will land, `turn` how
 * many it has tried before. Null once it has been heard enough.
 */
export function seekVoicing(
  angle: number,
  turn: number,
  random: () => number = Math.random,
): Voicing | null {
  if (turn >= SEEKS_HEARD) return null;
  const along = Math.min(1, Math.max(-1, angle / REACH));
  return {
    rate: 1 + 0.16 * along + (random() * 2 - 1) * 0.012,
    gainDb: -9 - Math.min(turn, 5),
    pan: 0.3 * along,
  };
}

/** A level passed on the climb: `step` levels up of the `top` it ends on. A tone apart, ending a tone under the level's first note. */
export function stepVoicing(step: number, top: number): Voicing {
  return {
    rate: (FOUND_HZ / KNOCK_HZ) * 2 ** ((-2 * (top - step)) / 12),
    gainDb: -7,
    pan: 0,
  };
}

const SEEK = "/sounds/seek.wav";
const FOUND = "/sounds/found.wav";
/** Where the knock is in `seek.wav`, after the air. */
const KNOCK_AT_S = 0.13;
/** Where `found.wav` lands: two quiet notes lead into it. */
const FOUND_ACCENT_S = 0.14;

/** Fetches both before the wait begins: its first sound has no press to wait for. */
export function preloadDial(): void {
  if (soundsMuted()) return;
  void recording(SEEK);
  void recording(FOUND);
}

/**
 * `from` is where in the recording it starts and `afterS` how long from now,
 * on the audio clock: each of these is timed to something seen landing, and
 * a timer's few milliseconds either way are heard against it.
 */
function play(file: string, how: Voicing, from = 0, afterS = 0): void {
  if (soundsMuted()) return;
  const context = graph();
  // Not fetched yet, or the page never had a gesture: skipped, never late.
  const buffer = ready(file);
  if (!context || !buffer || context.state !== "running") {
    void recording(file);
    return;
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = how.rate;
  const level = context.createGain();
  level.gain.value = 10 ** (how.gainDb / 20);
  const place = context.createStereoPanner();
  place.pan.value = how.pan;
  source.connect(level).connect(place).connect(context.destination);
  source.start(context.currentTime + Math.max(0, afterS), from);
}

/**
 * Each of these is called as the thing sets off and told how long it takes
 * to land (`landsInMs`): the sound is placed so its knock, or its accent,
 * falls on the landing, with whatever leads into it before.
 */

/** The needle setting off: the air covers its travel, the knock is its arrival. */
export function playSeek(angle: number, turn: number, landsInMs: number): void {
  const how = seekVoicing(angle, turn);
  // Played faster, the knock comes sooner in the recording.
  if (how) play(SEEK, how, 0, landsInMs / 1000 - KNOCK_AT_S / how.rate);
}

/** A card passed on the climb: the knock alone, as it comes to the front. */
export function playStep(step: number, top: number, landsInMs: number): void {
  play(SEEK, stepVoicing(step, top), KNOCK_AT_S, landsInMs / 1000);
}

/** Their level's card: the lead-in as it comes, the accent as it lands. */
export function playFound(landsInMs: number): void {
  play(FOUND, { rate: 1, gainDb: -5, pan: 0 }, 0, landsInMs / 1000 - FOUND_ACCENT_S);
}
