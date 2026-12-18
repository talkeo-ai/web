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
 * What a word card is made of: one deep colour edge to edge with white type
 * on it, the same in light and dark. No pastel and no fade: a field of one
 * confident colour is what reads as finished (Joaquin, 17/dic, on the flat
 * pastel block and then on the gradient: "infantil", "degradado barato").
 */
export const INKS = {
  blue: "oklch(0.52 0.15 250)",
  yes: "oklch(0.56 0.13 157)",
  no: "oklch(0.58 0.19 27)",
} as const;
/** How long a card's face takes to come into focus as it rises. */
export const FACE_IN_MS = 300;
