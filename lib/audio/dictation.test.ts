import { describe, expect, it } from "vitest";

import { DICTATION_RATE, hear, loudness, textOf, toPcm16, type Heard } from "./dictation";

const nothing: Heard = { settled: "", guess: "" };

describe("what a dictation has heard so far", () => {
  it("replaces what is still being heard and adds what will not change", () => {
    let heard = hear(nothing, { type: "transcript", delta: "es un", is_final: false });
    expect(textOf(heard)).toBe("es un");

    heard = hear(heard, { type: "transcript", delta: "es un so", is_final: false });
    expect(textOf(heard)).toBe("es un so");

    heard = hear(heard, { type: "transcript", delta: "es un sótano", is_final: true });
    heard = hear(heard, { type: "transcript", delta: " donde", is_final: false });
    expect(heard).toEqual({ settled: "es un sótano", guess: " donde" });
    expect(textOf(heard)).toBe("es un sótano donde");
  });

  it("is left as it was by anything that is not words", () => {
    const heard: Heard = { settled: "un sótano", guess: "" };

    for (const message of [null, "done", { type: "done" }, { type: "transcript" }, { delta: "x" }]) {
      expect(hear(heard, message)).toBe(heard);
    }
  });

  it("reads as one line, the way it would have been typed", () => {
    expect(textOf({ settled: "  es  un ", guess: " sótano \n" })).toBe("es un sótano");
  });
});

describe("the microphone's samples as they are sent", () => {
  it("keeps every sample of audio that is already at the rate", () => {
    const pcm = toPcm16(new Float32Array([0, 0.5, -0.5, 1, -1]), DICTATION_RATE);

    expect(Array.from(pcm)).toEqual([0, 16384, -16384, 32767, -32768]);
  });

  it("brings a faster microphone down by the ratio of the two rates", () => {
    const second = new Float32Array(48_000).fill(0.25);

    const pcm = toPcm16(second, 48_000);
    expect(pcm).toHaveLength(DICTATION_RATE);
    expect(new Set(pcm)).toEqual(new Set([8192]));

    expect(toPcm16(new Float32Array(44_100), 44_100)).toHaveLength(DICTATION_RATE);
  });

  it("averages what it folds together instead of dropping it", () => {
    const pcm = toPcm16(new Float32Array([0.9, 0, 0, 0, 0.9, 0]), 48_000);

    expect(Array.from(pcm)).toEqual([9830, 9830]);
  });

  it("clips what is louder than full scale rather than wrapping it", () => {
    expect(Array.from(toPcm16(new Float32Array([4, -4]), DICTATION_RATE))).toEqual([32767, -32768]);
  });
});

describe("how loud the microphone is", () => {
  it("is nothing in silence, full when shouting, and in between for speech", () => {
    expect(loudness(new Float32Array(512))).toBe(0);
    expect(loudness(new Float32Array(512).fill(0.9))).toBe(1);

    const speech = loudness(new Float32Array(512).fill(0.05));
    expect(speech).toBeGreaterThan(0.2);
    expect(speech).toBeLessThan(0.8);
  });
});
