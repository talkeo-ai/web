import { openLevels, openResult, type Opened } from "@/app/[locale]/(app)/onboarding/result-actions";
import type { LevelCardsResult, MeasureResult } from "@/core/contracts";

/**
 * The result, asked for as the last card is answered and not when its screen
 * opens, so the screen has it by the time it is there. Taken once: a later
 * visit asks again.
 */
let asked: Promise<Opened<MeasureResult>> | null = null;

let askedLevels: Promise<Opened<LevelCardsResult>> | null = null;

export function prefetchResult(): void {
  asked ??= openResult().catch((): Opened<MeasureResult> => ({ ok: false }));
  askedLevels ??= openLevels().catch((): Opened<LevelCardsResult> => ({ ok: false }));
}

/** The level cards, asked for with the result so both arrive together. */
export function takeLevels(): Promise<Opened<LevelCardsResult>> {
  const levels = askedLevels ?? openLevels().catch((): Opened<LevelCardsResult> => ({ ok: false }));
  askedLevels = null;
  return levels;
}

export function takeResult(): Promise<Opened<MeasureResult>> {
  const result = asked ?? openResult().catch((): Opened<MeasureResult> => ({ ok: false }));
  asked = null;
  return result;
}
