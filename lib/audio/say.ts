"use client";

import type { MeasureLine } from "@/lib/measure/lines";
import type { Answers } from "@/lib/onboarding/questions";
import { soundsMuted } from "@/lib/sound";

import { unlockVoice, voice, voiceUnlocked } from "./voice";

/**
 * A question's line, heard: asked for, and played as it arrives through the
 * same player the conversation uses, so it is one voice and one audio context
 * from the first question to the last turn.
 *
 * One line at a time. Asking for the next one cuts the one being said, which
 * is what happens whenever somebody answers faster than the voice talks.
 */

let current: AbortController | null = null;
let count = 0;

/** `again` is the first line of a visit that picks up where an earlier one stopped. */
export function sayQuestion(step: number, answers: Answers, again = false): Promise<void> {
  return say({ step, answers, again });
}

/** One of the few lines said around the word cards. */
export function sayMeasure(line: MeasureLine): Promise<void> {
  return say({ measure: line });
}

async function say(asking: object): Promise<void> {
  hush();
  if (soundsMuted()) return;

  const mine = new AbortController();
  current = mine;
  count += 1;
  const id = `question-line-${count}`;

  try {
    // Asked for at once, press or no press, so it is already here by the
    // time it may be heard.
    const asked = fetch("/api/onboarding/voice", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(asking),
      signal: mine.signal,
    });

    // Somebody who reloads, or opens the address directly, arrives with no
    // press behind them, and a browser plays nothing until there is one: the
    // line played into a silent context and was lost, so coming back was met
    // with silence (Joaquin, 2/dic). It waits for their first press or key
    // and is said then, with nothing left to fetch.
    if (!voiceUnlocked()) {
      asked.catch(() => {});
      await firstGesture(mine.signal);
      if (mine.signal.aborted) return;
      await unlockVoice();
    }

    const response = await asked;
    if (response.status !== 200 || !response.body) return;

    const player = voice();
    await player.begins(id, {
      sampleRate: Number(response.headers.get("x-sample-rate")),
    });

    const reader = response.body.getReader();
    // The player takes whole 16-bit samples and the network cuts wherever it
    // likes, so an odd byte waits here for its other half.
    let odd: number | null = null;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (mine.signal.aborted) return;

      const carried: number = odd === null ? 0 : 1;
      const buffer = new ArrayBuffer(value.length + carried);
      const bytes = new Uint8Array(buffer);
      if (odd !== null) bytes[0] = odd;
      bytes.set(value, carried);

      const whole: number = bytes.length - (bytes.length % 2);
      odd = whole < bytes.length ? bytes[whole]! : null;
      if (whole > 0) player.push(id, buffer.slice(0, whole));
    }
    player.ends(id);
  } catch {
    // Cut by the next line, or the network: either way there is nothing to say.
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
 * Stop the line being said, if there is one. `current` outlives its request
 * on purpose: the last of a line is still being heard after it has all
 * arrived, and that is as much the line as the part still on the way.
 */
export function hush(): void {
  if (!current) return;
  current.abort();
  current = null;
  voice().stop();
}
