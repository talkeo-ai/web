import { describe, expect, it } from "vitest";

import { clock, nearestCorner } from "./call-card";

const room = { width: 1000, height: 800 };
const still = { x: 0, y: 0 };

describe("the corner the call's card goes to", () => {
  it("is the nearest one when it is set down", () => {
    expect(nearestCorner({ ...room, x: 900, y: 100, speed: still })).toBe(
      "top-right",
    );
    expect(nearestCorner({ ...room, x: 100, y: 700, speed: still })).toBe(
      "bottom-left",
    );
  });

  it("is the one it was thrown at, not the one it was let go near", () => {
    expect(
      nearestCorner({ ...room, x: 700, y: 100, speed: { x: -2, y: 0 } }),
    ).toBe("top-left");
  });
});

describe("the call's clock", () => {
  it("counts minutes and seconds in two figures", () => {
    expect(clock(0)).toBe("00:00");
    expect(clock(65)).toBe("01:05");
    expect(clock(3660)).toBe("61:00");
  });
});
