import { cn } from "@/lib/utils";

/** What every face of a card on this screen is drawn with. */

export const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The card's surface, in the screen's own terms: the hairline every option
 * here has, and a short neutral drop so it reads as the thing to pick up.
 * No wide tinted fall under it: on a plain page that is a stain around the
 * card and over the controls below it (Joaquin, 4/dic).
 */
export const SURFACE = cn(
  // The result's cards and these are one material: the same corner and the
  // same hairline of the type's own black.
  "bg-card rounded-[24px] border border-black/[0.09] dark:border-white/[0.1]",
  "shadow-[0_1px_2px_rgb(0_0_0/0.04),0_10px_24px_-12px_rgb(0_0_0/0.14)]",
  "dark:shadow-[0_1px_3px_rgb(0_0_0/0.35),0_12px_28px_-12px_rgb(0_0_0/0.6)]",
);
/** The blue a picked option has on this screen: a yes is the same colour. */
export const BLUE_TEXT = "text-[#0f6f96] dark:text-[#7fd3f0]";
export const BLUE_SOFT = "bg-[#22a6d6]/[0.12] dark:bg-[#22a6d6]/[0.18]";
export const QUIET_TEXT = "text-text-secondary/70";
/**
 * The screen's flat colours, the ones the result's level cards are drawn in:
 * bright, with black on them, the same in light and dark. Green is a word
 * that is known and red one that is not, here as there; blue is the brand's,
 * for what is neither.
 */
export const TONES = {
  yes: "oklch(0.87 0.1 160)",
  yesStrong: "oklch(0.8 0.16 157)",
  no: "oklch(0.83 0.1 29)",
  noStrong: "oklch(0.72 0.17 28)",
  blue: "oklch(0.87 0.07 225)",
  blueDeep: "oklch(0.74 0.1 228)",
} as const;
/**
 * What a word card is made of: one muted colour edge to edge, with a fine
 * grain over it and white type, the same in light and dark. Each card takes
 * the next colour, so the deck is a hand of different cards and not one
 * page repeated; none of them is near the green or the red an answer turns
 * the card to. The colour says nothing about the word.
 *
 * Arrived at by elimination (Joaquin, 17/dic): a flat pastel block read as
 * childish, a wash as a cheap gradient, one saturated blue as dated.
 */
export const INKS = {
  cards: [
    "oklch(0.56 0.075 250)",
    "oklch(0.66 0.105 72)",
    "oklch(0.5 0.075 320)",
    "oklch(0.58 0.06 205)",
    "oklch(0.4 0.012 70)",
  ],
  blue: "oklch(0.56 0.075 250)",
  yes: "oklch(0.58 0.1 157)",
  no: "oklch(0.6 0.14 27)",
} as const;
export const inkOf = (card: number) => INKS.cards[card % INKS.cards.length];
/** How long a card's face takes to come into focus as it rises. */
export const FACE_IN_MS = 300;
