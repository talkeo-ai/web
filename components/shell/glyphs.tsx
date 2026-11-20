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

/** Talking with Talkeo: a voice, in Talkeo's cyan. */
export function VoiceGlyph(props: Props) {
  return (
    <Glyph {...props}>
      <rect x="1.5" y="9" width="3" height="6" rx="1.5" fill="#8ad6f0" />
      <rect x="6" y="6" width="3" height="12" rx="1.5" fill="#22a6d6" />
      <rect x="10.5" y="3" width="3" height="18" rx="1.5" fill="#22a6d6" />
      <rect x="15" y="7" width="3" height="10" rx="1.5" fill="#22a6d6" />
      <rect x="19.5" y="9.5" width="3" height="5" rx="1.5" fill="#8ad6f0" />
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

/** A tense of the past: going back. */
export function PastGlyph(props: Props) {
  return (
    <Glyph {...props}>
      <path
        d="M20.5 6.5 13 12l7.5 5.5z"
        fill="#b9a8ff"
        stroke="#b9a8ff"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M11.5 6.5 4 12l7.5 5.5z"
        fill="#7c5cfc"
        stroke="#7c5cfc"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </Glyph>
  );
}

/** Listening: a sound and the two waves it sends out. */
export function ListenGlyph(props: Props) {
  return (
    <Glyph {...props}>
      <circle cx="6.5" cy="12" r="3" fill="#ff8f1f" />
      <path
        d="M12 7a7 7 0 0 1 0 10"
        stroke="#ff8f1f"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M16.5 3.5a12 12 0 0 1 0 17"
        stroke="#ffc27a"
        strokeWidth="3"
        strokeLinecap="round"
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
