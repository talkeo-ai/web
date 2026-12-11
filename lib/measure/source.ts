import {
  DECK_SIZE,
  bandShown,
  nextWord,
  type Answer,
  type Band,
  type Pos,
} from "./deck";

/**
 * Where the cards come from, apart from the screen that plays them.
 *
 * There are two places: the service, which measures and keeps what it
 * measured, and the list in `deck.ts`, which lives in the page and keeps
 * nothing. The screen is the same over both. It asks for a card, gives the
 * answer, and is handed the next one; how the next one was chosen is not
 * something it can see.
 */

/** A bare word, answered by claiming it or not. */
export type WordCard = {
  kind: "word";
  id: string;
  word: string;
  /** What the list knows about its own words. The service sends none of it. */
  pos?: Pos;
  ipa?: string;
  band?: Band;
};

/**
 * A word whose meaning the person says, typing it or speaking it. It is the
 * only card of meanings there is. `askAgain` is the same word once more, and
 * `offerTyping` the service's way of saying that speaking is not being read.
 */
export type ExplainCard = {
  kind: "explain";
  id: string;
  word: string;
  askAgain?: boolean;
  offerTyping?: boolean;
  /** A word the person said they know, asked again to check the yes. */
  verify?: boolean;
};

export type MeasureCard = WordCard | ExplainCard;

export type Reply =
  /** "unsure" claims neither. It is not a no. */
  | { kind: "word"; answer: "yes" | "no" | "unsure" }
  /** `null` is "I do not know it". */
  | { kind: "explain"; text: string | null; via: "typed" | "spoken" };

/** The card to play, or none once it is over, and how far along that is. */
export type Step = {
  card: MeasureCard | null;
  answered: number;
  /** An estimate. The end is the card being null, never a count reached. */
  expected: number;
};

export interface MeasureSource {
  /** The card that is out. Asking again gives the same one. */
  open(): Promise<Step>;
  answer(card: MeasureCard, reply: Reply, latencyMs: number): Promise<Step>;
}

/**
 * A card of meanings to open the page's list on, for looking at that card:
 * as it first comes, asked a second time, or offering to type.
 */
export type ExplainSample = "explain" | "again" | "typing";

/**
 * The list in the page. Nothing leaves the browser and nothing is kept: the
 * deck for trying the screen, and what a deployment with no service shows.
 * It has no card of meanings of its own, and takes "unsure" as a word not
 * known. `sample` puts one card of meanings first, which is answered by
 * nobody: whatever is said to it, the list goes on.
 */
export function localSource(
  from: Answer[] = [],
  sample?: ExplainSample,
): MeasureSource {
  let answers = from;
  let sampling = sample !== undefined;

  const step = (): Step => {
    const word = nextWord(answers);
    if (word && sampling) {
      return {
        card: {
          kind: "explain",
          id: `sample:${word.word}`,
          word: word.word,
          askAgain: sample === "again",
          offerTyping: sample === "typing",
        },
        answered: answers.length,
        expected: DECK_SIZE,
      };
    }
    return {
      card: word
        ? {
            kind: "word",
            id: word.word,
            word: word.word,
            pos: word.pos,
            ipa: word.ipa,
            band: bandShown(word, answers),
          }
        : null,
      answered: answers.length,
      expected: DECK_SIZE,
    };
  };

  return {
    open: async () => step(),
    answer: async (card, reply, latencyMs) => {
      if (card.kind === "explain") {
        sampling = false;
        return step();
      }
      const word = nextWord(answers);
      if (word && word.word === card.id) {
        const known = reply.kind === "word" && reply.answer === "yes";
        answers = [...answers, { word, known, latencyMs }];
      }
      return step();
    },
  };
}

/** What the page needs from the server to play the service's cards. */
export type Remote = {
  answer(itemId: string, reply: Reply, latencyMs: number): Promise<Step | null>;
};

/**
 * How long one try is waited for. The service gives up on judging an
 * explanation by itself at five seconds and moves on, so a try that is still
 * out at nine is a trip that was lost and not an answer being thought about.
 */
export const ANSWER_WAIT_MS = 9_000;
/** A try that failed outright is made again after this, once. */
const RETRY_AFTER_MS = 400;

export class MeasureUnreachable extends Error {
  constructor() {
    super("the measurement could not be reached");
  }
}

/** The first trip to bring a step, or null when every one failed or the wait ran out. */
function firstStep(
  trips: Promise<Step | null>[],
  waitMs: number,
): Promise<Step | null> {
  return new Promise((resolve) => {
    let open = trips.length;
    const timer = setTimeout(() => resolve(null), waitMs);
    for (const trip of trips) {
      void trip.then((step) => {
        if (step) {
          clearTimeout(timer);
          resolve(step);
        } else if (--open === 0) {
          clearTimeout(timer);
          resolve(null);
        }
      });
    }
  });
}

/**
 * The service's cards. The first one arrives with the page's opening call;
 * each answer after it is one trip that gives the answer and brings the next
 * card back.
 *
 * A trip that fails or goes unanswered is made once more, quietly, with the
 * same answer, and the first one is still listened for: whichever lands first
 * is the card. The service keeps the card that is out until it is answered
 * and refuses an answer to any other, so asking twice can neither skip a card
 * nor count one twice. A second failure is the caller's to show.
 */
export function coreSource(first: Step, remote: Remote): MeasureSource {
  let last = first;

  return {
    open: async () => last,
    answer: async (card, reply, latencyMs) => {
      const trips: Promise<Step | null>[] = [];
      for (let attempt = 0; attempt < 2; attempt += 1) {
        trips.push(remote.answer(card.id, reply, latencyMs).catch(() => null));
        const step = await firstStep(trips, ANSWER_WAIT_MS);
        if (step) {
          last = step;
          return step;
        }
        if (attempt === 0)
          await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS));
      }
      throw new MeasureUnreachable();
    },
  };
}
