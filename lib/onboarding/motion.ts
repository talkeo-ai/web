/**
 * The times the onboarding moves to.
 *
 * They live together because they only mean anything relative to each other: a
 * message fades in over the same span its box takes to open, and the surface
 * waits out the end of a turn rather than a fixed delay. Split across the files
 * that use them, the relationship stops being readable and the next person to
 * change one changes it alone.
 *
 * Every one is a duration in milliseconds and every one is bound by the global
 * `prefers-reduced-motion` rule in `globals.css` — except where a component runs
 * its own clock in JavaScript, which the CSS cannot reach and which therefore
 * checks for itself.
 */

/** A message fading into the thread. */
export const MESSAGE_IN_MS = 620;

/** A card opening its room in the thread. Quicker than a message fading. */
export const SURFACE_IN_MS = 380;

/**
 * How long after a turn has been WRITTEN the surface comes up under it.
 *
 * Not zero, but barely: on the same frame as the last word the two arrive as
 * one event. Any longer reads as a wait (Joaquin, 17/oct: "al toque").
 */
export const SURFACE_AFTER_MS = 40;

/**
 * A card leaving the deck, and the one under it taking its place.
 *
 * They are one movement and share a clock: the card that has been answered
 * tips away and fades while the one behind rises the last stretch to full
 * size. Run apart, the deck looks like it is dealing itself rather than being
 * played.
 *
 * The card behind starts at 94%. Less and it reads as a second, smaller card;
 * more and there is nothing to see under the top one.
 */
export const CARD_OUT_MS = 380;
export const CARD_IN_MS = 300;
export const CARD_BEHIND_SCALE = 0.94;

/**
 * How far a card has to be dragged before letting go answers with it.
 *
 * Short enough that a flick counts, long enough that a card cannot be answered
 * by brushing past it. Below it the card springs back and nothing was said.
 */
export const CARD_COMMIT_PX = 110;
