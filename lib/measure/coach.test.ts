import { describe, expect, it } from "vitest";

import {
  AWAY_MS,
  DOUBT_MS,
  HOW,
  OPENING,
  UNKNOWN_RUN,
  afterAnswer,
  points,
  whileWaiting,
  yields,
} from "./coach";
import { DECK_SIZE, type Answer } from "./deck";
import type { MeasureLine } from "./lines";

const answer = (known: boolean): Answer => ({
  word: { word: "x", band: "A2", pos: "noun", ipa: "" },
  known,
  latencyMs: 900,
});
const answers = (count: number, known = true) => Array.from({ length: count }, () => answer(known));
const said = (...lines: MeasureLine[]) => new Set<MeasureLine>(lines);

describe("when the voice speaks during the word cards", () => {
  it("says nothing over a card that is simply being answered", () => {
    for (const count of [1, 5, 9, 20]) {
      expect(afterAnswer(answers(count), said())).toBeNull();
    }
    expect(whileWaiting(DOUBT_MS - 1, said(), said())).toBeNull();
  });

  it("marks the middle and the last stretch, once each", () => {
    expect(afterAnswer(answers(15), said())).toBe("half");
    expect(afterAnswer(answers(15), said("half"))).toBeNull();
    expect(afterAnswer(answers(25), said("half"))).toBe("almost");
    expect(afterAnswer(answers(25), said("half", "almost"))).toBeNull();
  });

  it("still says a mark a couple of cards late, and then lets it go", () => {
    expect(afterAnswer(answers(17), said())).toBe("half");
    expect(afterAnswer(answers(18), said())).toBeNull();
  });

  it("always ends the deck", () => {
    expect(afterAnswer(answers(DECK_SIZE), said("half", "almost", "unknown"))).toBe("done");
  });

  it("says it does not matter after several not known in a row, once", () => {
    const run = [...answers(3), ...answers(UNKNOWN_RUN, false)];

    expect(afterAnswer(run.slice(0, -1), said())).toBeNull();
    expect(afterAnswer(run, said())).toBe("unknown");
    expect(afterAnswer(run, said("unknown"))).toBeNull();
    expect(afterAnswer([...run, answer(true)], said())).toBeNull();
  });

  it("takes a card nobody answers as doubt first, one thing at a time", () => {
    expect(whileWaiting(DOUBT_MS, said(), said())).toBe("doubt");
    expect(whileWaiting(DOUBT_MS, said(), said("doubt"))).toBe("sounds");
    expect(whileWaiting(DOUBT_MS, said(), said("doubt", "sounds"))).toBe("time");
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
    for (const line of HOW) expect(yields(line)).toBe(true);
    expect(yields(OPENING)).toBe(false);
    expect(yields("doubt")).toBe(true);
    expect(yields("here")).toBe(true);
    expect(yields("half")).toBe(false);
    expect(yields("unknown")).toBe(false);
    expect(yields("done")).toBe(false);
  });

  it("explains how to answer only to somebody who stays on the first card", () => {
    expect(whileWaiting(DOUBT_MS - 1, said(), said("intro"), true)).toBeNull();
    expect(whileWaiting(DOUBT_MS, said(), said("intro"), true)).toBe("right");
    expect(whileWaiting(DOUBT_MS, said("right"), said("intro", "right", "left"), true)).toBeNull();
    expect(whileWaiting(AWAY_MS, said("right"), said("intro", "right", "left"), true)).toBe("here");
    expect(whileWaiting(DOUBT_MS, said(), said("intro"))).toBe("doubt");
  });

  it("names each side in its own sentence, and the card can point there", () => {
    expect(HOW).toEqual(["right", "left"]);
    expect(points("intro")).toBeNull();
    expect(points("right")?.toward).toBe("right");
    expect(points("left")?.toward).toBe("left");
  });

  it("points the card to the left on the lines that send a doubt there", () => {
    expect(points("doubt")?.toward).toBe("left");
    expect(points("sounds")?.toward).toBe("left");
    for (const line of ["time", "here", "waiting", "unknown", "half", "almost", "done"] as const) {
      expect(points(line)).toBeNull();
    }
  });
});
