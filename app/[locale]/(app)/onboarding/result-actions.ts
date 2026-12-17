"use server";

import { z } from "zod";

import { core, type CorePort } from "@/core";
import type { CheckTapsResult, LevelCardsResult, MeasureResult } from "@/core/contracts";

import { sampleCore } from "./sample";
import { PAGE_RUN, holding, knownSession, previewing } from "./session";

/**
 * What the measurement says once the cards are over, and the check a person
 * can make of it with words they tap.
 *
 * The run comes from the cookie and not from the caller, like everything in
 * this folder. A page with no service has no run, and asks the stand-in
 * under the id it was given the answers with. Failure is a value, not a
 * throw: the screen has a calm line for it and a way to try again.
 */

export type Opened<T> = { ok: true; value: T } | { ok: false };

type Asked = { session: string; service: CorePort };

async function run(): Promise<Asked | null> {
  if (await previewing()) return { session: PAGE_RUN, service: sampleCore() };
  const known = await knownSession();
  if (known) return { session: known, service: core() };
  return process.env.CORE_URL ? null : { session: PAGE_RUN, service: core() };
}

async function attempt<T>(
  what: string,
  make: (session: string, service: CorePort) => Promise<T>,
): Promise<Opened<T>> {
  const asked = await run();
  if (!asked) return { ok: false };
  try {
    return { ok: true, value: await make(asked.session, asked.service) };
  } catch (error) {
    console.error(
      `${what} did not come:`,
      error instanceof Error ? error.message : error,
    );
    return { ok: false };
  }
}

export async function openResult(): Promise<Opened<MeasureResult>> {
  if (await holding()) return { ok: true, value: await heldResult() };
  return attempt("the result", (session_id, service) =>
    service.getMeasureResult({ session_id }),
  );
}

/**
 * A run that is only being looked at shows the result it has. One that has
 * none yet shows the sample one, since the cards played while looking were
 * the page's own and measured nothing.
 */
async function heldResult(): Promise<MeasureResult> {
  const known = await knownSession();
  const real = known
    ? await core()
        .getMeasureResult({ session_id: known })
        .catch(() => null)
    : null;
  return real ?? sampleCore().getMeasureResult({ session_id: PAGE_RUN });
}

export type CheckBand = { band: string; words: { id: string; word: string }[] };

/** The words to tap. Which one is made up is not in them. */
export async function openCheck(): Promise<Opened<CheckBand[]>> {
  // Looking at a run asks the service for nothing it might keep: the words
  // are the sample ones, and their taps below stay out of the run.
  const held = (await holding())
    ? { session: PAGE_RUN, service: sampleCore() }
    : null;
  return attempt("the check words", async (ran, asked) => {
    const session_id = held?.session ?? ran;
    const service = held?.service ?? asked;
    const { bands } = await service.getCheckWords({ session_id });
    return bands.map(({ band, words }) => ({
      band,
      words: words.map((each) => ({ id: each.item_id, word: each.word })),
    }));
  });
}

const tapsSchema = z
  .array(z.object({ id: z.string().max(80), known: z.boolean() }))
  .min(1)
  .max(60);

/** The taps of one band, or of several, and the level with them counted. */
export async function sendCheck(
  taps: { id: string; known: boolean }[],
): Promise<Opened<CheckTapsResult>> {
  const given = tapsSchema.safeParse(taps);
  if (!given.success) return { ok: false };
  if (await holding()) {
    // The taps are told right from wrong, and the level stays the run's own:
    // counting them would be writing them.
    const { bands, schema_version } = await sampleCore().submitCheckTaps({
      session_id: PAGE_RUN,
      taps: given.data.map((tap) => ({ item_id: tap.id, known: tap.known })),
    });
    return {
      ok: true,
      value: { schema_version, bands, result: await heldResult() },
    };
  }
  return attempt("the check", (session_id, service) =>
    service.submitCheckTaps({
      session_id,
      taps: given.data.map((tap) => ({ item_id: tap.id, known: tap.known })),
    }),
  );
}

/**
 * A card per level up to the person's own. A run that is only being looked at
 * shows its own cards when it has them, since reading them writes nothing.
 */
export async function openLevels(): Promise<Opened<LevelCardsResult>> {
  if (await holding()) {
    const known = await knownSession();
    const real = known
      ? await core()
          .getLevelCards({ session_id: known })
          .catch(() => null)
      : null;
    return {
      ok: true,
      value: real?.cards.length ? real : await sampleCore().getLevelCards({ session_id: PAGE_RUN }),
    };
  }
  return attempt("the level cards", (session_id, service) => service.getLevelCards({ session_id }));
}

/** What they marked on a card. Looking at a run keeps nothing. */
export async function sendLevelTaps(
  taps: { id: string; known: boolean }[],
): Promise<Opened<null>> {
  const given = tapsSchema.safeParse(taps);
  if (!given.success) return { ok: false };
  if (await holding()) return { ok: true, value: null };
  return attempt("the level taps", async (session_id, service) => {
    await service.submitLevelTaps({
      session_id,
      taps: given.data.map((tap) => ({ item_id: tap.id, known: tap.known })),
    });
    return null;
  });
}
