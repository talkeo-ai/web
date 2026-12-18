/**
 * Solids drawn the way a worked diagram draws them: seen from a corner, three
 * flat tones to a solid (top, left, right) and no line. A figure is a list of
 * prisms, each a footprint on the ground raised between two heights, painted
 * in the order given.
 */

export type Tones = { top: string; left: string; right: string };
type Point = [number, number];
export type Prism = { foot: Point[]; from: number; to: number; tones: Tones };
export type Face = { points: string; fill: string };

const COS = Math.sqrt(3) / 2;

/** A point of the ground, at a height, on the page. */
function project(x: number, y: number, z: number): Point {
  return [(x - y) * COS, (x + y) * 0.5 - z];
}

const area = (foot: Point[]) =>
  foot.reduce((sum, [x, y], i) => {
    const [nx, ny] = foot[(i + 1) % foot.length];
    return sum + (x * ny - nx * y);
  }, 0);

function faces({ foot, from, to, tones }: Prism): Point[][] & { fills?: string[] } {
  // Walked the same way round whatever way it was written, so which side of
  // an edge is outside is known.
  const ring = area(foot) < 0 ? [...foot].reverse() : foot;
  const sides = ring
    .map(([x, y], i) => {
      const [nx, ny] = ring[(i + 1) % ring.length];
      // The edge's outward side, and whether it faces the eye (towards +x, +y).
      const out: Point = [ny - y, -(nx - x)];
      return { x, y, nx, ny, out, depth: (x + nx + y + ny) / 2 };
    })
    // A side seen almost edge-on is left out: it would be a sliver of the
    // dark tone along a slanted edge, which reads as a flaw in the drawing.
    .filter(({ out }) => (out[0] + out[1]) / Math.hypot(out[0], out[1]) > 0.35)
    .sort((a, b) => a.depth - b.depth);

  const drawn: { shape: Point[]; fill: string }[] = sides.map(({ x, y, nx, ny, out }) => ({
    shape: [project(x, y, from), project(nx, ny, from), project(nx, ny, to), project(x, y, to)],
    fill: out[0] > out[1] ? tones.right : tones.left,
  }));
  drawn.push({ shape: ring.map(([x, y]) => project(x, y, to)), fill: tones.top });

  const shapes = drawn.map((each) => each.shape) as Point[][] & { fills?: string[] };
  shapes.fills = drawn.map((each) => each.fill);
  return shapes;
}

/** A solid that is not a prism, given face by face, each already in its tone. */
export type Cut = { cut: { corners: [number, number, number][]; fill: string }[] };

function cutFaces({ cut }: Cut): Point[][] & { fills?: string[] } {
  const shapes = cut.map(({ corners }) =>
    corners.map(([x, y, z]) => project(x, y, z)),
  ) as Point[][] & { fills?: string[] };
  shapes.fills = cut.map(({ fill }) => fill);
  return shapes;
}

/** A figure's faces in paint order, and the box that holds them. */
export function figure(
  prisms: (Prism | Cut)[],
  pad = 0.15,
): { faces: Face[]; viewBox: string } {
  const all: Face[] = [];
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const prism of prisms) {
    const shapes = "cut" in prism ? cutFaces(prism) : faces(prism);
    shapes.forEach((shape, i) => {
      for (const [x, y] of shape) {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
      all.push({
        points: shape.map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`).join(" "),
        fill: shapes.fills![i],
      });
    });
  }
  // Square, with the figure in the middle of it, so every figure sits alike.
  const side = Math.max(maxX - minX, maxY - minY) + pad * 2;
  const left = (minX + maxX) / 2 - side / 2;
  const top = (minY + maxY) / 2 - side / 2;
  return { faces: all, viewBox: `${left.toFixed(3)} ${top.toFixed(3)} ${side.toFixed(3)} ${side.toFixed(3)}` };
}

export const block = (x: number, y: number, w: number, d: number): Point[] => [
  [x, y],
  [x + w, y],
  [x + w, y + d],
  [x, y + d],
];
