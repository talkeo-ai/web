/**
 * The icons at the left of each option in the onboarding questions, so an
 * option is understood before it is read.
 *
 * One family, flat and plain: each object is one bright hue, with its deeper
 * tone as a plane on its right or its foot with a clean edge, never a rim
 * that follows the contour. Corners are rounded and dots are round, so
 * nothing reads as pixels (Joaquin, 17/dic, on the first cut of this family:
 * "quitale el toque 32 bit"). Small details are one ink, the type's own
 * near-black, or white on a coloured form. No highlights, no faces, nothing
 * that bounces. Drawn on a 24 box and shown at about 26 px.
 * To add one: one clear object, a hue its neighbours in the question do not
 * use, and its `question.option` key.
 */

import { type ReactNode } from "react";

const INK = "#25252b";
const WHITE = "#fff";

type Tones = readonly [string, string];

/** Bright on purpose: the darker first cut read as dull beside the labels (Joaquin, 17/dic). */
const F = {
  orange: ["#ffa24a", "#f58220"],
  teal: ["#38d3bb", "#1fb39c"],
  sky: ["#5bbcff", "#3098f2"],
  coral: ["#ff7767", "#ec5849"],
  sand: ["#ffe2b0", "#f5ca88"],
  green: ["#48dc8f", "#29bd70"],
  violet: ["#9580ff", "#735cf0"],
  pink: ["#ff7594", "#f25278"],
  yellow: ["#ffd450", "#f6b922"],
  grey: ["#e9eaef", "#d0d2da"],
} as const satisfies Record<string, Tones>;

const drawn = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** A filled form with its corners eased: the outline is the fill's own colour, joined round. */
const soft = (tone: string, width = 1.6) =>
  ({ fill: tone, stroke: tone, strokeWidth: width, strokeLinejoin: "round" }) as const;

const line = (d: string, width = 2, tone: string = INK) => (
  <path d={d} stroke={tone} strokeWidth={width} {...drawn} />
);

const HEART =
  "M12 21.5S2 15.8 2 8.9c0-3.3 2.6-5.7 5.5-5.7 1.8 0 3.5.9 4.5 2.4 1-1.5 2.7-2.4 4.5-2.4 2.9 0 5.5 2.4 5.5 5.7 0 6.9-10 12.6-10 12.6z";
const PIN = "M12 22.3s7.3-6.3 7.3-12.5a7.3 7.3 0 1 0-14.600 0c0 6.200 7.300 12.500 7.300 12.500z";
const SPARK =
  "M12 2.300c.9 5.200 4.500 8.800 9.700 9.700-5.200.9-8.800 4.500-9.700 9.700-.9-5.200-4.500-8.800-9.700-9.700 5.200-.9 8.800-4.500 9.700-9.700z";

/** A form in one tone with its right half in the deeper one. */
function Halved({ id, d, tones }: { id: string; d: string; tones: Tones }) {
  return (
    <>
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      <path d={d} fill={tones[0]} />
      <rect x="12" y="0" width="12" height="24" fill={tones[1]} clipPath={`url(#${id})`} />
    </>
  );
}

/** Head and shoulders around `x`, with the chin near `y`. */
function bust(x: number, y: number, tones: Tones, size = 1) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M-6 9.500a6 6 0 0 1 12 0V11a1 1 0 0 1-1 1H-5a1 1 0 0 1-1-1z" fill={tones[1]} />
      <circle cx="0" cy="-1" r="3.600" fill={tones[0]} />
    </g>
  );
}

function bubble(tone: string, tail: "left" | "right") {
  return (
    <>
      <rect x="2.500" y="3" width="19" height="14.500" rx="4.200" fill={tone} />
      <path
        d={tail === "left" ? "M6.500 16.500v5l5-4.500z" : "M17.500 16.500v5l-5-4.500z"}
        {...soft(tone, 1.2)}
      />
    </>
  );
}

function bubbles(back: string, front: string) {
  return (
    <>
      <rect x="9" y="2.500" width="13" height="9.500" rx="3" fill={back} />
      <path d="M18.500 11v3.500L15 11.500z" {...soft(back, 1.2)} />
      <rect x="2" y="9" width="14" height="10" rx="3" fill={front} />
      <path d="M5.500 18v3.500L9.500 18.500z" {...soft(front, 1.2)} />
      <circle cx="6" cy="14" r="1.150" fill={WHITE} />
      <circle cx="9" cy="14" r="1.150" fill={WHITE} />
      <circle cx="12" cy="14" r="1.150" fill={WHITE} />
    </>
  );
}

