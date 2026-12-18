import type { CSSProperties, ReactNode } from "react";

import { BANDS, type Band, type Pos } from "@/lib/measure/deck";

/**
 * What a word card says about its word, drawn: the kind of word as one small
 * object, and its level as a ring filled as far as the level is high.
 *
 * One hand for the five objects, the one the keys under the deck are made
 * in: a single rounded shape in one bright colour standing on a foot of the
 * same colour a step deeper, with one soft shine on it. Each has one small
 * movement of its own, slow, so the card is not a still page (Joaquin,
 * 17/dic: flat glyphs on tiles were "feos", isometric solids "icons de
 * 2010"; "algo tipo creado en Rive").
 */

type Paint = { fill: string; foot: string };

const BLUE: Paint = { fill: "#1cb0f6", foot: "#1487c2" };
const YELLOW: Paint = { fill: "#ffc800", foot: "#e09d00" };
const PURPLE: Paint = { fill: "#c77dff", foot: "#9a4fe0" };
const GREEN: Paint = { fill: "#58cc02", foot: "#3f9a00" };
const ORANGE: Paint = { fill: "#ff9600", foot: "#d97400" };

/** How far under the shape its foot shows. */
const FOOT = 2.5;

/**
 * A shape with its foot. The line round each, in its own colour, is what
 * rounds every corner the same.
 */
function Chunk({ d, paint, round = 3 }: { d: string; paint: Paint; round?: number }) {
  const edge = { strokeWidth: round, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return (
    <>
      <path d={d} fill={paint.foot} stroke={paint.foot} {...edge} transform={`translate(0 ${FOOT})`} />
      <path d={d} fill={paint.fill} stroke={paint.fill} {...edge} />
    </>
  );
}

const shine = { stroke: "#fff", strokeOpacity: 0.55, strokeWidth: 2.5, strokeLinecap: "round" } as const;

const BOLT = "M23 4.500 10.500 21.500h7.500L16 33.500l13.500-17.500H21.500Z";
const SPARK =
  "M19 5c1.400 8.200 4.800 11.600 13 13-8.200 1.400-11.600 4.800-13 13-1.400-8.200-4.800-11.600-13-13 8.200-1.400 11.600-4.800 13-13Z";
const SPARK_SMALL =
  "M31.500 24.500c.5 3 1.800 4.300 4.800 4.800-3 .5-4.300 1.800-4.800 4.800-.5-3-1.800-4.300-4.800-4.800 3-.5 4.300-1.800 4.800-4.800Z";
const PIN =
  "M20 5c-6.400 0-11 4.700-11 10.600C9 23 20 32.500 20 32.500S31 23 31 15.600C31 9.700 26.400 5 20 5Z";

const FIGURES: Record<Pos, ReactNode> = {
  // A thing: a block.
  noun: (
    <g className="kind-bob">
      <Chunk d="M12 8h16a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V12a4 4 0 0 1 4-4Z" paint={BLUE} />
      <path d="M13.500 13.500h6" {...shine} />
    </g>
  ),
  // Something done: a spark of energy.
  verb: (
    <g className="kind-zap">
      <Chunk d={BOLT} paint={YELLOW} />
      <path d="M20.500 10.500l-4.500 6" {...shine} />
    </g>
  ),
  // What something is like: a shine.
  adjective: (
    <>
      <g className="kind-twinkle">
        <Chunk d={SPARK} paint={PURPLE} round={2.5} />
      </g>
      <g className="kind-twinkle" style={{ animationDelay: "-1.1s" }}>
        <path d={SPARK_SMALL} fill={PURPLE.foot} stroke={PURPLE.foot} strokeWidth="1.5" strokeLinejoin="round" />
      </g>
    </>
  ),
  // The way something is done: a thing going, and how fast.
  adverb: (
    <>
      <g className="kind-rush" fill="none" stroke={GREEN.foot} strokeWidth="3" strokeLinecap="round">
        <path d="M6 13h9" />
        <path d="M3.500 20h9" strokeOpacity="0.6" />
        <path d="M6 27h9" />
      </g>
      <g className="kind-bob">
        <Chunk d="M27 11a9 9 0 1 1 0 18 9 9 0 0 1 0-18Z" paint={GREEN} round={2} />
        <path d="M22.500 16.500a6 6 0 0 1 3.500-2.300" {...shine} fill="none" />
      </g>
    </>
  ),
  // Where one thing is to another: a place marked.
  preposition: (
    <g className="kind-bob">
      <Chunk d={PIN} paint={ORANGE} round={2.5} />
      <circle cx="20" cy="15.500" r="4.250" fill="#fff" />
    </g>
  ),
};

/**
 * The kind of word: its object, and its name beside it. With no kind it
 * keeps its room and shows nothing, so the word sits in the same place on a
 * card that brings one and on a card that does not.
 */
export function Kind({ pos, children }: { pos?: Pos; children: ReactNode }) {
  if (!pos) return <span aria-hidden className="invisible h-10" />;
  return (
    <span className="flex items-center gap-2">
      <svg viewBox="0 0 40 40" aria-hidden className="kind size-10 shrink-0 overflow-visible">
        {FIGURES[pos]}
      </svg>
      <span className="text-foreground/80 text-[14px] leading-4 font-semibold">{children}</span>
    </span>
  );
}

const RING = { r: 15.5, width: 4.5 };
const AROUND = 2 * Math.PI * RING.r;

/**
 * The level as a ring, filled as far round as the level is high, with its
 * name in the middle: one glance says both.
 */
export function Steps({ band }: { band: Band }) {
  const share = (BANDS.indexOf(band) + 1) / BANDS.length;
  return (
    <span className="relative flex size-10 shrink-0 items-center justify-center">
      <svg viewBox="0 0 40 40" aria-hidden className="absolute inset-0 -rotate-90">
        <circle
          cx="20"
          cy="20"
          r={RING.r}
          fill="none"
          strokeWidth={RING.width}
          className="stroke-black/[0.08] dark:stroke-white/[0.14]"
        />
        <circle
          cx="20"
          cy="20"
          r={RING.r}
          fill="none"
          stroke={BLUE.fill}
          strokeWidth={RING.width}
          strokeLinecap="round"
          strokeDasharray={`${AROUND * share} ${AROUND}`}
          className="kind-ring"
          style={{ "--ring-from": AROUND * share } as CSSProperties}
        />
      </svg>
      <span className="font-heading text-foreground text-[12.5px] leading-none font-bold tracking-[-0.02em] tabular-nums">
        {band}
      </span>
    </span>
  );
}
