import type { MeasureLine } from "./lines";

/**
 * When the voice speaks during the word cards, decided apart from the screen
 * so it can be read and tested as a list of rules.
 *
 * The cards are answered in a rhythm, and a voice over every card would be a
 * voice over the measurement. So it speaks when something calls for it: the
 * cards just arrived (what to do), the person stopped (doubt first, absence
 * later), the answers started to weigh (several not known in a row), the
 * cards changed (the first one that asks for a meaning), or the deck reached
 * a mark. Each line is said
 * once in a run, and a card that is not being answered gets at most one line
 * about doubt and one about absence, so somebody who walked away is not
 * talked at for as long as they are gone.
 */

/** How long on one card, with the voice quiet, reads as doubt. */
export const DOUBT_MS = 25_000;
/** And how long reads as having stopped. Counted from the last thing said. */
export const AWAY_MS = 30_000;
/** Not known this many times in a row before the voice says it does not matter. */
export const UNKNOWN_RUN = 4;
/** A mark missed because the voice was busy can still be said this many cards on. */
const LATE_BY = 2;

/** How many cards from the end "almost" is said. */
const ALMOST_LEFT = 5;

/**
 * What is said as the cards arrive, in order: what this is, and then each
 * side. Joaquin tried it without the two sides and asked for them back
 * (4/dic): he likes being told what is about to happen and how.
 */
export const OPENING: readonly MeasureLine[] = ["intro", "right", "left"];
/** The part of it that is about how to answer. */
const HOW: readonly MeasureLine[] = ["right", "left", "explain", "verify", "again", "type"];
const DOUBTS: readonly MeasureLine[] = ["doubt", "sounds", "time"];
/** The ones that name the answer for a doubt, which only a bare word has. */
const TO_THE_MIDDLE: readonly MeasureLine[] = ["doubt", "sounds"];
const AWAYS: readonly MeasureLine[] = ["here", "waiting"];

export type Said = ReadonlySet<MeasureLine>;

/** Where the cards stand once an answer is in and what follows it is known. */
export type Run = {
  answered: number;
  /** How many the deck is expected to have. An estimate: it can end sooner. */
  expected: number;
  /** How many "no" in a row, counting back from the last answer. */
  unknownRun: number;
  /** No card followed the answer. */
  over: boolean;
  /** The card that followed asks to say a meaning. */
  explainNext?: boolean;
  /** And the word is one the person said they know: their yeses are being checked. */
  verifyNext?: boolean;
  /** It is the same word again, because the last answer showed nothing either way. */
  askAgain?: boolean;
  /** It offers typing, after answers that could not be read. */
  offerTyping?: boolean;
};

/** What an answer calls for, if anything. The last one always calls for the end. */
export function afterAnswer(run: Run, said: Said): MeasureLine | null {
  if (run.over) return "done";

  // The way of answering just changed, which outranks any mark.
  if (run.askAgain && !said.has("again")) return "again";
  if (run.offerTyping && !said.has("type")) return "type";
  // One introduction to the card of meanings: the one that says why, when it is why.
  const introduced = said.has("explain") || said.has("verify");
  if (run.explainNext && run.verifyNext && !introduced) return "verify";
  if (run.explainNext && !introduced) return "explain";

  const half = Math.floor(run.expected / 2);
  const almost = run.expected - ALMOST_LEFT;
  const { answered } = run;
  if (!said.has("half") && answered >= half && answered <= half + LATE_BY) return "half";
  if (!said.has("almost") && answered >= almost && answered <= almost + LATE_BY) return "almost";

  if (!said.has("unknown") && run.unknownRun >= UNKNOWN_RUN) return "unknown";

  return null;
}

/**
 * What a card that is not being answered calls for. `idleMs` is how long it
 * has been waiting with the voice quiet, and `onCard` what was already said
 * to it. A card of meanings has no answer for a doubt to be sent to, so it is
 * only told there is no hurry.
 */
export function whileWaiting(
  idleMs: number,
  onCard: Said,
  said: Said,
  card: "word" | "explain" = "word",
): MeasureLine | null {
  if (AWAYS.some((line) => onCard.has(line))) return null;

  if (!DOUBTS.some((line) => onCard.has(line))) {
    const doubt = DOUBTS.find(
      (line) => !said.has(line) && (card === "word" || !TO_THE_MIDDLE.includes(line)),
    );
    if (doubt) return idleMs >= DOUBT_MS ? doubt : null;
  }

  const away = AWAYS.find((line) => !said.has(line));
  return away && idleMs >= AWAY_MS ? away : null;
}

/**
 * Whether a line is about how to answer or about not answering, and so has
 * nothing left to say once an answer comes: the voice stops for it instead of
 * finishing a sentence about a doubt that is over, or explaining a gesture
 * that was just made.
 */
export function yields(line: MeasureLine): boolean {
  return HOW.includes(line) || DOUBTS.includes(line) || AWAYS.includes(line);
}

/**
 * The side a line names and how far into the line it is named, so the card
 * can lean that way as the word is heard rather than before or after it.
 * The delays are read off the lines as the voice says them today; a voice
 * that speaks at another pace moves them.
 */
const POINTS: Partial<Record<MeasureLine, { toward: "left" | "right"; afterMs: number }>> = {
  right: { toward: "right", afterMs: 450 },
  left: { toward: "left", afterMs: 150 },
};

export function points(line: MeasureLine): { toward: "left" | "right"; afterMs: number } | null {
  return POINTS[line] ?? null;
}