function briefcase(tones: Tones) {
  return (
    <>
      {line("M8.500 8V6.300a1.800 1.800 0 0 1 1.800-1.800h3.400a1.800 1.800 0 0 1 1.800 1.800V8")}
      <rect x="2.500" y="7.500" width="19" height="13.500" rx="3.200" fill={tones[0]} />
      <path
        d="M2.500 14h19v3.800a3.200 3.200 0 0 1-3.200 3.200H5.700a3.200 3.200 0 0 1-3.200-3.200z"
        fill={tones[1]}
      />
      <rect x="9.800" y="12.200" width="4.400" height="3.600" rx="1.300" fill={WHITE} />
    </>
  );
}

function plane(tones: Tones) {
  return (
    <g transform="rotate(45 12 12)">
      <path d="M10.500 10.200 2.500 15v2l8-1.800zM13.500 10.200l8 4.800v2l-8-1.800z" {...soft(tones[1])} />
      <path
        d="M10.800 19.500 8 21.500v.8l2.800-.6zM13.200 19.500l2.800 2v.8l-2.800-.6z"
        {...soft(tones[1], 1.4)}
      />
      <rect x="9.800" y="1" width="4.400" height="22" rx="2.200" fill={tones[0]} />
      <circle cx="12" cy="5.200" r="1.100" fill={WHITE} />
    </g>
  );
}

function pencil(tones: Tones) {
  return (
    <g transform="rotate(45 12 12)">
      <rect x="9.600" y="1" width="4.800" height="5" rx="1.500" fill={F.pink[0]} />
      <rect x="9.600" y="4.400" width="4.800" height="12" fill={tones[0]} />
      <rect x="12" y="4.400" width="2.400" height="12" fill={tones[1]} />
      <path d="M10 16.400h4L12 20.800z" {...soft(F.sand[0], 0.9)} />
      <path d="M11.300 20h1.400L12 21.600z" {...soft(INK, 0.9)} />
    </g>
  );
}

function openBook(tones: Tones) {
  return (
    <>
      <path
        d="M2.500 5.500a2 2 0 0 1 2-2H9a3 3 0 0 1 3 3v14a2.500 2.500 0 0 0-2.500-2.500h-5a2 2 0 0 1-2-2z"
        fill={tones[0]}
      />
      <path
        d="M21.500 5.500a2 2 0 0 0-2-2H15a3 3 0 0 0-3 3v14a2.500 2.500 0 0 1 2.500-2.500h5a2 2 0 0 0 2-2z"
        fill={tones[1]}
      />
      {line("M5.500 7.800h3.300M5.500 11.200h3.300M15.200 7.800h3.300M15.200 11.200h3.300", 1.8, WHITE)}
    </>
  );
}

function screen(tones: Tones) {
  return (
    <>
      <rect x="2.500" y="4" width="19" height="13.500" rx="3.400" fill={tones[0]} />
      <path d="M10.200 8.200v5.100l4.500-2.550z" {...soft(WHITE, 1.4)} />
      {line("M8.500 20.700h7", 2, tones[1])}
    </>
  );
}

function pad(tones: Tones) {
  return (
    <>
      <rect x="1.800" y="6.300" width="20.400" height="11.800" rx="5.900" fill={tones[0]} />
      <rect x="5.500" y="11.250" width="5.400" height="1.900" rx="0.950" fill={WHITE} />
      <rect x="7.250" y="9.500" width="1.900" height="5.400" rx="0.950" fill={WHITE} />
      <circle cx="15.400" cy="13.500" r="1.400" fill={F.yellow[0]} />
      <circle cx="18.200" cy="10.900" r="1.400" fill={WHITE} />
    </>
  );
}

const pair = (left: Tones, right: Tones) => (
  <>
    {bust(7.2, 9.5, left, 0.82)}
    {bust(16.8, 9.5, right, 0.82)}
  </>
);

