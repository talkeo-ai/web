"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";

import { nearestCorner, clock, type Corner } from "@/lib/onboarding/call-card";
import { cn } from "@/lib/utils";

import type { CallState } from "./conversation";
import { MicIcon } from "./icons/generated/mic-icon";
import { MicrophoneOffIcon } from "./icons/generated/microphone-off-icon";
import { PhoneIcon } from "./icons/generated/phone-icon";

/** How long the card takes to leave, and so to be taken off the page. */
const LEAVE_MS = 250;
const SETTLE_MS = 460;
/** Less than this and the press was a press, not a drag. */
const DRAG_FROM = 4;

/**
 * Where it rests. On a phone the top corners are under the orb and its name,
 * which take the middle of a narrow screen; the bottom ones clear the field
 * until the window is wide enough for the card to fit beside it.
 */
const REST: Record<Corner, string> = {
  "top-right": "top-[118px] right-4 sm:top-4",
  "top-left": "top-[118px] left-4 sm:top-4",
  "bottom-right": "right-4 bottom-[92px] xl:bottom-4",
  "bottom-left": "bottom-[92px] left-4 xl:bottom-4",
};

const GROWS_FROM: Record<Corner, string> = {
  "top-right": "origin-top-right",
  "top-left": "origin-top-left",
  "bottom-right": "origin-bottom-right",
  "bottom-left": "origin-bottom-left",
};

/**
 * The call, in a corner of the screen: who it is with, how long it has run,
 * the microphone and hanging up (Joaquin, 1/jan: like ChatGPT's). It is there
 * from the press on call, so the wait for the line is seen where the call will
 * be. It can be dragged, and goes to the corner it was thrown at.
 */
