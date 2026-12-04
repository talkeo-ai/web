"use client";

import { ArrowLeftRight, Check, X } from "lucide-react";
import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type Ref,
} from "react";

import type { Band, Pos, Word } from "@/lib/measure/deck";
import { useCardDrag, type Side } from "@/lib/measure/use-card-drag";
import { cn } from "@/lib/utils";

/** Degrees per pixel of drag. The card hinges from below, so a little goes far. */
const TILT = 1 / 22;
// A throw that glides out: fast off the hand, then a long deceleration while
// it fades, so it is gone as it slows instead of after. The answer is the
// curve, not the distance.
const EXIT_PX = 440;
const EXIT_DEG = 18;
export const DECK_OUT_MS = 560;
const OUT_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
/** Short enough that a fast swiper is never reading a word still in focus. */
const IN_MS = 360;
/**
 * The card waiting underneath: narrower and showing a strip below the top
 * one, blank. Scaled from its bottom edge so the strip is the same at any
 * card size.
 */
const BEHIND = { scale: 0.92, y: 8 };
/** Card and deck share one hinge, so a flying ghost tips the way the card did. */
const HINGE = "50% 115%";
/**
 * The nudge the first card gives on its own, so the deck says it can be
 * swiped before anyone reads a word.
 *
 * One unhurried sway on the card's hinge: it leans right, crosses to lean a
 * little less to the left, and comes to rest, with no bounce at the end.
 * Three legs, each eased in and out like a pendulum stopping at the top of
 * its swing, and each timed by the distance it covers, so the speed reads
 * the same all the way through and the last leg settles rather than snaps.
 *
 * The foot does not react: the labels changing under a card that is only
 * being shown read as noise, so the sway moves the card and nothing else.
 */
const HINT = {
  /** From the card's mount; the entrance takes IN_MS, then a short beat. */
  delayMs: 520,
  /** Where each leg ends (px) and how long it takes. */
  legs: [
    { to: 11, ms: 380 },
    { to: -7, ms: 540 },
    { to: 0, ms: 380 },
  ],
  /** Extra degrees per pixel, on top of the drag's own tilt. */
  turn: 0.16,
} as const;
const HINT_END = HINT.delayMs + HINT.legs.reduce((sum, leg) => sum + leg.ms, 0);

function hintAt(ms: number): number {
  let t = ms - HINT.delayMs;
  if (t <= 0) return 0;
  let from = 0;
  for (const leg of HINT.legs) {
    if (t < leg.ms) {
      const eased = (1 - Math.cos((Math.PI * t) / leg.ms)) / 2;
      return from + (leg.to - from) * eased;
    }
    t -= leg.ms;
    from = leg.to;
  }
  return 0;
}

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The card's surface: corners about 6% of the width, edged by a ring drawn
 * as a shadow rather than a border (a border adds to the box and greys the
 * corner), then three layers that each do one job: contact, lift, and a long
 * soft fall tinted toward the page's blue, so the shadow belongs to the page
 * instead of being grey.
 */
const SURFACE = cn(
  "bg-card rounded-[20px]",
  "shadow-[0_0_0_1px_rgb(28_25_23/0.05),0_1px_2px_rgb(28_25_23/0.04),0_8px_18px_-6px_rgb(28_25_23/0.08),0_36px_72px_-20px_rgb(40_90_170/0.28)]",
  "dark:shadow-[0_0_0_1px_rgb(255_255_255/0.08),0_1px_3px_rgb(0_0_0/0.3),0_14px_36px_-10px_rgb(0_0_0/0.55)]",
);
/** The page's blue, as the text of a yes and of the word's kind. */
const BLUE_TEXT = "text-[#0f8fc4] dark:text-[#5cc4ea]";

const POS: Record<Pos, string> = {
  noun: "Sustantivo",
  verb: "Verbo",
  adjective: "Adjetivo",
  adverb: "Adverbio",
  preposition: "Preposición",
};
const YES = "La conozco";
const NO = "No la conozco";

export type DeckCard = { word: Word; shown: Band };
export type DeckHandle = { answer: (side: Side) => void };
type Flying = { key: number; card: DeckCard; side: Side; fromX: number };

/**
 * A deck of tall cards played by swiping: right for a word that is known,
 * left for one that is not, or the two round buttons under it. One blank
 * card waits underneath, the top one hinges from below as it is dragged, and
 * the next rises out of the blank and comes into focus.
 *
 * The card that was answered goes on flying here, as a ghost of its face,
 * while the next one is already being played: the deck never waits for an
 * exit to finish, so somebody swiping fast is not held back by it.
 */
