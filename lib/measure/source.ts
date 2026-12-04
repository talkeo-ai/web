import { DECK_SIZE, bandShown, nextWord, type Answer, type Band, type Pos } from "./deck";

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

/** A word and the meanings to choose between. */
export type MeaningCard = {
  kind: "meaning";
  id: string;
  word: string;
  options: { id: string; text: string }[];
};

/** A word whose meaning the person says, typing it or speaking it. */
export type ExplainCard = { kind: "explain"; id: string; word: string };

export type MeasureCard = WordCard | MeaningCard | ExplainCard;

export type Reply =
  /** "unsure" claims neither. It is not a no. */
  | { kind: "word"; answer: "yes" | "no" | "unsure" }
  /** `null` is "none of these". */
  | { kind: "meaning"; optionId: string | null }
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
 * The list in the page. Nothing leaves the browser and nothing is kept: the
 * deck for trying the screen, and what a deployment with no service shows.
 * It has no card of meanings, and takes "unsure" as a word not known.
 */
export function localSource(from: Answer[] = []): MeasureSource {
  let answers = from;

  const step = (): Step => {
    const word = nextWord(answers);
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

/** How long to wait before asking again, and how many times. */
const RETRY_MS = [400, 1200, 3000];

export class MeasureUnreachable extends Error {
  constructor() {
    super("the measurement could not be reached");
  }
}

/**
 * The service's cards. The first one arrives with the page's opening call;
 * each answer after it is one trip that gives the answer and brings the next
 * card back.
 *
 * A trip that fails is made again. The service keeps the card that is out
 * until it is answered and refuses an answer to any other, so asking twice
 * can neither skip a card nor count one twice.
 */
export function coreSource(first: Step, remote: Remote): MeasureSource {
  let last = first;

  return {
    open: async () => last,
    answer: async (card, reply, latencyMs) => {
      for (let attempt = 0; ; attempt += 1) {
        const step = await remote.answer(card.id, reply, latencyMs).catch(() => null);
        if (step) {
          last = step;
          return step;
        }
        const wait = RETRY_MS[attempt];
        if (wait === undefined) throw new MeasureUnreachable();
        await new Promise((resolve) => setTimeout(resolve, wait));
      }
    },
  };
}
