import { describe, expect, it } from "vitest";

import {
  AWAY_MS,
  DOUBT_MS,
  OPENING,
  UNKNOWN_RUN,
  afterAnswer,
  points,
  whileWaiting,
  yields,
  type Run,
} from "./coach";
import type { MeasureLine } from "./lines";

/** A deck of thirty, somewhere along it, with nothing else going on. */
const at = (answered: number, more: Partial<Run> = {}): Run => ({
  answered,
  expected: 30,
  unknownRun: 0,
  over: false,
  ...more,
});
const said = (...lines: MeasureLine[]) => new Set<MeasureLine>(lines);

describe("when the voice speaks during the word cards", () => {
  it("says nothing over a card that is simply being answered", () => {
    for (const count of [1, 5, 9, 20]) {
      expect(afterAnswer(at(count), said())).toBeNull();
    }
    expect(whileWaiting(DOUBT_MS - 1, said(), said())).toBeNull();
  });

  it("marks the middle and the last stretch, once each", () => {
    expect(afterAnswer(at(15), said())).toBe("half");
    expect(afterAnswer(at(15), said("half"))).toBeNull();
    expect(afterAnswer(at(25), said("half"))).toBe("almost");
    expect(afterAnswer(at(25), said("half", "almost"))).toBeNull();
  });

  it("reads the marks off however long this deck is expected to be", () => {
    expect(afterAnswer(at(15, { expected: 52 }), said())).toBeNull();
    expect(afterAnswer(at(26, { expected: 52 }), said())).toBe("half");
    expect(afterAnswer(at(47, { expected: 52 }), said("half"))).toBe("almost");
  });

  it("still says a mark a couple of cards late, and then lets it go", () => {
    expect(afterAnswer(at(17), said())).toBe("half");
    expect(afterAnswer(at(18), said())).toBeNull();
  });

  it("ends the deck when no card follows, wherever the count stands", () => {
    expect(afterAnswer(at(30, { over: true }), said("half", "almost", "unknown"))).toBe("done");
    expect(afterAnswer(at(21, { over: true }), said())).toBe("done");
  });

  it("does not end a deck that ran past what was expected", () => {
    expect(afterAnswer(at(31), said("half", "almost"))).toBeNull();
  });

  it("says it does not matter after several not known in a row, once", () => {
    expect(afterAnswer(at(7, { unknownRun: UNKNOWN_RUN - 1 }), said())).toBeNull();
    expect(afterAnswer(at(7, { unknownRun: UNKNOWN_RUN }), said())).toBe("unknown");
    expect(afterAnswer(at(7, { unknownRun: UNKNOWN_RUN }), said("unknown"))).toBeNull();
  });

  it("says how to answer the first card that asks to say a meaning, once, and stops for the answer", () => {
    expect(afterAnswer(at(15, { explainNext: true }), said())).toBe("explain");
    expect(afterAnswer(at(15, { explainNext: true }), said("explain"))).toBe("half");
    expect(yields("explain")).toBe(true);
    expect(points("explain")).toBeNull();
  });

  it("introduces checking their own yeses with its own line, and only one introduction is said", () => {
    const checking = at(15, { explainNext: true, verifyNext: true });
    expect(afterAnswer(checking, said())).toBe("verify");
    expect(afterAnswer(checking, said("verify"))).toBe("half");
    expect(afterAnswer(checking, said("explain"))).toBe("half");
    expect(afterAnswer(at(15, { explainNext: true }), said("verify"))).toBe("half");
    expect(yields("verify")).toBe(true);
  });

  it("asks for another way when the same word comes back, and offers typing, each once and before the rest", () => {
    expect(afterAnswer(at(15, { explainNext: true, askAgain: true }), said())).toBe("again");
    expect(afterAnswer(at(15, { explainNext: true, askAgain: true }), said("again"))).toBe("explain");
    expect(afterAnswer(at(15, { explainNext: true, offerTyping: true }), said())).toBe("type");
    expect(afterAnswer(at(15, { explainNext: true, offerTyping: true }), said("type", "explain"))).toBe("half");
    expect(yields("again")).toBe(true);
    expect(yields("type")).toBe(true);
    expect(points("again")).toBeNull();
  });

  it("only tells a card that is being explained that there is no hurry", () => {
    expect(whileWaiting(DOUBT_MS, said(), said(), "explain")).toBe("time");
  });

  it("takes a card nobody answers as doubt first, one thing at a time", () => {
    expect(whileWaiting(DOUBT_MS, said(), said())).toBe("doubt");
    expect(whileWaiting(DOUBT_MS, said(), said("doubt"))).toBe("sounds");
    expect(whileWaiting(DOUBT_MS, said(), said("doubt", "sounds"))).toBe("time");
  });

  it("does not send a doubt to an answer a card of meanings does not have", () => {
    expect(whileWaiting(DOUBT_MS, said(), said(), "explain")).toBe("time");
    expect(whileWaiting(DOUBT_MS, said(), said("time"), "explain")).toBeNull();
    expect(whileWaiting(AWAY_MS, said(), said("time"), "explain")).toBe("here");
  });

  it("then takes it as having stopped, and after that leaves them alone", () => {
    const onCard = said("doubt");

    expect(whileWaiting(AWAY_MS - 1, onCard, said("doubt"))).toBeNull();
    expect(whileWaiting(AWAY_MS, onCard, said("doubt"))).toBe("here");
    expect(whileWaiting(AWAY_MS * 100, said("doubt", "here"), said("doubt", "here"))).toBeNull();
  });

  it("has nothing about doubt left to say once it has all been said", () => {
    const all = said("doubt", "sounds", "time");

    expect(whileWaiting(DOUBT_MS, said(), all)).toBeNull();
    expect(whileWaiting(AWAY_MS, said(), all)).toBe("here");
    expect(whileWaiting(AWAY_MS, said(), said("doubt", "sounds", "time", "here"))).toBe("waiting");
    expect(
      whileWaiting(AWAY_MS, said(), said("doubt", "sounds", "time", "here", "waiting")),
    ).toBeNull();
  });

  it("stops for an answer what was said about answering, and nothing else", () => {
    expect(yields("right")).toBe(true);
    expect(yields("left")).toBe(true);
    expect(yields("intro")).toBe(false);
    expect(yields("doubt")).toBe(true);
    expect(yields("here")).toBe(true);
    expect(yields("half")).toBe(false);
    expect(yields("unknown")).toBe(false);
    expect(yields("done")).toBe(false);
  });

  it("opens with what this is, then names each side in its own sentence", () => {
    expect(OPENING).toEqual(["intro", "right", "left"]);
    expect(points("intro")).toBeNull();
    expect(points("right")?.toward).toBe("right");
    expect(points("left")?.toward).toBe("left");
  });

  it("leans the card only for the lines that name a side", () => {
    const others = ["doubt", "sounds", "time", "again", "type", "here", "waiting", "unknown", "half", "almost", "done"] as const;
    for (const line of others) {
      expect(points(line)).toBeNull();
    }
  });
});