export function Deck({
  card,
  index,
  total,
  onAnswer,
  ref,
}: {
  /** The card on top, or null once the deck is played. */
  card: DeckCard | null;
  /** How many were answered before it. */
  index: number;
  total: number;
  onAnswer: (side: Side) => void;
  /** Answering from outside, a key for one, throws the card like a button does. */
  ref?: Ref<DeckHandle>;
}) {
  const [flying, setFlying] = useState<Flying[]>([]);

  const answer = (side: Side, fromX: number) => {
    if (!card) return;
    setFlying((all) => [...all, { key: index, card, side, fromX }]);
    onAnswer(side);
  };
  useImperativeHandle(ref, () => ({ answer: (side) => answer(side, 0) }));

  return (
    <div className="flex flex-col items-center">
      {/* One size for every state, so finishing does not move the page. */}
      <div
        data-slot="card-deck"
        className="relative isolate aspect-[4/5] w-[284px] sm:w-[300px] lg:w-[320px]"
      >
        {card ? (
          <>
            {index < total - 1 && (
              <div
                aria-hidden
                className={cn(SURFACE, "absolute inset-0 -z-10")}
                style={{
                  transform: `translateY(${BEHIND.y}px) scale(${BEHIND.scale})`,
                  transformOrigin: "50% 100%",
                }}
              />
            )}
            <Card key={index} card={card} onAnswer={answer} hint={index === 0} />
          </>
        ) : null}

        {flying.map((gone) => (
          <div
            key={gone.key}
            aria-hidden
            className="pointer-events-none absolute inset-0 z-20"
            onAnimationEnd={(event) => {
              if (event.target !== event.currentTarget) return;
              setFlying((all) => all.filter((other) => other.key !== gone.key));
            }}
            style={
              {
                transformOrigin: HINGE,
                willChange: "transform, opacity",
                "--card-from-x": `${gone.fromX}px`,
                "--card-from-rotate": `${gone.fromX * TILT}deg`,
                "--card-to-x": `${gone.side === "left" ? -EXIT_PX : EXIT_PX}px`,
                "--card-to-rotate": `${gone.side === "left" ? -EXIT_DEG : EXIT_DEG}deg`,
                animation: `card-out ${DECK_OUT_MS}ms ${OUT_EASE} both`,
              } as CSSProperties
            }
          >
            <Face card={gone.card} side={gone.side} commitment={1} />
          </div>
        ))}
      </div>

      {/* One row for both states, the same height, so nothing under the deck
          jumps when it ends. */}
      <div className="mt-7 flex h-14 items-center justify-center">
        {card ? (
          <div className="flex items-center gap-7">
            <Choice tone="no" label={NO} onClick={() => answer("left", 0)} />
            {/* Where you are, between the two answers, so the row weighs as
                much on each side as the card above it. */}
            <p
              aria-live="polite"
              aria-label={`Palabra ${index + 1} de ${total}`}
              className="text-text-secondary bg-card/90 min-w-14 rounded-full px-2.5 py-1 text-center text-[13px] font-medium tabular-nums shadow-[0_0_0_1px_rgb(28_25_23/0.06)] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.08)]"
            >
              {index + 1}
              <span className="text-text-tertiary"> / {total}</span>
            </p>
            <Choice tone="yes" label={YES} onClick={() => answer("right", 0)} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** The card on top: it follows the hand, hinges, and answers when let go far enough. */
function Card({
  card,
  onAnswer,
  hint,
}: {
  card: DeckCard;
  onAnswer: (side: Side, fromX: number) => void;
  /** Nudge right and left once on arrival, to show it can be swiped. */
  hint: boolean;
}) {
  const drag = useCardDrag({ onCommit: onAnswer });
  const { held, handleProps } = drag;

  // The nudge runs on its own clock and gives way the moment a hand arrives:
  // touching the card stops it where it is.
  const [hintDx, setHintDx] = useState(0);
  const stopHint = useRef<() => void>(() => {});
  useEffect(() => {
    if (!hint || reducedMotion()) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const ms = now - start;
      setHintDx(ms >= HINT_END ? 0 : hintAt(ms));
      if (ms < HINT_END) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    stopHint.current = () => {
      cancelAnimationFrame(frame);
      setHintDx(0);
    };
    return () => cancelAnimationFrame(frame);
  }, [hint]);

  const hinting = hintDx !== 0 && !held && drag.dx === 0;
  const dx = hinting ? hintDx : drag.dx;
  // While it sways the face stays as it is: "swipe to answer" holds and no
  // tint comes up. Only a hand turns the foot into an answer.
  const commitment = hinting ? 0 : drag.commitment;
  const side: Side | null = hinting || dx === 0 ? null : dx < 0 ? "left" : "right";
  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    stopHint.current();
    handleProps.onPointerDown(event);
  };

  return (
    <div
      {...handleProps}
      onPointerDown={onPointerDown}
      data-slot="card-live"
      className={cn(
        "absolute inset-0 z-10 touch-pan-y select-none",
        held ? "cursor-grabbing" : "cursor-grab",
      )}
      style={{
        transform: `translate3d(${dx}px, 0, 0) rotate(${dx * TILT + (hinting ? hintDx * HINT.turn : 0)}deg)`,
        transformOrigin: HINGE,
        // Nothing eases while held: the pointer is the animation. Let go
        // short, it settles back with the faintest overshoot. The nudge is
        // drawn frame by frame and must not be smoothed again.
        transition:
          held || hinting ? undefined : "transform 480ms cubic-bezier(0.2, 1.25, 0.35, 1)",
      }}
    >
      {/* The entrance lives one layer in, never on the layer the hand moves.
          A running animation overrides the inline transform, so with both on
          one element a card grabbed while still arriving would not follow
          the pointer, which is exactly what swiping fast does. Split, the
          two transforms compose: it can be rising and dragged at once. */}
      <div
        className="h-full"
        style={
          {
            transformOrigin: "50% 100%",
            animation: `card-in ${IN_MS}ms var(--ease-entrance) backwards`,
            "--card-behind-y": `${BEHIND.y}px`,
            "--card-behind-scale": BEHIND.scale,
          } as CSSProperties
        }
      >
        <Face card={card} side={side} commitment={commitment} reveal />
      </div>
    </div>
  );
}

/**
 * The card's face: tags at the top (what kind of word, and the band it sits
 * in), the word as the title with how it sounds under it, the question, and
 * a foot that says how to answer and, as the card is dragged, turns into the
 * answer the hand is giving.
 */
function Face({
  card,
  side,
  commitment,
  reveal = false,
}: {
  card: DeckCard;
  side: Side | null;
  commitment: number;
  /** Comes into focus as it arrives, instead of being there already. */
  reveal?: boolean;
}) {
  // The hint hands over to the answer in the first half of the drag, so the
  // two never sit on top of each other legibly.
  const handover = Math.min(commitment * 2, 1);
  const yes = side === "right" ? handover : 0;
  const no = side === "left" ? handover : 0;
  const { word } = card;

  return (
    <div className={cn(SURFACE, "@container relative flex h-full flex-col overflow-hidden")}>
      {/* The side's tint, faint, as strong as the hand is sure. */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-0",
          side === "right" && "bg-[#22a6d6]/[0.06]",
          side === "left" && "bg-destructive/[0.035]",
        )}
        style={{ opacity: commitment }}
      />

      <div
        className="relative flex flex-1 flex-col p-[22px] pb-0"
        style={
          reveal
            ? { animation: `blur-in ${IN_MS}ms var(--ease-entrance) 40ms backwards` }
            : undefined
        }
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={cn(
              BLUE_TEXT,
              "rounded-[6px] bg-[#22a6d6]/[0.12] px-2 py-[3px] text-[12px] font-medium",
            )}
          >
            {POS[word.pos]}
          </span>
          <span className="text-text-secondary rounded-[6px] px-2 py-[3px] text-[12px] font-medium tabular-nums ring-1 ring-black/[0.08] ring-inset dark:ring-white/[0.12]">
            {card.shown}
          </span>
        </div>

        <div className="mt-[18%]">
          {/* Sized against the card, so the longest word still fits on one
              line: about 0.54em a letter at this weight. */}
          <p
            lang="en"
            className="font-heading text-foreground leading-[1.02] font-medium tracking-[-0.035em]"
            style={{ fontSize: `min(46px, calc((100cqw - 44px) / ${word.word.length * 0.54}))` }}
          >
            {word.word}
          </p>
          <p className="text-text-tertiary mt-2 text-[15px]">{word.ipa}</p>
          <p className="text-text-secondary mt-6 text-[16px] leading-snug">
            ¿Sabés qué significa?
          </p>
        </div>

        <div className="-mx-[22px] mt-auto grid border-t border-black/[0.05] px-[22px] py-[16px] text-[13px] dark:border-white/[0.08]">
          <span
            className="text-text-tertiary flex items-center justify-between [grid-area:1/1]"
            style={{ opacity: 1 - handover }}
          >
            Deslizá para responder
            <ArrowLeftRight className="size-4" />
          </span>
          <span
            aria-hidden
            className={cn(BLUE_TEXT, "flex items-center gap-1.5 font-medium [grid-area:1/1]")}
            style={{ opacity: yes }}
          >
            <Check className="size-3.5" strokeWidth={2.75} />
            {YES}
          </span>
          <span
            aria-hidden
            className="text-destructive flex items-center gap-1.5 font-medium [grid-area:1/1]"
            style={{ opacity: no }}
          >
            <X className="size-3.5" strokeWidth={2.75} />
            {NO}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * A round answer, white and lifted like the card. No word under it: the card
 * already asks the question and the marks are the answer; the word is still
 * there for a screen reader and on hover.
 */
function Choice({
  label,
  tone,
  onClick,
}: {
  label: string;
  tone: "yes" | "no";
  onClick: () => void;
}) {
  const Icon = tone === "yes" ? Check : X;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "focus-key:ring-ring flex size-[52px] cursor-pointer items-center justify-center rounded-full outline-none focus-key:ring-2 focus-key:ring-offset-2",
        "transition-[background-color,scale] duration-150 ease-out hover:scale-[1.06] active:scale-[0.92]",
        "bg-card shadow-[0_0_0_1px_rgb(28_25_23/0.06),0_4px_12px_-2px_rgb(28_25_23/0.14)] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.1),0_4px_12px_-2px_rgb(0_0_0/0.5)]",
        tone === "yes" ? BLUE_TEXT : "text-destructive",
      )}
    >
      <Icon className="size-[22px]" strokeWidth={2.5} />
    </button>
  );
}
