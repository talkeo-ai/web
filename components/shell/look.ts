/**
 * The look the shell's screens share (#120, round 2), in one place so that a
 * card on one screen and a field on another cannot drift apart. Joaquin's
 * note on the first passes was that each piece looked fine alone and they did
 * not look like one product: titles, weights, shadows and corners each a
 * little different (20/nov). The admin reference is consistent in exactly
 * those, so these are the rules:
 *
 * - Corners come in three sizes and nothing else: 18px on a surface (a card,
 *   a tile, a field, a bubble), 12px on a control (a button, a tray), 9px on
 *   what sits inside a control (the tile in a tray, a tag).
 * - A surface is the panel's white with one hairline and one soft shadow.
 *   Floating over the page, it keeps the hairline and takes a deeper shadow.
 * - Weights: 550 on titles, 500 on controls, 400 on everything read as text.
 * - One curve for everything that moves.
 *
 * Every class is written out whole: the stylesheet is generated from the
 * literal text of these strings, so one assembled from pieces would not exist.
 */

export const EASE = "ease-[cubic-bezier(0.2,0.8,0,1)]";

/** A card, a tile: resting on the page. */
export const SURFACE =
  "bg-background rounded-[18px] shadow-[0_0_0_1px_rgb(0_0_0/0.07),0_1px_2px_rgb(0_0_0/0.04),0_8px_20px_-12px_rgb(0_0_0/0.12)] dark:bg-[#1c1c1c] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.08)]";

/** The same surface a little higher, for a card under the pointer. */
export const SURFACE_LIFTED =
  "hover:shadow-[0_0_0_1px_rgb(0_0_0/0.08),0_2px_4px_rgb(0_0_0/0.04),0_14px_28px_-14px_rgb(0_0_0/0.22)]";

/** A surface that floats over the page instead of resting on it. */
export const FLOATING =
  "bg-background rounded-[18px] shadow-[0_0_0_1px_rgb(0_0_0/0.07),0_2px_6px_rgb(0_0_0/0.04),0_14px_36px_-12px_rgb(0_0_0/0.18)] dark:bg-[#1f1f1f] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.1)]";

/** A field that belongs to the panel it is in. */
export const FIELD =
  "bg-background rounded-[18px] shadow-[0_0_0_1px_rgb(0_0_0/0.07),0_1px_2px_rgb(0_0_0/0.04)] dark:bg-[#1f1f1f] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.1)]";

/** The soft tray a choice sits in, and the raised tile that marks it. */
export const TRAY = "rounded-[12px] bg-black/[0.045] p-[3px] dark:bg-white/[0.08]";
export const TILE =
  "bg-background rounded-[9px] shadow-[0_1px_3px_rgb(0_0_0/0.1),0_0_0_0.5px_rgb(0_0_0/0.05)] dark:bg-white/15";

/** The one filled button. */
export const PRIMARY =
  "rounded-[12px] bg-[#1a1a1a] font-[500] text-white hover:bg-black dark:bg-white dark:text-black dark:hover:bg-[#ededed]";

/** The quiet button: the panel's white with a hairline. */
export const SECONDARY =
  "rounded-[12px] bg-background font-[500] text-foreground shadow-[0_0_0_1px_rgb(0_0_0/0.1),0_1px_2px_rgb(0_0_0/0.05)] hover:bg-[#f6f6f6] dark:bg-[#1f1f1f] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.14)] dark:hover:bg-[#2a2a2a]";
