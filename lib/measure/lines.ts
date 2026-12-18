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
   * known. Writing is named, since that is where the answer goes; the
   * microphone needs no saying.
   */
  explain: "Ahora escribí qué significa cada palabra.",
  /**
   * The same card, when the words are ones the person already said they know:
   * the measurement ends checking a few of their own yeses, and saying so
   * tells them why a word they just claimed comes back.
   */
  verify: "Ahora, de las que dijiste que conocés, escribí qué significan.",
  /** The same word again, because the first answer showed nothing either way. */
  again: "Decilo de otra forma.",
  /**
   * A card of meanings pulled right, as a known word is: what answers it is
   * the meaning. Three ways of saying it, taken in turn, so pulling again is
   * not met with the same sentence. Writing is named, because it tells
   * somebody lost where the answer goes; the microphone is not, it explains
   * itself.
   */
  tell: "Escribí qué significa.",
  tell_2: "Escribí qué quiere decir esta palabra.",
  tell_3: "Escribí con tus palabras qué significa.",
  /** Several answers in a row that could not be read: typing may go better. */
  type: "Si preferís, escribilo.",

  /** Somebody who stopped answering altogether. */
  here: "Seguimos cuando quieras.",
  waiting: "Acá estoy.",

  /** Several not known in a row, which is the moment it starts to weigh. */
  unknown: "No pasa nada si no las conocés.",

  /**
   * The result, said in one line: the level and nothing else (Joaquin, 17/dic:
   * "simplemente quiero que diga 'Tu nivel es X' la voz y ya"). The level's
   * name is the one the screen shows big.
   */
  level_A0: "Recién estás empezando.",
  level_A1: "Tu nivel es principiante.",
  level_A2: "Tu nivel es básico.",
  level_B1: "Tu nivel es intermedio.",
  level_B2: "Tu nivel es intermedio alto.",
  level_C1: "Tu nivel es avanzado.",
  level_C2: "Tu nivel es muy avanzado.",
  /**
   * How much of their level they know, said after the level and rounded to
   * the ten: the screen shows the number, the voice says about where it is.
   */
  share_10: "Conocés cerca del 10% de las palabras de ese nivel.",
  share_20: "Conocés cerca del 20% de las palabras de ese nivel.",
  share_30: "Conocés cerca del 30% de las palabras de ese nivel.",
  share_40: "Conocés cerca del 40% de las palabras de ese nivel.",
  share_50: "Conocés cerca de la mitad de las palabras de ese nivel.",
  share_60: "Conocés cerca del 60% de las palabras de ese nivel.",
  share_70: "Conocés cerca del 70% de las palabras de ese nivel.",
  share_80: "Conocés cerca del 80% de las palabras de ese nivel.",
  share_90: "Conocés cerca del 90% de las palabras de ese nivel.",
  above: "Lo que vi está un poco más arriba de lo que dijiste.",
  same: "Lo que vi coincide con lo que dijiste.",
  below: "Lo que vi está un poco más abajo de lo que dijiste.",
  scope:
    "Esto es vocabulario. Cómo hablás y cómo entendés lo vemos en la charla y en las clases.",
  check: "Si querés, comprobalo.",
  /**
   * The way on from the result, said once they have been still a while with
   * their level: what comes, asked and not announced, and then the gesture,
   * without hurry (Joaquin's words, 17/dic). The screen does not write this;
   * the voice is where it is told.
   */
  invite: "¿Seguimos con una entrevista para conocernos mejor? Tocá el botón cuando quieras.",

  half: "Vas por la mitad.",
  almost: "Ya casi terminamos.",
  /**
   * Not said since 17/dic (Joaquin): the cards end on the dial and the next
   * thing heard is the level. Kept as what `afterAnswer` returns when the
   * cards are over, which is how the screen knows to end.
   */
  done: "Listo, ya tengo tu nivel.",
} as const;

export type MeasureLine = keyof typeof MEASURE_LINES;

export function measureLine(key: unknown): string | null {
  return typeof key === "string" && Object.hasOwn(MEASURE_LINES, key)
    ? MEASURE_LINES[key as MeasureLine]
    : null;
}
