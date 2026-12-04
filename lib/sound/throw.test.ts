import { describe, expect, it } from "vitest";

import { voicing } from "./throw";

const middle = () => 0.5;

describe("voicing", () => {
  it("plays a slow drag as the recording is", () => {
    const slow = voicing({ side: "right", speed: 0.2, sinceLastMs: null }, middle);
    expect(slow.rate).toBeCloseTo(1);
    expect(slow.brightDb).toBeCloseTo(1);
  });

  it("plays a flick faster, brighter and louder", () => {
    const slow = voicing({ side: "right", speed: 0.2, sinceLastMs: null }, middle);
    const flick = voicing({ side: "right", speed: 3, sinceLastMs: null }, middle);
    expect(flick.rate).toBeCloseTo(1.22);
    expect(flick.brightDb).toBeGreaterThan(slow.brightDb);
    expect(flick.gainDb).toBeGreaterThan(slow.gainDb);
  });

  it("sounds the same for yes and for no, only on its own side", () => {
    const yes = voicing({ side: "right", speed: 1, sinceLastMs: null }, middle);
    const no = voicing({ side: "left", speed: 1, sinceLastMs: null }, middle);
    expect({ ...no, pan: 0 }).toEqual({ ...yes, pan: 0 });
    expect(no.pan).toBe(-yes.pan);
  });

  it("quiets and tightens a card answered right after another", () => {
    const first = voicing({ side: "right", speed: 1, sinceLastMs: null }, middle);
    const next = voicing({ side: "right", speed: 1, sinceLastMs: 300 }, middle);
    const later = voicing({ side: "right", speed: 1, sinceLastMs: 2000 }, middle);
    expect(next.gainDb).toBeLessThan(first.gainDb);
    expect(next.rate).toBeGreaterThan(first.rate);
    expect(later).toEqual(first);
  });

  it("never plays two like throws exactly alike", () => {
    const one = voicing({ side: "right", speed: 1, sinceLastMs: null }, () => 0.1);
    const two = voicing({ side: "right", speed: 1, sinceLastMs: null }, () => 0.9);
    expect(one.rate).not.toBe(two.rate);
    expect(Math.abs(one.rate - two.rate)).toBeLessThan(0.05);
  });

  it("gives a button a throw of middling strength", () => {
    const pressed = voicing({ side: "right", sinceLastMs: null }, middle);
    expect(pressed.rate).toBeGreaterThan(1);
    expect(pressed.rate).toBeLessThan(1.22);
  });
});
