import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * The practice screen's coloured glyphs (#120, round 2), drawn here.
 *
 * They are the only colour on an otherwise black-and-white screen, and they
 * stand on the card with nothing around them: no tile, no chip. That is what
 * Joaquin liked in an assistant app's grid: solid shapes in clear colours,
 * two tones at most, each one a different silhouette (20/nov). Drawn on a
 * 24-unit grid and shown at 28px.
 */

function Glyph({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      className={cn("size-7 shrink-0", className)}
    >
      {children}
    </svg>
  );
}

type Props = { className?: string };

/** Talking with Talkeo: someone speaking, in Talkeo's cyan. */
export function VoiceGlyph(props: Props) {
  return (
    <Glyph {...props}>
      {/* A head in profile, facing what it says. */}
      <path
        d="M8.5 2.5C4.9 2.5 2 5.3 2 8.9c0 2.100.9 3.900 2.400 5.100v5.250a1 1 0 0 0 1 1h5.100a1 1 0 0 0 1-1V17.500h1.250a2 2 0 0 0 2-2v-2.100l1.300-.5a.6.6 0 0 0 .3-.85L14.900 9.300C14.900 5.400 12.200 2.500 8.500 2.500z"
        fill="#22a6d6"
      />
      <path
        d="M18.500 10.250a4.250 4.250 0 0 1 0 5.500"
        stroke="#22a6d6"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M21 7.750a7.750 7.750 0 0 1 0 10.500"
        stroke="#22a6d6"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </Glyph>
  );
}

/** The streak: a flame, flickering. */
export function FlameGlyph(props: Props) {
  return (
    <Glyph {...props}>
      <path
        d="M12.4 2c.5 3.1 2.2 4.6 3.7 6.4 1.5 1.7 2.7 3.6 2.7 6.2a6.8 6.8 0 0 1-13.6 0c0-1.9.7-3.5 1.9-4.8.3 1.4.9 2.3 1.9 2.8C8.600 8.800 9.800 5 12.400 2z"
        fill="#ff7a1a"
        className="origin-bottom animate-[shell-flame_1.9s_ease-in-out_infinite] [transform-box:fill-box]"
      />
      <path
        d="M12 21.400a3.300 3.300 0 0 1-3.300-3.300c0-1.800 1.500-2.900 3.300-5.100 1.800 2.200 3.300 3.300 3.300 5.100a3.300 3.300 0 0 1-3.300 3.300z"
        fill="#ffc94a"
        className="origin-bottom animate-[shell-flame_1.3s_ease-in-out_infinite_reverse] [transform-box:fill-box]"
      />
    </Glyph>
  );
}

/** Talking with people: two of them, one in front of the other. */
export function PeopleGlyph(props: Props) {
  return (
    <Glyph {...props}>
      <circle cx="16.5" cy="7.5" r="3.25" fill="#f7a8c4" />
      <path
        d="M10.75 19.5c0-3.6 2.5-6.25 5.75-6.25s5.75 2.65 5.75 6.25a1 1 0 0 1-1 1h-9.5a1 1 0 0 1-1-1z"
        fill="#f7a8c4"
      />
      {/* The one in front is outlined in the card's own colour, so the two
          read as two. */}
      <circle
        cx="8.5"
        cy="8.5"
        r="3.75"
        fill="#ec4f8c"
        strokeWidth="1.5"
        className="stroke-background dark:stroke-[#1c1c1c]"
      />
      <path
        d="M1.75 19.75c0-4 2.9-6.75 6.75-6.75s6.75 2.75 6.75 6.75a1 1 0 0 1-1 1H2.75a1 1 0 0 1-1-1z"
        fill="#ec4f8c"
        strokeWidth="1.5"
        className="stroke-background dark:stroke-[#1c1c1c]"
      />
    </Glyph>
  );
}

/** Grammar, the language itself: an open book. */
export function PastGlyph(props: Props) {
  return (
    <Glyph {...props}>
      <path
        d="M11.250 6.250C8.500 4.600 5.600 4.250 2.900 4.900A1.200 1.200 0 0 0 2 6.070V17.600a1 1 0 0 0 1.250.970C5.900 17.900 8.600 18.300 11.250 20z"
        fill="#7c5cfc"
      />
      <path
        d="M12.750 6.250c2.750-1.650 5.650-2 8.350-1.350A1.200 1.200 0 0 1 22 6.070V17.600a1 1 0 0 1-1.250.970c-2.650-.670-5.350-.270-8 1.430z"
        fill="#b9a8ff"
      />
    </Glyph>
  );
}

/** Listening: an ear. */
export function ListenGlyph(props: Props) {
  return (
    <Glyph {...props}>
      <path
        d="M6 9.500a6.250 6.250 0 1 1 12.500 0c0 5-5.500 5.250-5.500 9.250a3.250 3.250 0 0 1-6.250.750"
        stroke="#ff8f1f"
        strokeWidth="2.250"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14.750 9.500a2.500 2.500 0 0 0-5 0c0 1.500 1.750 2 1.750 3.750"
        stroke="#ff8f1f"
        strokeWidth="2.250"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Glyph>
  );
}

/** Words: two cards, one with a word on it. */
export function WordsGlyph(props: Props) {
  return (
    <Glyph {...props}>
      <rect
        x="7"
        y="3.5"
        width="13"
        height="15"
        rx="3.5"
        fill="#9be7c0"
        transform="rotate(10 13.5 11)"
      />
      <g transform="rotate(-6 10 13.5)">
        <rect x="3.5" y="6" width="13" height="15" rx="3.5" fill="#1fbf75" />
        <rect x="6.5" y="11" width="7" height="2" rx="1" fill="white" />
        <rect x="6.5" y="14.5" width="4.5" height="2" rx="1" fill="white" />
      </g>
    </Glyph>
  );
}
