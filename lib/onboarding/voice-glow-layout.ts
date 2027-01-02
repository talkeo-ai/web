/**
 * Where the glow is on the screen, and which part of it anybody can see.
 *
 * The glow is worked out on a field far bigger than what shows of it: most of
 * it is under the composer, or past the corner of the screen. The field's size
 * sets how wide the blur and how fine the grain come out, so it stays as it
 * was tuned by eye, and only the part in sight is ever drawn.
 */

/** A point in pixels, from the lower left. */
export type Point = readonly [x: number, y: number];

/** One place the glow shows: where on the canvas, and what of the field is there. */
export type GlowView = { canvas: readonly Point[]; field: readonly Point[] };

export type GlowLayout = {
  /** The canvas's own pixels. */
  canvas: { width: number; height: number };
  /** The pixels the glow is worked out on. Never allocated. */
  field: { width: number; height: number };
  /** The same convex part of the field in every view. */
  views: readonly GlowView[];
  /** The field's pixels do not line up with the screen's. */
  turned: boolean;
};

/** The field's height over its width: four to one, and 40% more below. */
const FIELD_RATIO = (1 / 4) * 1.4;
/**
 * How far the field sits below the box it shows in, in CSS pixels, and how far
 * that box's own foot is above the line it is laid along.
 */
const LOWERED_PX = 68;
const CUT_PX = 24;

/** Along a composer's foot, in a box `width` by a quarter of it. */
export function rowLayout(width: number, dpr: number): GlowLayout | null {
  const seen = Math.round((width / 4 - LOWERED_PX) * dpr);
  if (seen < 1) return null;
  const field = {
    width: Math.round(width * dpr),
    height: Math.round(width * FIELD_RATIO * dpr),
  };
  const below = field.height - seen;
  const { width: w } = field;
  return {
    canvas: { width: w, height: seen },
    field,
    views: [
      {
        canvas: [[0, 0], [w, 0], [w, seen], [0, seen]],
        field: [[0, below], [w, below], [w, field.height], [0, field.height]],
      },
    ],
    turned: false,
  };
}

/**
 * Across a lower corner: the field turned about the corner, its middle on it,
 * and 1.2 times as wide as the panel. Set by eye, not worked out (Joaquin,
 * 2/dic).
 */
const TURN = (40 * Math.PI) / 180;
const CORNER_WIDTH = 1.2;
/** How much of the panel's width the field's box goes past the corner. */
const CORNER_PAST = 0.08;

/**
 * Both lower corners of a panel, on one canvas along its foot. The right one
 * is the left one seen in a mirror, not a second one turned the other way:
 * turned, the same end of the voice was up the side on the left and along the
 * foot on the right.
 */
export function cornersLayout(width: number, dpr: number): GlowLayout | null {
  const cos = Math.cos(TURN);
  const sin = Math.sin(TURN);
  const across = width * CORNER_WIDTH;
  const tall = across * FIELD_RATIO;
  // How far into the screen the field's top edge is from the corner.
  const reach = across / 4 - width * CORNER_PAST - LOWERED_PX + CUT_PX;
  if (reach <= 0) return null;
  // ⚠ The size of the turned box's outline and not of the box: it is what the
  // blur and the grain were tuned on, and it is what makes the grain fine.
  const field = {
    width: Math.round((across * cos + tall * sin) * dpr),
    height: Math.round((across * sin + tall * cos) * dpr),
  };
  const canvas = {
    width: Math.round(width * dpr),
    height: Math.ceil((reach / cos) * dpr),
  };
  // From the corner, in CSS pixels: right along the foot, and up the side.
  const onField = (right: number, up: number): Point => [
    ((right * cos - up * sin + across / 2) / across) * field.width,
    field.height * (1 - (reach - right * sin - up * cos) / tall),
  ];
  const along = reach / sin;
  const up = reach / cos;
  const seen = [onField(0, 0), onField(along, 0), onField(0, up)];
  const w = width * dpr;
  return {
    canvas,
    field,
    views: [
      { canvas: [[0, 0], [along * dpr, 0], [0, up * dpr]], field: seen },
      { canvas: [[w, 0], [w - along * dpr, 0], [w, up * dpr]], field: seen },
    ],
    turned: true,
  };
}
