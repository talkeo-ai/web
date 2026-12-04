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
   * As the cards arrive: the last answer taken and what this is, nothing
   * more. The screen says how to answer; the voice does not repeat it to
   * somebody who is already answering (Joaquin, 4/dic).
   */
  intro: "¡Perfecto! Ahora midamos tu nivel.",

  /**
   * Somebody still on the first card, who may not know how to answer: each
   * side as its own sentence, so the card can show it as it is named.
   */
  right: "Deslizá a la derecha si conocés la palabra.",
  left: "Y a la izquierda si no.",

  /**
   * Somebody still on a card. One idea to a line: they are thinking, and a
   * sentence that explains two things is one more thing to think about
   * (Joaquin, 4/dic).
   */
  doubt: "Si dudás, deslizá a la izquierda.",
  sounds: "Ante la duda, a la izquierda.",
  time: "No hay apuro.",

  /** Somebody who stopped answering altogether. */
  here: "Seguimos cuando quieras.",
  waiting: "Acá estoy.",

  /** Several not known in a row, which is the moment it starts to weigh. */
  unknown: "No pasa nada si no las conocés.",

  half: "Vas por la mitad.",
  almost: "Ya casi terminamos.",
  done: "Listo, ya tengo tu nivel.",
} as const;

export type MeasureLine = keyof typeof MEASURE_LINES;

export function measureLine(key: unknown): string | null {
  return typeof key === "string" && Object.hasOwn(MEASURE_LINES, key)
    ? MEASURE_LINES[key as MeasureLine]
    : null;
}
