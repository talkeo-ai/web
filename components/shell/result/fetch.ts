import { openLevels, openResult, type Opened } from "@/app/[locale]/(app)/onboarding/result-actions";
import type { LevelCardsResult, MeasureResult } from "@/core/contracts";

/**
 * The result, asked for as the last card is answered and not when its screen
 * opens, so the screen has it by the time it is there. Taken once: a later
 * visit asks again.
 */
let asked: Promise<Opened<MeasureResult>> | null = null;

let askedLevels: Promise<Opened<LevelCardsResult>> | null = null;

export type Both = { result: Opened<MeasureResult>; levels: Opened<LevelCardsResult> };

/**
 * Both answers once they are here. The cards wait for this before handing
 * over, and the result's screen opens on it: it is drawn with its level from
 * the first frame, with no waiting of its own to come and go in between.
 */
let both: Both | null = null;

export function prefetchResult(): void {
  if (asked && askedLevels) return;
  both = null;
  const result = (asked ??= openResult().catch((): Opened<MeasureResult> => ({ ok: false })));
  const levels = (askedLevels ??= openLevels().catch(
    (): Opened<LevelCardsResult> => ({ ok: false }),
  ));
  void Promise.all([result, levels]).then(([gotResult, gotLevels]) => {
    // Unless it was taken, or asked for again, in the meantime.
    if (asked === result && askedLevels === levels) both = { result: gotResult, levels: gotLevels };
  });
}

/** What was asked ahead, if it has all come, left where it is: for whoever only looks. */
export function peekBoth(): Both | null {
  return both;
}

/** What was asked ahead, if it has all come: taken, like the two below. */
export function takeBoth(): Both | null {
  const here = both;
  if (here) {
    both = null;
    asked = null;
    askedLevels = null;
  }
  return here;
}

/** The level cards, asked for with the result so both arrive together. */
export function takeLevels(): Promise<Opened<LevelCardsResult>> {
  const levels = askedLevels ?? openLevels().catch((): Opened<LevelCardsResult> => ({ ok: false }));
  askedLevels = null;
  both = null;
  return levels;
}

export function takeResult(): Promise<Opened<MeasureResult>> {
  const result = asked ?? openResult().catch((): Opened<MeasureResult> => ({ ok: false }));
  asked = null;
  both = null;
  return result;
}
