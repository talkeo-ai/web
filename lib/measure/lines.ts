/**
 * What the voice says around the word cards. A closed list, the same for
 * everybody, so each line is made once.
 *
 * None of them says whether an answer was right. The voice tells what to do,
 * notices doubt and absence, and marks how far along the deck is; what was
 * known and what was not is never commented on.
 */
export const MEASURE_LINES = {
  /**
   * As the cards arrive: what this is, and the one gesture it takes. Three
   * short lines and not one long one, so each side is its own sentence and
   * the card can show it as it is named.
   */
  intro: "Ahora veamos tu nivel.",
  right: "Deslizá a la derecha si conocés la palabra.",
  left: "Y a la izquierda si no.",

  /** Somebody still on a card: what doubt means here, one thing at a time. */
  doubt: "Si dudás, deslizá a la izquierda. No pasa nada.",
  sounds: "Si te suena pero no sabés qué significa, también va a la izquierda.",
  time: "No hay apuro. Tomate tu tiempo.",

  /** Somebody who stopped answering altogether. */
  here: "Sigo acá. Cuando quieras, seguimos.",
  waiting: "Acá estoy. Seguimos cuando quieras.",

  /** Several not known in a row, which is the moment it starts to weigh. */
  unknown: "No te preocupes por las que no conocés. Para eso estamos.",

  half: "Vas por la mitad. Buen ritmo.",
  almost: "Ya casi terminamos.",
  done: "Listo. Ya tengo una idea de cuánto sabés.",
} as const;

export type MeasureLine = keyof typeof MEASURE_LINES;

export function measureLine(key: unknown): string | null {
  return typeof key === "string" && Object.hasOwn(MEASURE_LINES, key)
    ? MEASURE_LINES[key as MeasureLine]
    : null;
}
