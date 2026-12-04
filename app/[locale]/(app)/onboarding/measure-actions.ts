"use server";

import { z } from "zod";

import { core } from "@/core";
import { isCoreError, type ItemResponse, type NextItemResult } from "@/core/contracts";
import { routing, type Locale } from "@/lib/i18n/routing";
import type { Reply, Step } from "@/lib/measure/source";

import { knownSession, newSession } from "./session";

/**
 * The word cards, played against the service.
 *
 * Two calls. Opening gives the card that is out, which is the first one for a
 * new visitor and the one they left on for somebody coming back. Answering
 * gives the answer and brings the next card in the same trip, so the page
 * waits on the network once per card and not twice.
 *
 * Failure is a value and not a throw, like the rest of this folder: a service
 * that cannot be reached is an ordinary outcome, and a Server Action that
 * throws reaches the page as a stripped error with nothing to branch on.
 */

export type OpenedMeasure =
  /** No service is configured: the page plays its own list and keeps nothing. */
  | { from: "page" }
  /** `session` names the run, for the one thing the page opens itself: a dictation. */
  | { from: "service"; step: Step; session: string }
  /** A service is configured and did not answer. */
  | { from: "nowhere" };

/**
 * `fresh` leaves the run this browser was in and starts another, which is
 * what any new visitor gets: it gives nobody more than opening the page does.
 */
export async function openMeasure(locale: string, fresh = false): Promise<OpenedMeasure> {
  if (!process.env.CORE_URL) return { from: "page" };
  // The argument of a Server Action is whatever the caller sent.
  const asked = routing.locales.find((each) => each === locale);
  if (!asked) return { from: "nowhere" };

  try {
    const known = fresh === true ? null : await knownSession();
    if (known) {
      const step = await cardOf(known).catch((error: unknown) => {
        // A run the service has never heard of is one from another deployment,
        // or one whose database was reset: a new one, rather than an error
        // about an id nobody typed.
        if (isCoreError(error) && error.code === "BAD_ID") return null;
        throw error;
      });
      if (step) return { from: "service", step, session: known };
    }
    const { session_id } = await newSession(asked satisfies Locale);
    return { from: "service", step: await cardOf(session_id), session: session_id };
  } catch (error) {
    console.error("the measurement did not open:", error instanceof Error ? error.message : error);
    return { from: "nowhere" };
  }
}

const replySchema = z.union([
  z.object({ kind: z.literal("word"), answer: z.enum(["yes", "no", "unsure"]) }),
  z.object({ kind: z.literal("meaning"), optionId: z.string().max(40).nullable() }),
  z.object({
    kind: z.literal("explain"),
    text: z.string().max(600).nullable(),
    via: z.enum(["typed", "spoken"]),
  }),
]);
/** Longer than this on one card is somebody who left, not somebody thinking. */
const LONGEST_MS = 10 * 60 * 1000;

/** The next card, or null when the answer could not be given or the next one could not be had. */
export async function answerMeasure(
  itemId: string,
  reply: Reply,
  latencyMs: number,
): Promise<Step | null> {
  const sessionId = await knownSession();
  const given = replySchema.safeParse(reply);
  if (!sessionId || !given.success || typeof itemId !== "string" || itemId.length > 200) {
    return null;
  }
  const latency = Number.isFinite(latencyMs)
    ? Math.min(LONGEST_MS, Math.max(0, Math.round(latencyMs)))
    : 0;
  const response: ItemResponse =
    given.data.kind === "word"
      ? { answer: given.data.answer, latency_ms: latency }
      : given.data.kind === "meaning"
        ? { chosen_option_id: given.data.optionId, latency_ms: latency }
        : {
            explanation: given.data.text?.trim() || null,
            via: given.data.via,
            latency_ms: latency,
          };

  try {
    await core()
      .submitResponse({ session_id: sessionId, item_id: itemId, response })
      .catch((error: unknown) => {
        // Out of step: the card this answers is no longer the one that is out,
        // which is what a second try looks like when the first one landed and
        // its reply was lost. The card that is out now is the one to show.
        if (isCoreError(error) && error.code === "FLOW_MISMATCH") return;
        throw error;
      });
    return await cardOf(sessionId);
  } catch (error) {
    console.error("an answer did not reach the measurement:", error instanceof Error ? error.message : error);
    return null;
  }
}

async function cardOf(sessionId: string): Promise<Step> {
  return stepOf(await core().getNextItem({ session_id: sessionId }));
}

function stepOf(result: NextItemResult): Step {
  const answered = result.progress?.answered ?? 0;
  const expected = Math.max(result.progress?.expected ?? 0, answered + 1);
  const item = result.item ?? null;
  if (item === null) return { card: null, answered, expected: Math.max(answered, 1) };

  if (item.instrument === "lexical_yesno") {
    return {
      card: { kind: "word", id: item.item_id, word: item.payload.word },
      answered,
      expected,
    };
  }
  if (item.instrument === "meaning_choice") {
    return {
      card: {
        kind: "meaning",
        id: item.item_id,
        word: item.payload.word,
        options: item.payload.options.map((option) => ({
          id: option.option_id,
          text: option.text,
        })),
      },
      answered,
      expected,
    };
  }
  if (item.instrument === "meaning_explain") {
    return {
      card: { kind: "explain", id: item.item_id, word: item.payload.word },
      answered,
      expected,
    };
  }
  // Said to the service when the run was created: it draws these three and no
  // others. A fourth is a service out of step with this client.
  throw new Error(`the measurement served ${item.instrument}, which this client does not draw`);
}
