import { describe, expect, it } from "vitest";

import type { MeasureResult } from "@/core/contracts";

import { MEASURE_LINES } from "./lines";
import {
  LEVEL_NAME,
  compare,
  comparisonSentence,
  doubtSentences,
  levelSentence,
  movedSentence,
  outcomeSentence,
  rangeSentence,
  spokenLines,
} from "./result";

const result = (more: Partial<MeasureResult> = {}): MeasureResult => ({
  schema_version: 1,
  estimate: "B2",
  floor: "B1",
  ceiling: "C1",
  bands: [],
  cards: 30,
  explanations_settled: 5,
  level_from_yesno_only: false,
  not_measured: ["conversation", "listening"],
  self_rating: "simple",
  doubts: [],
  ...more,
});

describe("what did not hang together", () => {
  it("says each doubt the service sent, in plain words", () => {
    const lines = doubtSentences(result({ doubts: ["invented_word_claimed", "many_yeses_wrong"] }));
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("no existe");
    expect(lines[1]).toContain("no las pudiste explicar");
  });

  it("says nothing of a doubt it has no sentence for, nor when there are none", () => {
    expect(doubtSentences(result({ doubts: ["something_new"] }))).toEqual([]);
    expect(doubtSentences(result())).toEqual([]);
  });
});

describe("what the result says", () => {
  it("has a sentence for every level and says it the way the voice does", () => {
    for (const level of ["A0", "A1", "A2", "B1", "B2", "C1", "C2"] as const) {
      expect(levelSentence(level).length).toBeGreaterThan(20);
      expect(LEVEL_NAME[level]).toBeTruthy();
    }
    expect(levelSentence("B2")).toBe(MEASURE_LINES.level_B2);
    expect(levelSentence("B2")).toContain("en las menos frecuentes te empezás a perder");
  });

  it("says a level nobody sustained as a start and not as a failure", () => {
    expect(levelSentence(null)).toBe(MEASURE_LINES.level_A0);
    expect(levelSentence(null)).not.toMatch(/no sab|mal/i);
  });

  it("says where it could be only when it is a range", () => {
    expect(rangeSentence(result())).toContain("entre intermedio y avanzado");
    expect(rangeSentence(result({ floor: "B2", ceiling: "B2" }))).toBeNull();
    expect(rangeSentence(result({ floor: null, ceiling: null }))).toBeNull();
  });

  it("compares what was seen with what they said of themselves", () => {
    expect(compare(result({ self_rating: "words" }))?.way).toBe("above");
    expect(compare(result({ self_rating: "topics" }))?.way).toBe("same");
    expect(compare(result({ self_rating: "detail" }))?.way).toBe("below");
    expect(comparisonSentence(compare(result({ self_rating: "words" }))!)).toBe(
      'Vos dijiste "Sé algunas palabras y frases". Lo que vi está un poco más arriba.',
    );
  });

  it("says nothing of the comparison with an answer it does not know", () => {
    expect(compare(result({ self_rating: null }))).toBeNull();
    expect(compare(result({ self_rating: "me_defiendo" }))).toBeNull();
  });

  it("speaks the three parts and then invites, and leaves out what it cannot say", () => {
    expect(spokenLines(result({ self_rating: "words" }))).toEqual([
      "level_B2",
      "above",
      "scope",
      "check",
    ]);
    expect(spokenLines(result({ self_rating: null, not_measured: [] }))).toEqual([
      "level_B2",
      "check",
    ]);
    expect(MEASURE_LINES.check).toBe("Si querés, comprobalo.");
  });

  it("reports a band as what they know of what was real", () => {
    expect(outcomeSentence({ band: "B1", known_count: 5, real_count: 6 })).toBe(
      "B1: conocés 5 de 6.",
    );
  });

  it("says the level moved, or why it did not with their numbers", () => {
    const outcome = { band: "B1", known_count: 5, real_count: 6 };
    expect(movedSentence("A2", "B1", outcome)).toBe("Con esto, tu nivel queda en B1.");
    expect(movedSentence("B1", "B1", outcome)).toBe(
      "Con esto, tu nivel sigue en B1: en B1 conociste 5 de 6.",
    );
    expect(movedSentence(null, null, outcome)).toBe(
      "Con esto, tu nivel sigue igual: en B1 conociste 5 de 6.",
    );
  });
});
