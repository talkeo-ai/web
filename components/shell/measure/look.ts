import { cn } from "@/lib/utils";

/** What every face of a card on this screen is drawn with. */

export const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The line everything that can be pressed on this screen is drawn with. */
export const EDGE = "border-[#dedee3] dark:border-white/[0.16]";
/** The two answers, as flat as a marker: the only colour on the screen. */
export const YES_INK = "#1fae5b";
export const NO_INK = "#e5483f";

/**
 * The card's surface, in the screen's own terms: the hairline every option
 * here has, and a short neutral drop so it reads as the thing to pick up.
 * No wide tinted fall under it: on a plain page that is a stain around the
 * card and over the controls below it (Joaquin, 4/dic).
 */
export const SURFACE = cn(
  // A key, not a sheet: one line all round and a thicker foot, which is what
  // says it can be picked up. The surface stays plain; colour comes with the
  // answer (Joaquin, 17/dic, after Brilliant).
  "bg-card rounded-[20px] border-[1.5px] border-b-[5px]",
  EDGE,
);
/** The blue a picked option has on this screen: a yes is the same colour. */
export const BLUE_TEXT = "text-[#0f6f96] dark:text-[#7fd3f0]";
export const BLUE_SOFT = "bg-[#22a6d6]/[0.12] dark:bg-[#22a6d6]/[0.18]";
export const QUIET_TEXT = "text-text-secondary/70";
/** How long a card's face takes to come into focus as it rises. */
export const FACE_IN_MS = 300;
