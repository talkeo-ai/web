"use server";

import { z } from "zod";

import { core, type CorePort } from "@/core";
import {
  isCoreError,
  type ItemResponse,
  type NextStep,
} from "@/core/contracts";
import { routing, type Locale } from "@/lib/i18n/routing";
import { answersFromPairs, pairsFromAnswers } from "@/lib/onboarding/pairs";
import type { Answers } from "@/lib/onboarding/questions";
import type { Reply, Step } from "@/lib/measure/source";

import { moveProfileRun } from "./profiles-store";
import { sampleCore } from "./sample";
import {
  PAGE_RUN,
  holding,
  knownSession,
  newSession,
  previewing,
} from "./session";

/**
 * The word cards, played against the service.
 *
 * Two calls. Opening gives the card that is out, which is the first one for a
 * new visitor and the one they left on for somebody coming back. Answering
 * gives the answer and the service sends the next card with it, so the page
 * waits on the network once per card. Only a service that does not send it
 * is asked for the card in a second trip.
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
export async function openMeasure(
  locale: string,
  fresh = false,
  answers: unknown = null,
): Promise<OpenedMeasure> {
  if ((await previewing()) || (await holding())) {
    // A development preview, or a run that is only being looked at: the
    // page's own list, and the sample result told what the questions got.
    // Nothing reaches the service.
    await giveAnswers(PAGE_RUN, answers, sampleCore());
    return { from: "page" };
  }
  if (!process.env.CORE_URL) {
    // The page plays its own list, and the stand-in service still keeps what
    // the questions got, so the result can say it.
    await giveAnswers(PAGE_RUN, answers);
    return { from: "page" };
  }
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
      if (step) {
        // The questions were kept as they were answered; this is the last
        // word on them, in case the last tap had not landed yet. A page that
        // holds none says nothing, rather than emptying what the run has.
        if (
          answers &&
          typeof answers === "object" &&
          Object.keys(answers).length > 0
        ) {
          await giveAnswers(known, answers);
        }
        return { from: "service", step, session: known };
      }
    }
    const left = await knownSession();
    const { session_id } = await newSession(asked satisfies Locale);
    if (left) await moveProfileRun(left, session_id);
    await giveAnswers(session_id, answers);
    return {
      from: "service",
      step: await cardOf(session_id),
      session: session_id,
    };
  } catch (error) {
    console.error(
      "the measurement did not open:",
      error instanceof Error ? error.message : error,
    );
    return { from: "nowhere" };
  }
}

const replySchema = z.union([
  z.object({
    kind: z.literal("word"),
    answer: z.enum(["yes", "no", "unsure"]),
  }),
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
  const sessionId = (await holding()) ? null : await knownSession();
  const given = replySchema.safeParse(reply);
  if (
    !sessionId ||
    !given.success ||
    typeof itemId !== "string" ||
    itemId.length > 200
  ) {
    return null;
  }
  const latency = Number.isFinite(latencyMs)
    ? Math.min(LONGEST_MS, Math.max(0, Math.round(latencyMs)))
    : 0;
  const response: ItemResponse =
    given.data.kind === "word"
      ? { answer: given.data.answer, latency_ms: latency }
      : {
          explanation: given.data.text?.trim() || null,
          via: given.data.via,
          latency_ms: latency,
        };

  try {
    const sent = await core()
      .submitResponse({ session_id: sessionId, item_id: itemId, response })
      .catch((error: unknown) => {
        // Out of step: the card this answers is no longer the one that is out,
        // which is what a second try looks like when the first one landed and
        // its reply was lost. The card that is out now is the one to show.
        if (isCoreError(error) && error.code === "FLOW_MISMATCH") return null;
        throw error;
      });
    return sent?.next ? stepOf(sent.next) : await cardOf(sessionId);
  } catch (error) {
    console.error(
      "an answer did not reach the measurement:",
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}

async function cardOf(sessionId: string): Promise<Step> {
  return stepOf(await core().getNextItem({ session_id: sessionId }));
}

function stepOf(result: NextStep): Step {
  const answered = result.progress?.answered ?? 0;
  const expected = Math.max(result.progress?.expected ?? 0, answered + 1);
  const item = result.item ?? null;
  if (item === null)
    return { card: null, answered, expected: Math.max(answered, 1) };

  if (item.instrument === "lexical_yesno") {
    return {
      card: { kind: "word", id: item.item_id, word: item.payload.word },
      answered,
      expected,
    };
  }
  if (item.instrument === "meaning_explain") {
    return {
      card: {
        kind: "explain",
        id: item.item_id,
        word: item.payload.word,
        askAgain: item.payload.ask_again,
        offerTyping: item.payload.offer_typing,
        verify: item.payload.verify,
      },
      answered,
      expected,
    };
  }
  // Said to the service when the run was created: it draws these two and no
  // others. A third is a service out of step with this client.
  throw new Error(
    `the measurement served ${item.instrument}, which this client does not draw`,
  );
}

/**
 * Every answer the questions hold, given to the run as it changes. The run is
 * made on the first one, so what somebody answers is kept from their first
 * tap, and coming back finds it. The whole set goes each time and replaces
 * the one before. The page does not wait on this.
 */
