import { describe, expect, it } from "vitest";

import {
  BANDS,
  DECK_SIZE,
  INVENTED,
  bandShown,
  level,
  nextWord,
  runningBand,
  type Answer,
  type Band,
  type Word,
} from "./deck";

function play(knows: (word: Word) => boolean): Answer[] {
  const answers: Answer[] = [];
  for (let word = nextWord(answers); word; word = nextWord(answers)) {
    answers.push({ word, known: knows(word), latencyMs: 900 });
  }
  return answers;
}

const upTo = (band: Band) => (word: Word) =>
  word.band !== undefined && BANDS.indexOf(word.band) <= BANDS.indexOf(band);

describe("the stand-in deck", () => {
  it("shows a whole run and no word twice", () => {
    const answers = play(upTo("B1"));

    expect(answers).toHaveLength(DECK_SIZE);
    expect(new Set(answers.map((answer) => answer.word.word)).size).toBe(DECK_SIZE);
  });

  it("starts at A2 and puts an invented word after every five real ones", () => {
    const answers = play(upTo("B1"));

    expect(answers[0]!.word.band).toBe("A2");
    expect(answers[5]!.word.band).toBeUndefined();
    expect(answers[11]!.word.band).toBeUndefined();
    expect(answers.filter((answer) => !answer.word.band)).toHaveLength(5);
  });

  it("climbs after two yes in a row and comes down after two no", () => {
    const yes = (word: string, band: Band): Answer => ({
      word: { word, band, pos: "noun", ipa: "" },
      known: true,
      latencyMs: 0,
    });
    const no = (word: string, band: Band): Answer => ({ ...yes(word, band), known: false });

    expect(runningBand([yes("a", "A2")])).toBe("A2");
    expect(runningBand([yes("a", "A2"), yes("b", "A2")])).toBe("B1");
    expect(runningBand([no("a", "A2"), no("b", "A2")])).toBe("A1");
    expect(
      runningBand([
        yes("a", "A2"),
        { word: { word: "x", pos: "noun", ipa: "" }, known: true, latencyMs: 0 },
      ]),
    ).toBe("A2");
  });

  it("puts on an invented word the band the ladder stands on", () => {
    const climbed: Answer[] = ["a", "b"].map((word) => ({
      word: { word, band: "A2", pos: "noun", ipa: "" },
      known: true,
      latencyMs: 0,
    }));

    expect(bandShown(INVENTED[0]!, climbed)).toBe("B1");
    expect(bandShown({ word: "c", band: "C1", pos: "verb", ipa: "" }, climbed)).toBe("C1");
  });

  it.each(["A1", "A2", "B1", "B2", "C1"] as const)(
    "finds somebody who knows everything up to %s within a band",
    (band) => {
      const found = level(play(upTo(band))).band;

      expect(Math.abs(BANDS.indexOf(found) - BANDS.indexOf(band))).toBeLessThanOrEqual(1);
    },
  );

  it("takes the level down for saying yes to invented words", () => {
    const honest = level(play(upTo("B2")));
    const guessing = level(play((word) => upTo("B2")(word) || !word.band));

    expect(guessing.falseAlarms).toBeGreaterThan(0);
    expect(BANDS.indexOf(guessing.band)).toBeLessThan(BANDS.indexOf(honest.band));
  });

  it("has invented words in both shapes a guess takes", () => {
    expect(INVENTED.map((word) => word.word)).toEqual(
      expect.arrayContaining(["flurbish", "aburrition"]),
    );
  });
});
