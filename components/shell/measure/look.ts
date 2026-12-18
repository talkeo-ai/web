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
  "bg-card border-border rounded-[20px] border",
  "shadow-[0_1px_2px_rgb(0_0_0/0.04),0_10px_24px_-12px_rgb(0_0_0/0.14)]",
  "dark:shadow-[0_1px_3px_rgb(0_0_0/0.35),0_12px_28px_-12px_rgb(0_0_0/0.6)]",
);
/** The blue a picked option has on this screen: a yes is the same colour. */
export const BLUE_TEXT = "text-[#0f6f96] dark:text-[#7fd3f0]";
export const BLUE_SOFT = "bg-[#22a6d6]/[0.12] dark:bg-[#22a6d6]/[0.18]";
export const QUIET_TEXT = "text-text-secondary/70";
/** How long a card's face takes to come into focus as it rises. */
export const FACE_IN_MS = 300;
