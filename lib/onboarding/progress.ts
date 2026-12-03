"use client";

import { QUESTIONS, answered, cleanAnswers, type Answers } from "./questions";

/**
 * How far somebody got through the tapped questions, remembered on this
 * device, so a reload or a later visit goes on from the question they were on
 * instead of asking everything again.
 *
 * What is read back is trusted no further than what a browser sends: the
 * answers go through the same cleaning, and the step is never past the first
 * question still unanswered.
 */

const STORAGE_KEY = "talkeo:onboarding-questions";

export type Progress = { step: number; answers: Answers };

let found: Progress | null | undefined;

/**
 * What was there when this page loaded, or null on a first visit. Read once
 * per load: saving starts as soon as the questions mount, and a second read
 * would find this visit's own first save and take it for an earlier one.
 */
export function progressAtLoad(): Progress | null {
  if (found === undefined) found = read();
  return found;
}

function read(): Progress | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const stored = JSON.parse(raw) as { step?: unknown; answers?: unknown };
    const answers = cleanAnswers(stored.answers);
    const reached = QUESTIONS.findIndex((question) => !answered(question, answers));
    const furthest = reached === -1 ? QUESTIONS.length - 1 : reached;
    const step =
      typeof stored.step === "number" && Number.isInteger(stored.step)
        ? Math.min(Math.max(stored.step, 0), furthest)
        : 0;
    return { step, answers };
  } catch {
    return null;
  }
}

export function saveProgress(progress: Progress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Kept for the visit only.
  }
}

/** The questions are done: the next visit has nothing here to come back to. */
export function clearProgress(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing was kept.
  }
}
