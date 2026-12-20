import { describe, expect, it } from "vitest";

import { SEEKS_HEARD, seekVoicing, stepVoicing } from "./dial";

const middle = () => 0.5;

describe("the needle looking for the level", () => {
  it("knocks higher the further up the level, and to its side", () => {
    const low = seekVoicing(-60, 0, middle)!;
    const high = seekVoicing(60, 0, middle)!;
    expect(high.rate).toBeGreaterThan(low.rate);
    expect(low.pan).toBeLessThan(0);
    expect(high.pan).toBe(-low.pan);
  });

  it("gets quieter with each try and then stops", () => {
    const first = seekVoicing(10, 0, middle)!;
    const third = seekVoicing(10, 2, middle)!;
    expect(third.gainDb).toBeLessThan(first.gainDb);
    expect(seekVoicing(10, SEEKS_HEARD - 1, middle)).not.toBeNull();
    expect(seekVoicing(10, SEEKS_HEARD, middle)).toBeNull();
  });

  it("never knocks twice exactly alike", () => {
    expect(seekVoicing(10, 0, () => 0.1)).not.toEqual(seekVoicing(10, 0, () => 0.9));
  });
});

describe("the climb to their level", () => {
  it("goes up a tone a level", () => {
    const one = stepVoicing(1, 4);
    const two = stepVoicing(2, 4);
    expect(two.rate / one.rate).toBeCloseTo(2 ** (2 / 12));
  });

  it("ends a tone under the level's first note, however long the climb", () => {
    expect(stepVoicing(1, 2).rate).toBeCloseTo(stepVoicing(4, 5).rate);
    expect(stepVoicing(4, 5).rate * 780 * 2 ** (2 / 12)).toBeCloseTo(880);
  });
});
