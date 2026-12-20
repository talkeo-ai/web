import type { MeasureResult } from "@/core/contracts";
import { SELF_LEVELS } from "@/lib/onboarding/questions";

import { MEASURE_LINES, type MeasureLine } from "./lines";

/**
 * What the result screen says, as functions of what the service sent, so the
 * words can be read and tested apart from the screen. Nothing here is a map
 * or a prediction: where the vocabulary stands, how that sits with what the
 * person said, and what was not looked at.
 */

export type Level = "A0" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
const ORDER: readonly Level[] = ["A0", "A1", "A2", "B1", "B2", "C1", "C2"];

/** The level in words. The letter is shown small beside it and never as the headline. */
export const LEVEL_NAME: Record<Level, string> = {
  A0: "Recién empezando",
  A1: "Principiante",
  A2: "Básico",
  B1: "Intermedio",
  B2: "Intermedio alto",
  C1: "Avanzado",
  C2: "Muy avanzado",
};

export function levelLine(level: Level | null | undefined): MeasureLine {
  return `level_${level ?? "A0"}`;
}

export function levelSentence(level: Level | null | undefined): string {
  return MEASURE_LINES[levelLine(level)];
}

/** Where the level could be, in words, or nothing where the range is a single level. */
export function rangeSentence(result: Pick<MeasureResult, "floor" | "ceiling">): string | null {
  const { floor, ceiling } = result;
  if (!floor || !ceiling || floor === ceiling) return null;
  return `Con lo que respondiste, puede estar entre ${LEVEL_NAME[floor].toLowerCase()} y ${LEVEL_NAME[ceiling].toLowerCase()}.`;
}

export type Comparison = { way: "above" | "same" | "below"; said: string };

/** How what was seen sits with what they said of themselves, or null where they said nothing usable. */
export function compare(
  result: Pick<MeasureResult, "estimate" | "self_rating">,
): Comparison | null {
  const own = result.self_rating ? SELF_LEVELS[result.self_rating] : undefined;
  if (!own) return null;
  const seen = ORDER.indexOf(result.estimate ?? "A0");
  const said = ORDER.indexOf(own.band);
  return { way: seen > said ? "above" : seen < said ? "below" : "same", said: own.label };
}

const WAYS = {
  above: "Lo que vi está un poco más arriba.",
  same: "Lo que vi coincide con eso.",
  below: "Lo que vi está un poco más abajo.",
} as const;

export function comparisonSentence({ way, said }: Comparison): string {
  return `Vos dijiste "${said}". ${WAYS[way]}`;
}

export const SCOPE_SENTENCE = MEASURE_LINES.scope;
export const NO_MEANINGS_SENTENCE =
  "Tus explicaciones no alcanzaron para definir el nivel: sale de las tarjetas de palabras.";

/**
 * What did not hang together in the answers, said as what the person did and
 * what the level did about it. Unknown codes say nothing: a new doubt in the
 * service is not a sentence until somebody writes it.
 */
const DOUBTS: Record<string, string> = {
  invented_word_claimed:
    "Dijiste que conocías una palabra que no existe, así que tomamos tus «sí» con más cuidado.",
  many_yeses_wrong:
    "Varias de las que dijiste que conocías no las pudiste explicar, y el nivel lo tiene en cuenta.",
  higher_band_known_better:
    "Conociste más palabras difíciles que fáciles, algo que no suele pasar. Si querés, comprobalo abajo.",
  too_fast: "Algunas las respondiste muy rápido. Si querés, comprobalo abajo.",
};

export function doubtSentences(result: Pick<MeasureResult, "doubts">): string[] {
  return (result.doubts ?? []).flatMap((code) => (DOUBTS[code] ? [DOUBTS[code]] : []));
}

/** A share of a level as the whole number the screen shows. */
export function percentOf(share: number): number {
  return Math.round(Math.min(Math.max(share, 0), 1) * 100);
}

/**
 * The card of the person's own level among the ones of every level. Below A1
 * nothing was sustained and the card that speaks for them is the first.
 */
export function ownCard<Card extends { band: string }>(
  cards: readonly Card[],
  estimate: string | null | undefined,
): Card | undefined {
  return cards.find((card) => card.band === estimate) ?? cards[0];
}

/** The same share as the voice says it: about which ten it is, from 10 to 90. */
export function shareLine(share: number): MeasureLine {
  const ten = Math.min(Math.max(Math.round(percentOf(share) / 10), 1), 9) * 10;
  return `share_${ten}` as MeasureLine;
}

/**
 * What the voice says of the result: the level, and how much of it they
 * know when the cards say so. Nothing else (Joaquin, 17/dic).
 */
export function spokenLines(result: MeasureResult, share?: number | null): MeasureLine[] {
  return [levelLine(result.estimate), ...(share == null ? [] : [shareLine(share)])];
}

export type BandOutcome = { band: string; known_count: number; real_count: number };

export function outcomeSentence(outcome: BandOutcome): string {
  return `${outcome.band}: conocés ${outcome.known_count} de ${outcome.real_count}.`;
}

export const INVENTED_SENTENCE = "Esa no existe, la pusimos para ver.";

/** Whether the check moved the level, and if it did not, why, with their numbers. */
export function movedSentence(
  before: Level | null | undefined,
  after: Level | null | undefined,
  outcome: BandOutcome,
): string {
  const why = `en ${outcome.band} conociste ${outcome.known_count} de ${outcome.real_count}`;
  if ((before ?? null) !== (after ?? null)) {
    return after ? `Con esto, tu nivel queda en ${after}.` : "Con esto, tu nivel vuelve a ser un punto de partida.";
  }
  // A level nobody sustained has no letter to say it by.
  return `Con esto, tu nivel sigue ${after ? `en ${after}` : "igual"}: ${why}.`;
}
