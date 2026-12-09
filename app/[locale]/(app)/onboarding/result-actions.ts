"use server";

import { z } from "zod";

import { core, type CorePort } from "@/core";
import type { CheckTapsResult, MeasureResult } from "@/core/contracts";

import { sampleCore } from "./sample";
import { PAGE_RUN, knownSession, previewing } from "./session";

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
  return attempt("the result", (session_id, service) =>
    service.getMeasureResult({ session_id }),
  );
}

export type CheckBand = { band: string; words: { id: string; word: string }[] };

/** The words to tap. Which one is made up is not in them. */
export async function openCheck(): Promise<Opened<CheckBand[]>> {
  return attempt("the check words", async (session_id, service) => {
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
  return attempt("the check", (session_id, service) =>
    service.submitCheckTaps({
      session_id,
      taps: given.data.map((tap) => ({ item_id: tap.id, known: tap.known })),
    }),
  );
}
