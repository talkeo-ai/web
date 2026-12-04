/**
 * What the voice says around the word cards. A closed list, the same for
 * everybody, so each line is made once.
 *
 * It says little on purpose. How fast a card is answered is part of what is
 * measured, and a voice over the cards is a voice over the measurement: one
 * line at the halfway mark, one at the end, and never a word about whether an
 * answer was right.
 */
export const MEASURE_LINES = {
  half: "Vas por la mitad. Seguí así.",
  done: "Listo. Ya tengo una idea de cuánto sabés.",
} as const;

export type MeasureLine = keyof typeof MEASURE_LINES;

export function measureLine(key: unknown): string | null {
  return typeof key === "string" && Object.hasOwn(MEASURE_LINES, key)
    ? MEASURE_LINES[key as MeasureLine]
    : null;
}
