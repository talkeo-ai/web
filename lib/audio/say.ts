"use client";

import type { Answers } from "@/lib/onboarding/questions";
import { soundsMuted } from "@/lib/sound";

import { voice } from "./voice";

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

const GREETED_STORAGE_KEY = "talkeo:onboarding-greeted";
let before: boolean | null = null;

/**
 * Whether this browser opened these questions before this page load, so the
 * greeting it already heard is not said again. Read once per load and marked
 * in the same breath: asking twice in one load must give the same answer,
 * which a development double-mount would otherwise get wrong.
 */
function cameBefore(): boolean {
  if (before === null) {
    try {
      before = localStorage.getItem(GREETED_STORAGE_KEY) === "1";
      localStorage.setItem(GREETED_STORAGE_KEY, "1");
    } catch {
      before = false;
    }
  }
  return before;
}

export async function sayQuestion(step: number, answers: Answers): Promise<void> {
  hush();
  if (soundsMuted()) return;

  const mine = new AbortController();
  current = mine;
  count += 1;
  const id = `question-line-${count}`;

  try {
    const response = await fetch("/api/onboarding/voice", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ step, answers, again: step === 0 && cameBefore() }),
      signal: mine.signal,
    });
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
