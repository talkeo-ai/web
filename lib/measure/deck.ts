/**
 * The words of the day-zero measurement, and what they add up to.
 *
 * ⚠ A stand-in. The measurement belongs to the service, which does not serve
 * cards yet; until it does, the screen draws from this list so the deck can
 * be built and judged. It keeps the shape of the real one so the swap is a
 * new source and not a new screen: bare words answered yes or no, a ladder
 * that starts at A2 and moves a band after two answers the same way, and an
 * invented word after every five real ones whose "yes" is a false alarm.
 * The level it gives is a rough floor, not the service's verdict.
 */

export const BANDS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type Band = (typeof BANDS)[number];

export type Word = {
  word: string;
  /** The band a real word belongs to; absent on an invented one. */
  band?: Band;
};

export const KNOBS = {
  total: 30,
  inventedEvery: 5,
  upAfter: 2,
  downAfter: 2,
  start: "A2" as Band,
};

export type Answer = { word: Word; known: boolean; latencyMs: number };

const real = (band: Band, words: string): Word[] =>
  words.split(" ").map((word) => ({ word, band }));

/**
 * Eight per band, so the ladder can stay on one for a while without running
 * dry. None looks like its Spanish translation: a word that is recognised by
 * its likeness is not a word that is known, and counting it would lift a
 * Spanish reader past where they are.
 */
export const REAL: Word[] = [
  ...real("A1", "house water friend happy eat morning cheap buy"),
  ...real("A2", "borrow journey careful neighbor angry luggage forget quiet"),
  ...real("B1", "achieve deserve crowded ashamed rely bother wage however"),
  ...real("B2", "reluctant thorough cope outcome keen nevertheless overwhelm awkward"),
  ...real("C1", "notwithstanding undermine hinder wary foster setback compelling thwart"),
  ...real("C2", "quandary cajole umbrage wistful beguile forlorn quibble uncanny"),
];

/**
 * Invented words, in the two shapes a guess takes: one that only looks
 * English, and one that looks like Spanish with an English ending. Somebody
 * answering by likeness says yes to the second kind and not to the first.
 */
export const INVENTED: Word[] = [
  { word: "flurbish" },
  { word: "aburrition" },
  { word: "plimter" },
  { word: "famosity" },
  { word: "glumber" },
  { word: "tranquilment" },
];

/** How many cards a whole run shows. */
export const DECK_SIZE = KNOBS.total;

const at = (band: Band) => BANDS.indexOf(band);

/** Where the ladder stands after these answers. Invented words never move it. */
export function runningBand(answers: Answer[]): Band {
  let index = at(KNOBS.start);
  let streak = 0;
  for (const answer of answers) {
    if (!answer.word.band) continue;
    streak = answer.known ? Math.max(streak, 0) + 1 : Math.min(streak, 0) - 1;
    if (streak >= KNOBS.upAfter) {
      index = Math.min(BANDS.length - 1, index + 1);
      streak = 0;
    } else if (streak <= -KNOBS.downAfter) {
      index = Math.max(0, index - 1);
      streak = 0;
    }
  }
  return BANDS[index]!;
}

/** The next word, or null when the deck is done. */
export function nextWord(answers: Answer[]): Word | null {
  if (answers.length >= KNOBS.total) return null;

  const used = new Set(answers.map((answer) => answer.word.word));
  const realSoFar = answers.filter((answer) => answer.word.band).length;
  const last = answers.at(-1);

  if (realSoFar > 0 && realSoFar % KNOBS.inventedEvery === 0 && last?.word.band) {
    const invented = INVENTED.find((word) => !used.has(word.word));
    if (invented) return invented;
  }

  // From the running band; if that one has run dry, from the nearest.
  const band = runningBand(answers);
  const nearest = [...BANDS].sort(
    (a, b) => Math.abs(at(a) - at(band)) - Math.abs(at(b) - at(band)) || at(a) - at(b),
  );
  for (const candidate of nearest) {
    const word = REAL.find((entry) => entry.band === candidate && !used.has(entry.word));
    if (word) return word;
  }
  return null;
}

export type Level = {
  band: Band;
  /** Real words said known, out of the real words shown. */
  known: number;
  shown: number;
  /** Invented words said known. */
  falseAlarms: number;
};

/**
 * The floor: the highest band where at least half the real words shown were
 * known, with every band under it at half or more too. A band the ladder
 * climbed over without stopping counts as held. False alarms take it down:
 * one band for any, two when half or more of the invented words were claimed.
 */
export function level(answers: Answer[]): Level {
  const shown = answers.filter((answer) => answer.word.band);
  const invented = answers.filter((answer) => !answer.word.band);
  const falseAlarms = invented.filter((answer) => answer.known).length;

  let floor = -1;
  for (let index = 0; index < BANDS.length; index++) {
    const here = shown.filter((answer) => answer.word.band === BANDS[index]);
    if (here.length === 0) {
      if (shown.some((answer) => at(answer.word.band!) > index && answer.known)) {
        floor = index;
        continue;
      }
      break;
    }
    if (here.filter((answer) => answer.known).length / here.length < 0.5) break;
    floor = index;
  }

  const share = invented.length ? falseAlarms / invented.length : 0;
  const drop = share >= 0.5 ? 2 : share > 0 ? 1 : 0;

  return {
    band: BANDS[Math.max(0, floor - drop)]!,
    known: shown.filter((answer) => answer.known).length,
    shown: shown.length,
    falseAlarms,
  };
}