export function CallCard({
  call,
  corner,
  onCorner,
  onMute,
  onHangUp,
  orb,
}: {
  call: CallState;
  corner: Corner;
  onCorner: (corner: Corner) => void;
  onMute: () => void;
  /** Ends the call, or gives up on one still opening. */
  onHangUp: () => void;
  orb: ReactNode;
}) {
  const shown = call.inCall || call.connecting;
  const [present, setPresent] = useState(false);
  if (shown && !present) setPresent(true);
  useEffect(() => {
    if (shown) return;
    const gone = setTimeout(() => setPresent(false), LEAVE_MS);
    return () => clearTimeout(gone);
  }, [shown]);

  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const dragged = useRef(false);

  const onPointerDown = (event: ReactPointerEvent) => {
    dragged.current = false;
    if (event.button !== 0) return;
    drag.current = {
      moving: false,
      from: { x: event.clientX, y: event.clientY },
      held: { x: 0, y: 0 },
      last: { x: event.clientX, y: event.clientY, at: event.timeStamp },
      speed: { x: 0, y: 0 },
    };
    // On the window, not the card: a quick pull is already off the card by its
    // first move. Capturing here instead would take the buttons' presses.
    const pointer = event.pointerId;
    const held = new AbortController();
    const mine =
      (then: (event: PointerEvent) => void) => (other: PointerEvent) => {
        if (other.pointerId === pointer) then(other);
      };
    const release = mine((end) => {
      held.abort();
      onRelease(end);
    });
    const { signal } = held;
    window.addEventListener("pointermove", mine(onPointerMove), { signal });
    window.addEventListener("pointerup", release, { signal });
    window.addEventListener("pointercancel", release, { signal });
  };

  const onPointerMove = (event: PointerEvent) => {
    const card = box.current;
    const now = drag.current;
    if (!card || !now) return;
    const x = event.clientX - now.from.x;
    const y = event.clientY - now.from.y;
    if (!now.moving) {
      if (Math.hypot(x, y) < DRAG_FROM) return;
      now.moving = true;
      dragged.current = true;
      card.setPointerCapture(event.pointerId);
      // Caught on its way to a corner, it is held where it was caught.
      const seen = card.getBoundingClientRect();
      for (const motion of card.getAnimations()) motion.cancel();
      const rest = card.getBoundingClientRect();
      now.held = { x: seen.left - rest.left, y: seen.top - rest.top };
      card.dataset.dragging = "";
    }
    const passed = event.timeStamp - now.last.at;
    if (passed > 0) {
      now.speed = {
        x: (now.speed.x + (event.clientX - now.last.x) / passed) / 2,
        y: (now.speed.y + (event.clientY - now.last.y) / passed) / 2,
      };
      now.last = { x: event.clientX, y: event.clientY, at: event.timeStamp };
    }
    card.style.translate = `${now.held.x + x}px ${now.held.y + y}px`;
  };

  const onRelease = (event: PointerEvent) => {
    const card = box.current;
    const now = drag.current;
    drag.current = null;
    if (!card || !now?.moving) return;
    delete card.dataset.dragging;
    const seen = card.getBoundingClientRect();
    const room = card.offsetParent!.getBoundingClientRect();
    // Held still before letting go, it was placed and not thrown.
    const thrown = event.timeStamp - now.last.at < 80;
    const next = nearestCorner({
      x: seen.left + seen.width / 2 - room.left,
      y: seen.top + seen.height / 2 - room.top,
      speed: thrown ? now.speed : { x: 0, y: 0 },
      width: room.width,
      height: room.height,
    });
    flushSync(() => onCorner(next));
    card.style.translate = "";
    const rest = card.getBoundingClientRect();
    card.animate(
      [
        { translate: `${seen.left - rest.left}px ${seen.top - rest.top}px` },
        { translate: "0px 0px" },
      ],
      {
        duration: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 0
          : SETTLE_MS,
        easing: "cubic-bezier(0.2, 0.9, 0.2, 1)",
      },
    );
  };

  if (!present) return null;
  return (
    <div
      ref={box}
      role="group"
      aria-label="Llamada con Talkeo"
      inert={!shown}
      data-rides-keyboard={corner.startsWith("bottom") ? "" : undefined}
      onPointerDown={onPointerDown}
      // A drag that began on a button is not a press on it.
      onClickCapture={(event) => {
        if (!dragged.current) return;
        event.preventDefault();
        event.stopPropagation();
      }}
      className={cn(
        "absolute z-40 w-[204px] cursor-grab touch-none data-dragging:cursor-grabbing sm:w-[236px]",
        REST[corner],
      )}
    >
      <div
        className={cn(
          "rounded-[22px] border border-black/[0.09] bg-white p-2.5 shadow-[0_18px_44px_-14px_rgb(0_0_0/0.28),0_2px_6px_rgb(0_0_0/0.06)] transition-[opacity,scale] duration-250 ease-[cubic-bezier(0.2,0.8,0,1)] dark:border-white/[0.12] dark:bg-[#2a2a2a] dark:shadow-[0_18px_44px_-14px_rgb(0_0_0/0.7)] starting:scale-90 starting:opacity-0",
          GROWS_FROM[corner],
          !shown && "scale-90 opacity-0",
        )}
      >
        <div className="flex items-center gap-2.5 px-1 pt-0.5 pb-2.5">
          {/* While the line opens, an arc turns around the orb. */}
          <span className="relative grid size-10 shrink-0 place-items-center">
            {orb}
            <span
              aria-hidden
              className={cn(
                "absolute inset-0 rounded-full border-2 border-black/[0.06] border-t-[#22a6d6] transition-opacity duration-300 dark:border-white/[0.1] dark:border-t-[#22a6d6]",
                call.connecting ? "animate-spin" : "opacity-0",
              )}
            />
          </span>
          <div className="min-w-0">
            <p className="text-foreground text-[15px] leading-5 font-semibold">
              Talkeo
            </p>
            <Status inCall={call.inCall} connecting={call.connecting} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-label={
              call.muted ? "Activar micrófono" : "Silenciar micrófono"
            }
            title={call.muted ? "Activar micrófono" : "Silenciar micrófono"}
            aria-pressed={call.muted}
            disabled={!call.inCall}
            onClick={onMute}
            className={cn(
              "flex h-9 cursor-pointer items-center justify-center rounded-full transition-[background-color,color,scale,opacity] duration-200 active:scale-95 disabled:cursor-default disabled:opacity-45",
              call.muted
                ? "bg-[#ff8a3e] text-white"
                : "bg-black/[0.05] text-[#5c5c5c] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:text-[#dcdcdc] dark:hover:bg-white/[0.12]",
            )}
          >
            <span className="relative size-[18px]">
              <MicIcon
                className={cn(
                  "absolute inset-0 transition-opacity duration-200",
                  call.muted && "opacity-0",
                )}
              />
              <MicrophoneOffIcon
                className={cn(
                  "absolute inset-0 transition-opacity duration-200",
                  !call.muted && "opacity-0",
                )}
              />
            </span>
          </button>
          <button
            type="button"
            aria-label={call.connecting ? "Cancelar la llamada" : "Cortar"}
            title={call.connecting ? "Cancelar" : "Cortar"}
            onClick={onHangUp}
            className="flex h-9 cursor-pointer items-center justify-center rounded-full bg-[#e0241b] text-white transition-[background-color,scale] duration-200 hover:bg-[#c81e16] active:scale-95"
          >
            <PhoneIcon className="rotate-[135deg]" />
          </button>
        </div>
      </div>
    </div>
  );
}

type Drag = {
  moving: boolean;
  from: { x: number; y: number };
  /** How far from its corner it already was when it was caught. */
  held: { x: number; y: number };
  last: { x: number; y: number; at: number };
  /** Pixels a millisecond. */
  speed: { x: number; y: number };
};

/**
 * "Conectando…", then the time running, in the same place. Leaving, it keeps
 * the last thing it said: a call given up on never shows a clock.
 */
function Status({
  inCall,
  connecting,
}: {
  inCall: boolean;
  connecting: boolean;
}) {
  const [seconds, setSeconds] = useState(0);
  const [timed, setTimed] = useState(inCall);
  if (inCall && !timed) {
    setTimed(true);
    setSeconds(0);
  } else if (connecting && timed) setTimed(false);
  useEffect(() => {
    if (!inCall) return;
    const since = Date.now();
    const tick = setInterval(
      () => setSeconds(Math.floor((Date.now() - since) / 1000)),
      250,
    );
    return () => clearInterval(tick);
  }, [inCall]);
  return (
    <p className="text-text-secondary grid text-[13px] leading-[18px]">
      <span
        role="status"
        className={cn(
          "col-start-1 row-start-1 transition-opacity duration-200",
          timed && "opacity-0",
        )}
      >
        {timed ? "" : "Conectando…"}
      </span>
      <span
        aria-hidden={!timed}
        className={cn(
          "col-start-1 row-start-1 tabular-nums transition-opacity duration-200",
          !timed && "opacity-0",
        )}
      >
        {clock(seconds)}
      </span>
    </p>
  );
}
