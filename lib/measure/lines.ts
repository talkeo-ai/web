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
   * The result, said in three parts and an invitation: where the vocabulary
   * stands, how that sits with what they said of themselves, and what was not
   * looked at. The text of each level is the one the screen shows.
   */
  level_A0:
    "Todavía no pudimos sostener ningún nivel: conociste pocas de las palabras más comunes. Es un punto de partida, no un techo.",
  level_A1:
    "Tu vocabulario está en A1. Conocés las palabras más básicas; las de todos los días todavía se te escapan.",
  level_A2:
    "Tu vocabulario está en A2. Las palabras de todos los días las tenés; las del trabajo y las de temas más amplios, todavía no.",
  level_B1:
    "Tu vocabulario está en B1. Te alcanza para casi todo lo cotidiano; en los temas más variados te faltan palabras.",
  level_B2:
    "Tu vocabulario está en B2. Las palabras de todos los días y del trabajo las tenés; en las menos frecuentes te empezás a perder.",
  level_C1:
    "Tu vocabulario está en C1. Tenés palabras para casi todo; te faltan algunas muy específicas o poco comunes.",
  level_C2:
    "Tu vocabulario está en C2. Conocés hasta palabras que mucha gente que habla inglés no usa. Lo que falta es muy poco.",
  above: "Lo que vi está un poco más arriba de lo que dijiste.",
  same: "Lo que vi coincide con lo que dijiste.",
  below: "Lo que vi está un poco más abajo de lo que dijiste.",
  scope:
    "Esto es vocabulario. Cómo hablás y cómo entendés lo vemos en la charla y en las clases.",
  check: "Si querés, comprobalo.",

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
