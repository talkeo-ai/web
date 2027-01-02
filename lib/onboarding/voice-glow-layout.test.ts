import { describe, expect, it } from "vitest";

import { reach } from "./voice-glow-gl";
import { cornersLayout, rowLayout, type Point } from "./voice-glow-layout";

const area = (points: readonly Point[]) =>
  Math.abs(
    points.reduce((sum, [x, y], i) => {
      const [nx, ny] = points[(i + 1) % points.length]!;
      return sum + x * ny - nx * y;
    }, 0) / 2,
  );

describe("the glow across the lower corners", () => {
  const laid = cornersLayout(1512, 2)!;

  it("keeps the field it was tuned on", () => {
    expect(laid.field).toEqual({ width: 3596, height: 3305 });
  });

  it("draws what shows of it, and not the field", () => {
    const drawn = laid.views.reduce((sum, view) => sum + area(view.canvas), 0);
    expect(drawn).toBeLessThan((2 * 3596 * 3305) / 30);
    expect(laid.canvas.width).toBe(3024);
  });

  it("shows the same part of it in both, one the mirror of the other", () => {
    const [left, right] = laid.views;
    expect(right!.field).toEqual(left!.field);
    expect(right!.canvas.map(([x]) => 3024 - x)).toEqual(
      left!.canvas.map(([x]) => x),
    );
  });

  it("has the middle of the row on the corner, and the field's top edge farthest in", () => {
    const [corner, along, up] = laid.views[0]!.field;
    expect(corner![0]).toBeCloseTo(3596 / 2);
    expect(along![1]).toBeCloseTo(3305);
    expect(up![1]).toBeCloseTo(3305);
  });

  it("is nothing where there is no room for it", () => {
    expect(cornersLayout(0, 2)).toBeNull();
    expect(cornersLayout(180, 2)).toBeNull();
    expect(cornersLayout(390, 3)).not.toBeNull();
  });
});

describe("the glow along a field's foot", () => {
  it("leaves out what the field and the cut line hide", () => {
    const laid = rowLayout(1080, 2)!;
    expect(laid.field).toEqual({ width: 2160, height: 756 });
    expect(laid.canvas).toEqual({ width: 2160, height: 404 });
    expect(rowLayout(200, 2)).toBeNull();
  });
});

describe("what each pass fills", () => {
  it("is never less than what the next one reads, and never past the buffer", () => {
    for (const laid of [cornersLayout(1512, 2)!, cornersLayout(390, 3)!, rowLayout(1080, 2)!]) {
      const small = {
        width: Math.round(laid.field.width / 4),
        height: Math.round(laid.field.height / 4),
      };
      const boxes = reach(laid, small);
      boxes.forEach((box, i) => {
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(small.width);
        expect(box.y + box.height).toBeLessThanOrEqual(small.height);
        const next = boxes[i + 1];
        if (!next) return;
        expect(box.x).toBeLessThanOrEqual(next.x);
        expect(box.y).toBeLessThanOrEqual(next.y);
        expect(box.x + box.width).toBeGreaterThanOrEqual(next.x + next.width);
        expect(box.y + box.height).toBeGreaterThanOrEqual(next.y + next.height);
      });
    }
  });
});
