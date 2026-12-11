"use client";

import { useRef, useState } from "react";

/** How far a card has to travel before letting go answers it. */
export const CARD_COMMIT_PX = 110;
/**
 * A push that answers short of the line: let go while moving at least this
 * fast (px/ms, over the last ~100 ms) and past `FLICK_MIN_PX`, the way the
 * cards in Tinder and its kind read a throw. Without it only distance counted,
 * and a quick shove released short came back (Joaquin, 1/nov).
 */
const FLICK_PX_PER_MS = 0.45;
const FLICK_MIN_PX = 36;
const FLICK_WINDOW_MS = 100;
/** How far a side that does not answer still gives before it stops. */
const CARD_RESIST_PX = 56;
/** How far a side that follows the hand but never answers can go. */
const FREE_PX = 120;

/** What a press belongs to rather than to the card under it. */
const INTERACTIVE = "button, input, textarea, select, a, [data-no-drag]";

export type Side = "left" | "right";

/**
 * Dragging a card sideways, and what that says. Carried over from the
 * onboarding's deck of 7/sep (`feat/contract-v2`, d85d301), which never
 * reached `main`.
 *
 * Pointer events rather than mouse and touch apart: one stream covers a mouse,
 * a finger and a pen, and capture keeps the card following a pointer that has
 * already left it — without that, dragging fast loses the card halfway across.
 *
 * Only the horizontal axis is read. A side that is not on offer still moves,
 * but only a little and never far enough to commit: a card that refuses to
 * budge reads as broken; one that gives a bit and comes back reads as a no.
 */
export function useCardDrag({
  allow = { left: true, right: true },
  free,
  origin,
  onMove,
  onCommit,
}: {
  allow?: Record<Side, boolean>;
  /**
   * Sides that follow the hand further than a refused one, but never answer:
   * let go, the card always comes back.
   */
  free?: Partial<Record<Side, boolean>>;
  /**
   * Where the card is when the hand arrives, if something else had moved it:
   * the drag goes on from there instead of snapping the card back under the
   * pointer.
   */
  origin?: () => number;
  /**
   * Where the card is, on every move of the pointer, and whether it is still
   * held (false once, as it is let go). Whoever draws the card does it here,
   * straight onto the element: a finger moves more often than a screen
   * repaints, and on a phone a render for every one of those moves made the
   * card follow at half the frames (measured on Joaquin's recording, 4/dic).
   */
  onMove: (dx: number, held: boolean) => void;
  /**
   * Given the side, where the card was when it was let go, and how fast it
   * was going that way (px/ms).
   */
  onCommit: (side: Side, dx: number, speed: number) => void;
}) {
  /** True while the pointer is down. Only for what changes with it, like the cursor. */
  const [held, setHeld] = useState(false);
  const from = useRef(0);
  // ⚠ The handlers read these, never the state. A fast flick delivers down,
  // move and up before React renders in between, so all three run on one
  // render's closures: read from state, the up saw "not held", returned, and
  // the card stayed held with the button released, following the bare mouse
  // until a reload (Joaquin, 1/nov). The state is only what gets drawn.
  const heldNow = useRef(false);
  const dxNow = useRef(0);
  /** Recent positions, to read how fast the card was going when let go. */
  const trail = useRef<{ x: number; t: number }[]>([]);

  // A card let go short of answering is sent back; one that answers is left
  // where it is, for whoever throws it to carry on from there. Sending it
  // back first showed, on a phone, as a card that flinched towards the middle
  // before it flew.
  const release = (back = true) => {
    heldNow.current = false;
    dxNow.current = 0;
    trail.current = [];
    setHeld(false);
    if (back) onMove(0, false);
  };

  const clamp = (raw: number) => {
    const side: Side = raw < 0 ? "left" : "right";
    if (allow[side]) return raw;
    const over = Math.abs(raw);
    // Gives more than a refused side, so it does not feel stuck, and less
    // than an answer, so it is plainly not going anywhere.
    if (free?.[side]) return Math.sign(raw) * FREE_PX * (1 - 1 / (1 + over / 140));
    return Math.sign(raw) * CARD_RESIST_PX * (1 - 1 / (1 + over / 120));
  };

  const handleProps = {
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
      if (!event.isPrimary || event.button !== 0) return;
      // ⚠ A press that starts on a control is that control's: capturing would
      // send its click to the card instead, and every button on it goes dead.
      if ((event.target as HTMLElement).closest(INTERACTIVE)) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      const at = origin?.() ?? 0;
      from.current = event.clientX - at;
      heldNow.current = true;
      dxNow.current = at;
      trail.current = [{ x: at, t: event.timeStamp }];
      setHeld(true);
      onMove(at, true);
    },
    onPointerMove: (event: React.PointerEvent<HTMLElement>) => {
      if (!heldNow.current) return;
      const next = clamp(event.clientX - from.current);
      dxNow.current = next;
      const t = event.timeStamp;
      trail.current = [...trail.current.filter((p) => t - p.t <= FLICK_WINDOW_MS), { x: next, t }];
      onMove(next, true);
    },
    onPointerUp: (event: React.PointerEvent<HTMLElement>) => {
      if (!heldNow.current) return;
      const at = dxNow.current;
      const recent = trail.current.filter((p) => event.timeStamp - p.t <= FLICK_WINDOW_MS);
      const first = recent[0];
      const speed = first && event.timeStamp > first.t ? (at - first.x) / (event.timeStamp - first.t) : 0;
      const side: Side = at < 0 ? "left" : "right";
      const thrown =
        Math.abs(at) >= FLICK_MIN_PX && Math.abs(speed) >= FLICK_PX_PER_MS && Math.sign(speed) === Math.sign(at);
      const answers = (Math.abs(at) >= CARD_COMMIT_PX || thrown) && allow[side];
      release(!answers);
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      // Only speed the way of the answer counts as a throw's speed.
      if (answers) onCommit(side, at, Math.max(0, speed * Math.sign(at)));
    },
    onPointerCancel: () => {
      if (heldNow.current) release();
    },
    // The browser can take the pointer away without an up (the window loses
    // focus, a system gesture): the card goes back instead of staying held.
    onLostPointerCapture: () => {
      if (heldNow.current) release();
    },
  };

  return { held, holding: heldNow, handleProps };
}