export async function saveAnswers(
  locale: string,
  answers: unknown,
): Promise<void> {
  if (!process.env.CORE_URL || (await previewing()) || (await holding()))
    return;
  const asked = routing.locales.find((each) => each === locale);
  if (!asked) return;
  const given = answersSchema.safeParse(answers);
  if (!given.success) return;
  const pairs = pairsFromAnswers(given.data);
  try {
    const known = await knownSession();
    if (known) {
      const kept = await core()
        .submitOnboardingAnswers({ session_id: known, answers: pairs })
        .then(() => true)
        .catch((error: unknown) => {
          // A run this service has never heard of: another deployment, or a
          // database that was reset. The answers go to a new one, rather
          // than being dropped for as long as the browser remembers the old.
          if (isCoreError(error) && error.code === "BAD_ID") return false;
          throw error;
        });
      if (kept) return;
    }
    const { session_id } = await newSession(asked);
    if (known) await moveProfileRun(known, session_id);
    await core().submitOnboardingAnswers({ session_id, answers: pairs });
  } catch (error) {
    console.error(
      "the answers were not kept:",
      error instanceof Error ? error.message : error,
    );
  }
}

export type KeptRun = {
  answers: Answers;
  measure: "not_started" | "in_progress" | "done";
};

/**
 * What the run this browser is in holds, for drawing the onboarding where it
 * was left. No run yet, or one the service does not know (another
 * deployment, a database reset), holds nothing: the first question. Null is
 * for when there is no service, or it did not answer, and the page goes on
 * from what the device remembers.
 */
export async function keptRun(): Promise<KeptRun | null> {
  if (!process.env.CORE_URL || (await previewing())) return null;
  const nothing: KeptRun = { answers: {}, measure: "not_started" };
  const sessionId = await knownSession();
  if (!sessionId) return nothing;
  try {
    const state = await core().getOnboardingState({ session_id: sessionId });
    return { answers: answersFromPairs(state.answers), measure: state.measure };
  } catch (error) {
    if (isCoreError(error) && error.code === "BAD_ID") return nothing;
    console.error(
      "the run could not be read:",
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}

/** The one door for the questions' answers, which a run has once it exists. */
const answersSchema = z.record(
  z.string(),
  z.union([z.string().max(60), z.array(z.string().max(60)).max(20)]),
);

/**
 * What the questions got, said to the service so it has it. The question
 * about their own level goes as "q4", which is the id the service reads it
 * under; the others follow in the order they are asked. The name is typed
 * text: it goes cleaned, as the one free-text answer, under its own place.
 *
 * Best effort: a service that did not take them leaves the measurement the
 * same, and the person is not made to wait on it or told about it.
 */
async function giveAnswers(
  sessionId: string,
  raw: unknown,
  service: CorePort = core(),
): Promise<void> {
  const given = answersSchema.safeParse(raw);
  if (!given.success) return;
  const answers = pairsFromAnswers(given.data);
  // Opening the cards with no answer at all has nothing to say. The
  // questions, where none is somebody taking theirs back, save on their own.
  if (answers.length === 0) return;
  await service
    .submitOnboardingAnswers({ session_id: sessionId, answers })
    .catch((error: unknown) => {
      console.error(
        "the answers did not reach the service:",
        error instanceof Error ? error.message : error,
      );
    });
}
