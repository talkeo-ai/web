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
   * As the cards arrive: the last answer taken and what this is, then each
   * side as its own sentence, so the card can show it as it is named.
   */
  intro: "¡Perfecto! Ahora midamos tu nivel.",
  right: "Deslizá a la derecha si conocés la palabra.",
  left: "Y a la izquierda si no la conocés.",

  /**
   * Somebody still on a card. One idea to a line: they are thinking, and a
   * sentence that explains two things is one more thing to think about
   * (Joaquin, 4/dic).
   */
  doubt: "Si dudás, tocá el del medio.",
  sounds: "Ante la duda, el del medio.",
  time: "No hay apuro.",

  /**
   * The first card that asks what a word means instead of whether it is
   * known: said in their own words, spoken or typed.
   */
  explain: "Ahora contame qué significa. Podés hablar o escribir.",
  /** The same word again, because the first answer showed nothing either way. */
  again: "Decilo de otra forma.",
  /** Several answers in a row that could not be read: typing may go better. */
  type: "Si preferís, escribilo.",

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
