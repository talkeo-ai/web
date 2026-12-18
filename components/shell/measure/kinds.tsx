import { BANDS, type Band, type Pos } from "@/lib/measure/deck";

/**
 * What a word card says about its word, drawn: the kind of word as a small
 * figure, and its level as steps. One hand for all of them, the one a worked
 * diagram is drawn in: a light fill, a line a step deeper in the same hue,
 * and plain geometry. No faces and no outlines in black, which is what made
 * the earlier drawings read as a children's book (Joaquin, 17/dic).
 */

type Hue = { soft: string; mid: string; deep: string };

const hue = (h: number, chroma = 1): Hue => ({
  soft: `oklch(0.94 ${0.045 * chroma} ${h})`,
  mid: `oklch(0.82 ${0.1 * chroma} ${h})`,
  deep: `oklch(0.56 ${0.15 * chroma} ${h})`,
});

const HUES: Record<Pos, Hue> = {
  noun: hue(255),
  verb: hue(55, 1.1),
  adjective: hue(300),
  adverb: hue(190),
  preposition: hue(350),
};

/** The figure of each kind, on a 36 grid, drawn in the tile's own hue. */
const FIGURES: Record<Pos, (c: Hue) => React.ReactNode> = {
  // A thing: a block seen from a corner.
  noun: (c) => (
    <g strokeLinejoin="round" stroke={c.deep} strokeWidth="1.5">
      <path d="M18 8.5 26.5 13 18 17.5 9.5 13Z" fill="#fff" />
      <path d="M9.5 13 18 17.5V27.5L9.5 23Z" fill={c.mid} />
      <path d="M26.5 13 18 17.5V27.5L26.5 23Z" fill={c.deep} />
    </g>
  ),
  // Something done: a thing on its way.
  verb: (c) => (
    <g strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d="M8.5 13.5h6M7 18h5.5M8.5 22.5h6" stroke={c.mid} strokeWidth="2" />
      <path d="M17 11.5 27 18 17 24.5Z" fill={c.deep} stroke={c.deep} strokeWidth="1.5" />
    </g>
  ),
  // What something is like: a shine on it.
  adjective: (c) => (
    <g strokeLinejoin="round" stroke={c.deep} strokeWidth="1.5">
      <path
        d="M16.5 8.5c.9 5 2.6 6.700 7.500 7.600-4.900.9-6.600 2.600-7.500 7.600-.9-5-2.600-6.700-7.500-7.600 4.900-.9 6.600-2.600 7.500-7.600Z"
        fill={c.deep}
      />
      <path
        d="M25.500 20.500c.4 2.300 1.200 3.100 3.500 3.500-2.300.4-3.100 1.200-3.500 3.500-.4-2.300-1.200-3.100-3.500-3.500 2.300-.4 3.100-1.200 3.500-3.500Z"
        fill={c.mid}
      />
    </g>
  ),
  // The way something is done: the path it takes.
  adverb: (c) => (
    <g strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path
        d="M8.5 24c3.500 0 4.500-3 6.500-6s3.500-6 7.500-6h4"
        stroke={c.deep}
        strokeWidth="2.25"
      />
      <path d="M23.500 8.500 27 12l-3.500 3.500" stroke={c.deep} strokeWidth="2.25" />
      <circle cx="8.500" cy="24" r="2.250" fill="#fff" stroke={c.deep} strokeWidth="1.5" />
    </g>
  ),
  // Where one thing is to another: a small one off the corner of a big one.
  // Never one centred over the other, which reads as a person.
  preposition: (c) => (
    <g strokeLinejoin="round" stroke={c.deep} strokeWidth="1.5">
      <rect x="8" y="14.5" width="14" height="13.5" rx="3" fill={c.mid} />
      <circle cx="24.5" cy="11.5" r="4" fill={c.deep} />
    </g>
  ),
};

/**
 * The kind of word: its figure on a tile of its hue, and its name beside it.
 * With no kind it keeps its room and shows nothing, so the word sits in the
 * same place on a card that brings one and on a card that does not.
 */
export function Kind({ pos, children }: { pos?: Pos; children: React.ReactNode }) {
  if (!pos) return <span aria-hidden className="invisible h-9" />;
  const c = HUES[pos];
  return (
    <span className="flex items-center gap-2">
      <svg viewBox="0 0 36 36" aria-hidden className="size-9 shrink-0">
        <rect x="0.75" y="0.75" width="34.5" height="34.5" rx="10.5" fill={c.soft} stroke={c.mid} strokeWidth="1.5" />
        {FIGURES[pos](c)}
      </svg>
      <span className="text-foreground/80 text-[13px] leading-4 font-semibold">{children}</span>
    </span>
  );
}

/**
 * The level as steps going up, as many filled as the level is high, with its
 * name beside them: where the word sits is seen before the two letters are
 * read.
 */
export function Steps({ band }: { band: Band }) {
  const reached = BANDS.indexOf(band);
  const bars = BANDS.length;
  return (
    <span className="flex items-center gap-2">
      <svg viewBox={`0 0 ${bars * 6 - 2} 22`} aria-hidden className="h-[22px] shrink-0">
        {BANDS.map((each, index) => {
          const height = 6 + (16 * index) / Math.max(1, bars - 1);
          return (
            <rect
              key={each}
              x={index * 6}
              y={22 - height}
              width="4"
              height={height}
              rx="2"
              className={index <= reached ? "fill-foreground" : "fill-foreground/15"}
            />
          );
        })}
      </svg>
      <span className="text-foreground/80 text-[13px] leading-4 font-semibold tabular-nums">
        {band}
      </span>
    </span>
  );
}
