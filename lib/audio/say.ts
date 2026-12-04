"use client";

import type { MeasureLine } from "@/lib/measure/lines";
import type { Answers } from "@/lib/onboarding/questions";
import { soundsMuted } from "@/lib/sound";

import { unlockVoice, voice, voiceUnlocked } from "./voice";

/**
 * A line of the onboarding, heard: asked for, and played as it arrives
 * through the same player the conversation uses, so it is one voice and one
 * audio context from the first question to the last turn.
 *
 * One line is heard at a time. Asking for another cuts the one being said,
 * which is what happens whenever somebody answers faster than the voice
 * talks. A line asked for with `after` waits for it instead, so two things
 * said in a row are two sentences and not one cut short by the next.
 *
 * Each line belongs to the screen that asked for it, so a screen that leaves
 * takes its own lines with it and not the one a neighbour is still saying.
 */

export type Speaker = "questions" | "measure";
type Line = { by: Speaker; cut: AbortController };

/** Asked for and not yet all handed to the player. */
const coming = new Set<Line>();
/** The last one handed to the player. It can still be being heard after it has all arrived. */
let heard: Line | null = null;
let last: Promise<void> = Promise.resolve();
let count = 0;

/** The pause between two lines said in a row. Less and they run together. */
const BREATH_MS = 260;
/** How long a line waits for the one before it. Past this it is said anyway. */
const WAIT_MAX_MS = 12_000;

/**
 * Told once: `true` as the line starts to be heard, `false` when it is known
 * it will not be (the sounds are off, or there is no voice to say it). A line
 * that is cut tells nothing: whoever cut it already knows.
 */
type Heard = (heard: boolean) => void;

/** `again` is the first line of a visit that picks up where an earlier one stopped. */
export function sayQuestion(step: number, answers: Answers, again = false): Promise<void> {
  return say("questions", { step, answers, again });
}

/** One of the lines said around the word cards. */
export function sayMeasure(
  line: MeasureLine,
  { after = false, onHeard }: { after?: boolean; onHeard?: Heard } = {},
): Promise<void> {
  return say("measure", { measure: line }, after, onHeard);
}

function say(by: Speaker, asking: object, after = false, onHeard?: Heard): Promise<void> {
  if (!after) hush();
  if (soundsMuted()) {
    onHeard?.(false);
    return Promise.resolve();
  }

  const line: Line = { by, cut: new AbortController() };
  coming.add(line);
  const said = speak(line, asking, after ? last : null, onHeard).finally(() =>
    coming.delete(line),
  );
  last = said;
  return said;
}

async function speak(
  line: Line,
  asking: object,
  before: Promise<void> | null,
  onHeard?: Heard,
): Promise<void> {
  const cut = line.cut.signal;
  count += 1;
  const id = `onboarding-line-${count}`;
  let told = false;
  const tell = (heard: boolean) => {
    if (told || cut.aborted) return;
    told = true;
    onHeard?.(heard);
  };

  try {
    // Asked for at once, whatever it has to wait for, so it is already here
    // by the time it may be heard.
    const asked = fetch("/api/onboarding/voice", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(asking),
      signal: cut,
    });
    asked.catch(() => {});

    // Somebody who reloads, or opens the address directly, arrives with no
    // press behind them, and a browser plays nothing until there is one: the
    // line played into a silent context and was lost, so coming back was met
    // with silence (Joaquin, 2/dic). It waits for their first press or key
    // and is said then, with nothing left to fetch.
    if (!voiceUnlocked()) {
      await firstGesture(cut);
      if (cut.aborted) return;
      await unlockVoice();
    }

    if (before) {
      await before;
      await quiet(cut);
    }
    if (cut.aborted) return;

    const response = await asked;
    if (response.status !== 200 || !response.body) return tell(false);

    const player = voice();
    await player.begins(id, {
      sampleRate: Number(response.headers.get("x-sample-rate")),
    });
    if (cut.aborted) return;
    heard = line;

    const reader = response.body.getReader();
    // The player takes whole 16-bit samples and the network cuts wherever it
    // likes, so an odd byte waits here for its other half.
    let odd: number | null = null;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (cut.aborted) return;

      const carried: number = odd === null ? 0 : 1;
      const buffer = new ArrayBuffer(value.length + carried);
      const bytes = new Uint8Array(buffer);
      if (odd !== null) bytes[0] = odd;
      bytes.set(value, carried);

      const whole: number = bytes.length - (bytes.length % 2);
      odd = whole < bytes.length ? bytes[whole]! : null;
      if (whole > 0) {
        player.push(id, buffer.slice(0, whole));
        tell(true);
      }
    }
    player.ends(id);
    tell(false);
  } catch {
    // Cut by the next line, or the network: either way there is nothing to say.
    tell(false);
  }
}

/** Their next press or key, or the line being cut before there is one. */
function firstGesture(cut: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      window.removeEventListener("pointerdown", done, true);
      window.removeEventListener("keydown", done, true);
      cut.removeEventListener("abort", done);
      resolve();
    };
    window.addEventListener("pointerdown", done, true);
    window.addEventListener("keydown", done, true);
    cut.addEventListener("abort", done);
  });
}

/**
 * The voice gone quiet and stayed quiet for a breath, or the line that was
 * waiting for it being cut. The player says when it has played everything it
 * was given, not when that happens, so it is asked.
 */
function quiet(cut: AbortSignal): Promise<void> {
  const started = performance.now();
  let since: number | null = null;
  return new Promise((resolve) => {
    const check = () => {
      const now = performance.now();
      if (cut.aborted || now - started >= WAIT_MAX_MS) return resolve();
      if (!voice().drained()) since = null;
      else if (now - (since ??= now) >= BREATH_MS) return resolve();
      setTimeout(check, 60);
    };
    check();
  });
}

/** Whether a line is on its way or being heard. */
export function speaking(): boolean {
  for (const line of coming) if (!line.cut.signal.aborted) return true;
  return heard !== null && !voice().drained();
}

/**
 * Stop what is being said and what is waiting to be: everything, or only the
 * lines of one screen. The line being heard outlives its request on purpose:
 * the last of it is still being heard after it has all arrived, and that is
 * as much the line as the part still on the way.
 */
export function hush(by?: Speaker): void {
  for (const line of coming) {
    if (!by || line.by === by) line.cut.abort();
  }
  if (heard && (!by || heard.by === by)) {
    heard = null;
    voice().stop();
  }
}
