import { openResult, type Opened } from "@/app/[locale]/(app)/onboarding/result-actions";
import type { MeasureResult } from "@/core/contracts";

/**
 * The result, asked for as the last card is answered and not when its screen
 * opens, so the screen has it by the time it is there. Taken once: a later
 * visit asks again.
 */
let asked: Promise<Opened<MeasureResult>> | null = null;

export function prefetchResult(): void {
  asked ??= openResult().catch((): Opened<MeasureResult> => ({ ok: false }));
}

export function takeResult(): Promise<Opened<MeasureResult>> {
  const result = asked ?? openResult().catch((): Opened<MeasureResult> => ({ ok: false }));
  asked = null;
  return result;
}
