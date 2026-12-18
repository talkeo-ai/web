import { BANDS, type Band, type Pos } from "@/lib/measure/deck";

import { block, figure, type Cut, type Prism, type Tones } from "./iso";

/**
 * What a word card says about its word, drawn: the kind of word as a small
 * solid, and its level as a flight of steps. All of them seen from the same
 * corner, in three flat tones and no line (Joaquin, 17/dic: flat glyphs on
 * tinted tiles were "feos"; "algo isométrico").
 */

const INDIGO: Tones = { top: "#b9c2ff", left: "#6d7cf6", right: "#4352d4" };
const ORANGE: Tones = { top: "#ffcf94", left: "#ff9a3d", right: "#e06c10" };
const VIOLET: Tones = { top: "#d9c0ff", left: "#9d6df3", right: "#6f41cf" };
const TEAL: Tones = { top: "#a4ece5", left: "#35c3b9", right: "#1c938b" };
const PINK: Tones = { top: "#ffc0d6", left: "#f56c9d", right: "#cb3d72" };
const STONE: Tones = { top: "#eef0f4", left: "#d6d9e1", right: "#bfc4cf" };
const BLUE: Tones = { top: "#a9e3f6", left: "#3db5e0", right: "#1b8cba" };

/**
 * A cut stone standing on its point: the four faces of it the eye sees, the
 * two at the back first.
 */
function gem(wide: number, up: number, down: number, tones: Tones & { under: string }): Cut {
  const top: [number, number, number] = [0, 0, up];
  const foot: [number, number, number] = [0, 0, -down];
  const [east, west]: [number, number, number][] = [
    [wide, 0, 0],
    [-wide, 0, 0],
  ];
  const [south, north]: [number, number, number][] = [
    [0, wide, 0],
    [0, -wide, 0],
  ];
  return {
    cut: [
      { corners: [top, east, north], fill: tones.left },
      { corners: [top, west, south], fill: tones.left },
      { corners: [top, east, south], fill: tones.top },
      { corners: [foot, east, south], fill: tones.right },
      { corners: [foot, west, south], fill: tones.under },
      { corners: [foot, east, north], fill: tones.under },
    ],
  };
}

const FIGURES: Record<Pos, (Prism | Cut)[]> = {
  // A thing: a block.
  noun: [{ foot: block(0, 0, 2, 2), from: 0, to: 2, tones: INDIGO }],
  // Something done: an arrow, on its way.
  verb: [
    {
      foot: [
        [1, 3.2],
        [2, 3.2],
        [2, 1.4],
        [2.9, 1.4],
        [1.5, -0.4],
        [0.1, 1.4],
        [1, 1.4],
      ],
      from: 0,
      to: 0.7,
      tones: ORANGE,
    },
  ],
  // What something is like: a cut stone.
  adjective: [gem(1.5, 1.5, 1.9, { ...VIOLET, under: "#5a31b3" })],
  // The way something is done: an arrow that takes a turn to get there.
  adverb: [
    {
      foot: [
        [0, 2.4],
        [1.6, 2.4],
        [1.6, 1.3],
        [0.8, 1.3],
        [2, -0.2],
        [3.2, 1.3],
        [2.4, 1.3],
        [2.4, 3.2],
        [0, 3.2],
      ],
      from: 0,
      to: 0.7,
      tones: TEAL,
    },
  ],
  // Where one thing is to another: a block on the corner of a slab.
  preposition: [
    { foot: block(0, 0, 3, 3), from: 0, to: 0.5, tones: STONE },
    { foot: block(0.35, 0.35, 1.3, 1.3), from: 0.5, to: 1.8, tones: PINK },
  ],
};

function Solid({ prisms, className }: { prisms: (Prism | Cut)[]; className: string }) {
  const { faces, viewBox } = figure(prisms);
  return (
    <svg viewBox={viewBox} aria-hidden className={className}>
      {faces.map((face, i) => (
        // A hair of its own colour round each face closes the seams between them.
        <polygon
          key={i}
          points={face.points}
          fill={face.fill}
          stroke={face.fill}
          strokeWidth="0.03"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

/**
 * The kind of word: its solid, and its name beside it. With no kind it keeps
 * its room and shows nothing, so the word sits in the same place on a card
 * that brings one and on a card that does not.
 */
export function Kind({ pos, children }: { pos?: Pos; children: React.ReactNode }) {
  if (!pos) return <span aria-hidden className="invisible h-11" />;
  return (
    <span className="flex items-center gap-2.5">
      <Solid prisms={FIGURES[pos]} className="size-11 shrink-0" />
      <span className="text-foreground/80 text-[13px] leading-4 font-semibold">{children}</span>
    </span>
  );
}

const STEP = { wide: 0.8, deep: 1.7, rise: 0.42 };

/**
 * The level as a flight of steps, climbed as far as the level is high, with
 * its name beside it: where the word sits is seen before the two letters are
 * read.
 */
export function Steps({ band }: { band: Band }) {
  const reached = BANDS.indexOf(band);
  // The flight goes up and away to the right, so no step hides the one after
  // it; the highest is the farthest and is painted first.
  const last = BANDS.length - 1;
  const prisms = BANDS.map((_, index) => ({
    foot: block(0, (last - index) * STEP.wide, STEP.deep, STEP.wide),
    from: 0,
    to: (index + 1) * STEP.rise,
    tones: index <= reached ? BLUE : STONE,
  })).reverse();
  return (
    <span className="flex items-center gap-2">
      <span className="text-foreground/80 text-[13px] leading-4 font-semibold tabular-nums">
        {band}
      </span>
      <Solid prisms={prisms} className="size-11 shrink-0" />
    </span>
  );
}