const ICONS: Record<string, ReactNode> = {
  "purpose.work": briefcase(F.orange),
  "purpose.study": (
    <>
      <rect x="3.500" y="2.500" width="14.500" height="19" rx="3" fill={F.teal[0]} />
      <path d="M3.500 5.500a3 3 0 0 1 3-3H8v19H6.500a3 3 0 0 1-3-3z" fill={F.teal[1]} />
      {line("M11 7.200h4", 2.2, WHITE)}
      <g transform="rotate(20 19.200 13)">
        <rect x="17.600" y="4.500" width="3.400" height="13" rx="1.200" fill={F.yellow[0]} />
        <path d="M17.600 16.500h3.400l-1.700 4z" {...soft(INK, 1)} />
      </g>
    </>
  ),
  "purpose.travel": plane(F.sky),
  "purpose.move": (
    <>
      <rect x="4.500" y="10" width="15" height="11.500" rx="2.200" fill={F.sand[0]} />
      <path d="M2.800 11.300 12 3.300l9.200 8z" {...soft(F.coral[0], 2.4)} />
      <path d="M9.800 21.500V17a2.200 2.200 0 0 1 4.400 0v4.500z" fill={F.coral[1]} />
    </>
  ),
  "purpose.people": bubbles(F.green[0], F.violet[0]),
  "purpose.fun": <Halved id="flat-heart" d={HEART} tones={F.pink} />,
  "purpose.other": (
    <>
      <circle cx="12" cy="12" r="9.700" fill={F.grey[0]} />
      <circle cx="7.800" cy="12" r="1.500" fill={INK} />
      <circle cx="12" cy="12" r="1.500" fill={INK} />
      <circle cx="16.200" cy="12" r="1.500" fill={INK} />
    </>
  ),

  "where.meetings": (
    <>
      <clipPath id="flat-call">
        <rect x="2.500" y="3.500" width="19" height="14" rx="3.400" />
      </clipPath>
      <rect x="2.500" y="3.500" width="19" height="14" rx="3.400" fill={F.sky[0]} />
      <g clipPath="url(#flat-call)" fill={WHITE}>
        <circle cx="12" cy="9" r="2.700" />
        <path d="M6.800 19a5.200 5.200 0 0 1 10.400 0z" />
      </g>
      {line("M8.500 20.800h7", 2, F.sky[1])}
    </>
  ),
  "where.interviews": (
    <>
      <rect x="5" y="2.500" width="14" height="19" rx="3" fill={F.sand[0]} />
      <circle cx="12" cy="8.300" r="2.700" fill={F.violet[0]} />
      {line("M8.500 14h7M8.500 17.500h4.500", 2, F.sand[1])}
    </>
  ),
  "where.writing": pencil(F.yellow),
  "where.presenting": (
    <>
      {line("M12 15v2.500l-3.500 4M12 17.500l3.500 4")}
      <rect x="2.500" y="3" width="19" height="12.500" rx="3" fill={F.violet[0]} />
      <rect x="6.800" y="9.500" width="2.600" height="3.500" rx="1" fill={WHITE} />
      <rect x="10.700" y="7.700" width="2.600" height="5.300" rx="1" fill={WHITE} />
      <rect x="14.600" y="5.800" width="2.600" height="7.200" rx="1" fill={WHITE} />
    </>
  ),
  "where.clients": (
    <>
      {bust(9.5, 8.5, F.coral)}
      <rect x="13.500" y="2.300" width="8.500" height="6.600" rx="2.400" fill={F.yellow[0]} />
      <path d="M15.500 8.300v2.800l2.800-2.500z" {...soft(F.yellow[0], 1)} />
    </>
  ),
  "where.reading": openBook(F.teal),
  "where.classes": (
    <>
      <path
        d="M6.500 11.500v5c0 1.700 2.500 3 5.500 3s5.500-1.300 5.500-3v-5z"
        {...soft(F.violet[1], 1)}
      />
      <path d="M12 4.200 21.500 9.200 12 14.200 2.500 9.200z" {...soft(F.violet[0], 1.8)} />
      {line("M20.800 10v4.600", 1.8, F.yellow[1])}
      <circle cx="20.800" cy="16" r="1.400" fill={F.yellow[0]} />
    </>
  ),
  "where.exam": (
    <>
      <rect x="4" y="2.500" width="14" height="18.500" rx="3" fill={F.sand[0]} />
      {line("M7.500 7.300h7M7.500 11h4", 2, F.sand[1])}
      <circle cx="16.500" cy="16.500" r="5.300" fill={F.green[0]} />
      {line("M14.100 16.600l1.700 1.700 3.200-3.500", 2, WHITE)}
    </>
  ),
  "where.exchange": (
    <>
      <clipPath id="flat-globe">
        <circle cx="12" cy="12" r="9.700" />
      </clipPath>
      <circle cx="12" cy="12" r="9.700" fill={F.sky[0]} />
      <g clipPath="url(#flat-globe)" fill={F.green[0]}>
        <path d="M1.500 9.500c2.500-3 6.500-3.500 8.500-1.500s.5 4.500-2 5.500-2.500 4.500-5.500 3.500z" />
        <path d="M14 12.500c2-1.800 5.500-1.500 8 .5v7h-6c-2.200-2-3.500-5.500-2-7.500z" />
        <path d="M12.500 1.500h6v3.500c-2.200 1.200-5.300.6-6-3.500z" />
      </g>
    </>
  ),
  "where.airport": (
    <>
      {line("M9.500 6.500V4.800a1.500 1.500 0 0 1 1.500-1.500h2a1.500 1.500 0 0 1 1.500 1.500v1.700")}
      <circle cx="8.500" cy="21.200" r="1.300" fill={INK} />
      <circle cx="15.500" cy="21.200" r="1.300" fill={INK} />
      <rect x="4.500" y="6.500" width="15" height="13.800" rx="3.200" fill={F.teal[0]} />
      <rect x="8.200" y="6.500" width="2.200" height="13.800" fill={F.teal[1]} />
      <rect x="13.600" y="6.500" width="2.200" height="13.800" fill={F.teal[1]} />
    </>
  ),
  "where.food": (
    <>
      <path d="M3.800 10.800c0-4.200 3.700-6.800 8.200-6.800s8.200 2.600 8.200 6.800z" {...soft(F.orange[0], 1.4)} />
      <rect x="2.600" y="11.900" width="18.800" height="2.400" rx="1.200" fill={F.green[0]} />
      <rect x="3.300" y="14.700" width="17.400" height="3" rx="1.500" fill={F.coral[1]} />
      <rect x="3.300" y="18.100" width="17.400" height="3.400" rx="1.700" fill={F.orange[1]} />
    </>
  ),
  "where.directions": (
    <>
      <Halved id="flat-pin" d={PIN} tones={F.coral} />
      <circle cx="12" cy="9.800" r="2.800" fill={WHITE} />
    </>
  ),
  "where.people": bubbles(F.sky[0], F.orange[0]),
  "where.trouble": (
    <>
      <path d="M12 4 20.800 19.500H3.200z" {...soft(F.yellow[0], 3.2)} />
      {line("M12 9.300v4.700", 2.2)}
      <circle cx="12" cy="17.400" r="1.250" fill={INK} />
    </>
  ),
  "where.paperwork": (
    <>
      <rect x="7.500" y="2.500" width="13" height="16" rx="2.800" fill={F.teal[1]} />
      <rect x="3.500" y="5.500" width="13" height="16" rx="2.800" fill={F.teal[0]} />
      {line("M6.800 10h6.400M6.800 13.500h6.400M6.800 17h3.500", 1.9, WHITE)}
    </>
  ),
  "where.job": briefcase(F.violet),
  "where.daily": (
    <>
      {line("M8 2.800v2.800M12.500 2.800v2.800", 2, F.grey[1])}
      {line("M16.500 11.500h1.300a2.700 2.700 0 0 1 0 5.400h-1.300", 2.2, F.sky[1])}
      <rect x="4" y="8.300" width="12.500" height="12.700" rx="3.200" fill={F.sky[0]} />
    </>
  ),
  "where.friends": pair(F.pink, F.yellow),
  "where.doctor": (
    <>
      <rect x="2.500" y="2.500" width="19" height="19" rx="5.200" fill={F.coral[0]} />
      <rect x="10" y="6.500" width="4" height="11" rx="1.300" fill={WHITE} />
      <rect x="6.500" y="10" width="11" height="4" rx="1.300" fill={WHITE} />
    </>
  ),
  "where.family": (
    <>
      <rect x="4.500" y="10" width="15" height="11.500" rx="2.200" fill={F.sand[0]} />
      <path d="M2.800 11.300 12 3.300l9.200 8z" {...soft(F.violet[0], 2.4)} />
      <path d={HEART} transform="translate(12 16.300) scale(0.3) translate(-12 -12.300)" fill={F.pink[0]} />
    </>
  ),
  "where.games": pad(F.violet),
  "where.social": (
    <>
      {bubble(F.pink[0], "left")}
      <path d={HEART} transform="translate(12 10.300) scale(0.4) translate(-12 -12.300)" fill={WHITE} />
    </>
  ),
  "where.new": (
    <>
      {bust(10.5, 8.5, F.teal)}
      <circle cx="18.300" cy="6.500" r="4.300" fill={F.green[0]} />
      {line("M18.300 4.600v3.800M16.400 6.500h3.800", 1.8, WHITE)}
    </>
  ),
  "where.shows": screen(F.coral),
  "where.music": (
    <>
      {line("M8.800 17.200V6.200l10.400-2.400V15", 2.2, F.green[1])}
      <ellipse cx="6.400" cy="17.400" rx="3" ry="2.600" fill={F.green[0]} />
      <ellipse cx="16.800" cy="15.200" rx="3" ry="2.600" fill={F.green[0]} />
    </>
  ),
  "where.books": (
    <>
      <rect x="4" y="15.800" width="16.500" height="5.200" rx="1.700" fill={F.sky[0]} />
      <rect x="15.500" y="15.800" width="2.200" height="5.200" fill={F.sky[1]} />
      <rect x="5.500" y="10.200" width="15" height="5.200" rx="1.700" fill={F.coral[0]} />
      <rect x="8" y="10.200" width="2.200" height="5.200" fill={F.coral[1]} />
      <rect x="3.500" y="4.600" width="15.500" height="5.200" rx="1.700" fill={F.yellow[0]} />
      <rect x="14" y="4.600" width="2.200" height="5.200" fill={F.yellow[1]} />
    </>
  ),
  "where.videos": (
    <>
      {line("M4.800 14v-1.800a7.200 7.200 0 0 1 14.400 0V14", 2.2, F.orange[1])}
      <rect x="2.600" y="12.500" width="5" height="8.500" rx="2.300" fill={F.orange[0]} />
      <rect x="16.400" y="12.500" width="5" height="8.500" rx="2.300" fill={F.orange[0]} />
    </>
  ),
  "where.work": briefcase(F.orange),
  "where.trips": plane(F.sky),
  "where.media": screen(F.pink),
  "where.unsure": (
    <>
      <circle cx="12" cy="12" r="9.700" fill={F.grey[0]} />
      {line("M9.300 9.600a2.800 2.800 0 1 1 4.200 2.400c-.9.5-1.500 1.100-1.500 2.100", 2.2)}
      <circle cx="12" cy="17.300" r="1.250" fill={INK} />
    </>
  ),

  "hard.listening": (
    <>
      <path d="M3.300 9.500h3.400l4.500-3.800v12.600l-4.500-3.800H3.300z" {...soft(F.sky[0], 2)} />
      {line("M14.800 9.200a4 4 0 0 1 0 5.600M17.600 6.600a7.600 7.600 0 0 1 0 10.800", 2.1, F.sky[1])}
    </>
  ),
  "hard.words": (
    <>
      <rect x="3" y="3" width="18" height="18.500" rx="4.600" fill={F.yellow[1]} />
      <rect x="3" y="3" width="18" height="15.800" rx="4.600" fill={F.yellow[0]} />
      {line("M8.300 14.800 12 6.800l3.700 8M9.700 12.200h4.600", 2.1)}
    </>
  ),
  "hard.speaking": (
    <>
      {line("M5.800 11a6.200 6.200 0 0 0 12.400 0M12 17.400v3.800")}
      <rect x="8.500" y="2.500" width="7" height="12" rx="3.500" fill={F.coral[0]} />
      <path d="M12 2.500a3.500 3.500 0 0 1 3.500 3.500v5a3.500 3.500 0 0 1-3.500 3.500z" fill={F.coral[1]} />
    </>
  ),
  "hard.pronunciation": (
    <>
      {bubble(F.violet[0], "right")}
      {line("M7.500 9.300v2M10.500 7.300v6M13.500 8.500v3.600M16.500 6.800v7", 1.9, WHITE)}
    </>
  ),
  "hard.grammar": (
    <>
      <rect x="2.500" y="12.500" width="9" height="8.500" rx="2.500" fill={F.sky[0]} />
      <rect x="12.500" y="12.500" width="9" height="8.500" rx="2.500" fill={F.coral[0]} />
      <rect x="7.500" y="3" width="9" height="8.500" rx="2.500" fill={F.yellow[0]} />
    </>
  ),
  "hard.writing": pencil(F.green),
  "hard.all": (
    <>
      <rect x="3" y="3" width="8" height="8" rx="2.600" fill={F.sky[0]} />
      <rect x="13" y="3" width="8" height="8" rx="2.600" fill={F.yellow[0]} />
      <rect x="3" y="13" width="8" height="8" rx="2.600" fill={F.coral[0]} />
      <rect x="13" y="13" width="8" height="8" rx="2.600" fill={F.green[0]} />
    </>
  ),

  "tried.apps": (
    <>
      <rect x="6" y="1.800" width="12" height="20.400" rx="3.400" fill={F.violet[0]} />
      <rect x="7.700" y="3.800" width="8.600" height="14.400" rx="1.800" fill={WHITE} />
      <rect x="8.900" y="5.200" width="2.900" height="2.900" rx="0.900" fill={F.coral[0]} />
      <rect x="12.200" y="5.200" width="2.900" height="2.900" rx="0.900" fill={F.yellow[0]} />
      <rect x="8.900" y="8.500" width="2.900" height="2.900" rx="0.900" fill={F.green[0]} />
      <rect x="12.200" y="8.500" width="2.900" height="2.900" rx="0.900" fill={F.sky[0]} />
      <circle cx="12" cy="20.200" r="0.900" fill={WHITE} />
    </>
  ),
  "tried.school": (
    <>
      <rect x="2.500" y="4" width="19" height="14" rx="3" fill={F.green[0]} />
      <path d="M2.500 14.800h19V15a3 3 0 0 1-3 3H5.500a3 3 0 0 1-3-3z" fill={F.green[1]} />
      {line("M6.500 8.300h6.500M6.500 11.500h9", 2, WHITE)}
      <rect x="15" y="15.650" width="3.600" height="1.500" rx="0.750" fill={WHITE} />
    </>
  ),
  "tried.tutor": (
    <>
      {bust(8.5, 8.5, F.orange, 0.95)}
      {bust(18, 13.2, F.sky, 0.58)}
    </>
  ),
  "tried.media": screen(F.coral),
  "tried.alone": bust(12, 8, F.violet, 1.05),
  "tried.nothing": (
    <>
      <rect x="6" y="19.300" width="12" height="2.200" rx="1.100" fill={F.sand[1]} />
      {line("M12 20v-8.500", 2.2, F.green[1])}
      <path d="M12 13.500c-4.800 0-7-2.700-7-6.500 4.300 0 7 2.200 7 6.500z" fill={F.green[0]} />
      <path d="M12 11c0-4 2.400-6.500 7-6.500 0 4.200-2.700 6.500-7 6.500z" fill={F.green[1]} />
    </>
  ),

  "explain.es": (
    <>
      {bubble(F.coral[0], "left")}
      {line(
        "M10.300 6.800H7.100v7h3.200M7.100 10.300h2.700M16.700 7.700c-.5-.6-1.300-.9-2.100-.9-1.300 0-2.200.7-2.200 1.700 0 2.200 4.500 1.200 4.500 3.600 0 1.100-1 1.800-2.300 1.800-.9 0-1.800-.4-2.300-1",
        1.9,
        WHITE,
      )}
    </>
  ),
  "explain.en": (
    <>
      {bubble(F.sky[0], "right")}
      {line("M10.300 6.800H7.100v7h3.200M7.100 10.300h2.700M12.800 13.800v-7l4.200 7v-7", 1.9, WHITE)}
    </>
  ),
  "explain.auto": (
    <>
      <Halved id="flat-spark" d={SPARK} tones={F.yellow} />
      <circle cx="19.500" cy="4.500" r="1.500" fill={F.violet[0]} />
      <circle cx="4.500" cy="19.500" r="1.200" fill={F.sky[0]} />
    </>
  ),
};

export function QuestionIcon({
  question,
  option,
  className,
}: {
  question: string;
  option: string;
  className?: string;
}): ReactNode {
  const icon = ICONS[`${question}.${option}`];
  if (!icon) return null;
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className}>
      {icon}
    </svg>
  );
}
