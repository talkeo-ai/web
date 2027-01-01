/** What the call's card works out: which corner it goes to, and its clock. */

export type Corner = "top-right" | "top-left" | "bottom-right" | "bottom-left";

/** How far ahead a throw is followed, so a flick reaches the far corner. */
const THROW_MS = 180;

/**
 * The corner the card goes to when it is let go of: the one nearest to where
 * it was heading. `x` and `y` are its middle, inside a room `width` by `height`.
 */
export function nearestCorner({
  x,
  y,
  speed,
  width,
  height,
}: {
  x: number;
  y: number;
  /** Pixels a millisecond. */
  speed: { x: number; y: number };
  width: number;
  height: number;
}): Corner {
  const right = x + speed.x * THROW_MS >= width / 2;
  const bottom = y + speed.y * THROW_MS >= height / 2;
  return `${bottom ? "bottom" : "top"}-${right ? "right" : "left"}`;
}

/** 65 is "01:05". Past an hour the minutes go on: "61:00". */
export function clock(seconds: number): string {
  const two = (value: number) => String(value).padStart(2, "0");
  return `${two(Math.floor(seconds / 60))}:${two(seconds % 60)}`;
}
