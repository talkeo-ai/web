"use client";

import { Check, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type Ref,
} from "react";

import type { Band, Pos, Word } from "@/lib/measure/deck";
import { CARD_COMMIT_PX, useCardDrag, type Side } from "@/lib/measure/use-card-drag";
import { cn } from "@/lib/utils";

/** Degrees per pixel of drag. The card hinges from below, so a little goes far. */
const TILT = 1 / 22;
// A throw that glides out: fast off the hand, then a long deceleration while
// it fades, so it is gone as it slows instead of after. The answer is the
// curve, not the distance.
const EXIT_PX = 440;
const EXIT_DEG = 18;
export const DECK_OUT_MS = 560;
/**
 * The throw's curve leaves at the speed the hand had and slows from there, so
 * letting go is not felt: the card goes on as it was going. `push` is how
 * many times the flight's average speed it starts at. A button has no hand
 * behind it and gets the full push; a slow drag past the line still gets
 * enough of one to read as a throw and not as a card drifting off.
 */
const PUSH = { least: 1.8, most: 4.5 } as const;
const outEase = (push: number) => `cubic-bezier(0.22, ${(0.22 * push).toFixed(3)}, 0.36, 1)`;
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
 * The sway the first card gives on its own as it arrives, so the deck says it
 * can be swiped before anyone reads a word or hears one.
 *
 * One unhurried sway on the card's hinge: it leans one way, crosses to lean a
 * little less the other, and comes to rest, with no bounce at the end. Three
 * legs, each eased in and out like a pendulum stopping at the top of its
 * swing, and each timed by the distance it covers, so the speed reads the
 * same all the way through and the last leg settles rather than snaps.
 *
 * The foot does not react: the labels changing under a card that is only
 * being shown read as noise, so the sway moves the card and nothing else.
 */
const SWAY = {
  /** Where each leg ends (px) and how long it takes. */
  legs: [
    { to: 11, ms: 380 },
    { to: -7, ms: 540 },
    { to: 0, ms: 380 },
  ],
  /** Extra degrees per pixel, on top of the drag's own tilt. */
  turn: 0.16,
} as const;
const SWAY_MS = SWAY.legs.reduce((sum, leg) => sum + leg.ms, 0);
/** The first card's own: its entrance takes IN_MS, then a short beat. */
const ARRIVAL_SWAY_AFTER_MS = 520;

/**
 * The lean a card gives when the voice names a side: it goes where a hand
 * would take it, far enough for the foot to say what that side means, stays
 * there for a beat and comes back. Unlike the sway this is an answer being
 * shown, so the face reacts to it exactly as it does under a hand. Just past
 * half the way to answering, which is where the foot has fully changed.
 */
const LEAN = { px: 56, inMs: 460, holdMs: 620, outMs: 460 } as const;
const LEAN_MS = LEAN.inMs + LEAN.holdMs + LEAN.outMs;

/** In and out like a pendulum: no speed at either end. */
const swing = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;

function swayAt(ms: number): number {
  let t = ms;
  if (t <= 0) return 0;
  let from = 0;
  for (const leg of SWAY.legs) {
    if (t < leg.ms) return from + (leg.to - from) * swing(t / leg.ms);
    t -= leg.ms;
    from = leg.to;
  }
  return 0;
}

function leanAt(ms: number): number {
  if (ms <= 0 || ms >= LEAN_MS) return 0;
  if (ms < LEAN.inMs) return LEAN.px * swing(ms / LEAN.inMs);
  const back = ms - LEAN.inMs - LEAN.holdMs;
  return back < 0 ? LEAN.px : LEAN.px * (1 - swing(back / LEAN.outMs));
}

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The card's surface, in the screen's own terms: the hairline every option
 * here has, and a short neutral drop so it reads as the thing to pick up.
 * No wide tinted fall under it: on a plain page that is a stain around the
 * card and over the controls below it (Joaquin, 4/dic).
 */
const SURFACE = cn(
  "bg-card border-border rounded-[20px] border",
  "shadow-[0_1px_2px_rgb(0_0_0/0.04),0_10px_24px_-12px_rgb(0_0_0/0.14)]",
  "dark:shadow-[0_1px_3px_rgb(0_0_0/0.35),0_12px_28px_-12px_rgb(0_0_0/0.6)]",
);
/** The blue a picked option has on this screen: a yes is the same colour. */
const BLUE_TEXT = "text-[#0f6f96] dark:text-[#7fd3f0]";
const BLUE_SOFT = "bg-[#22a6d6]/[0.12] dark:bg-[#22a6d6]/[0.18]";
const QUIET_TEXT = "text-text-secondary/70";
/**
 * The two answers, in the colours anybody reads without being told: green
 * for a word that is known and red for one that is not, on the card and on
 * the buttons under it alike (Joaquin, 4/dic).
 */
const GREEN_TEXT = "text-[#15994d] dark:text-[#4fd98a]";
const RED_TEXT = "text-[#dc2b21] dark:text-[#ff7a70]";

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
/** A lean asked for from outside, for the card that was on top when it was. */
export type Nudge = { card: number; id: number; toward: Side; afterMs: number };
/** What moves the card while no hand is on it. */
type Shown = { id: number; kind: "sway" | "lean"; toward: Side; afterMs: number };
/** A card that was answered and is still on its way out. */
type Gone = { key: number; card: DeckCard };
type CardHandle = { leave: (side: Side, speed?: number) => void };

/**
 * A deck of tall cards played by swiping: right for a word that is known,
 * left for one that is not, or the two round buttons under it. One blank
 * card waits underneath, the top one hinges from below as it is dragged, and
 * the next rises out of the blank and comes into focus.
 *
 * The card that was answered goes on flying here while the next one is
 * already being played: the deck never waits for an exit to finish, so
 * somebody swiping fast is not held back by it. It is the same element that
 * was under the hand, thrown from where it was let go. Swapping it for a
 * copy at that moment made the phone draw a whole card again in the one
 * frame where a stall is felt most (Joaquin, 4/dic).
 *
 * The card takes the height the screen has left, up to its full size, and
 * its width follows: a short window gets a smaller card, never one that
 * pushes the answers off the screen.
 */
export function Deck({
  card,
  index,
  total,
  nudge,
  onAnswer,
  onTouch,
  ref,
}: {
  /** The card on top, or null once the deck is played. */
  card: DeckCard | null;
  /** How many were answered before it. */
  index: number;
  total: number;
  nudge: Nudge | null;
  /** The answer, and how fast the card was thrown (px/ms) when a hand threw it. */
  onAnswer: (side: Side, speed?: number) => void;
  /** The card was taken hold of, whether or not it ends up answered. */
  onTouch: () => void;
  /** Answering from outside, a key for one, throws the card like a button does. */
  ref?: Ref<DeckHandle>;
}) {
  const [gone, setGone] = useState<Gone[]>([]);
  const live = useRef<CardHandle>(null);

  // The card is thrown here and now, before anything is drawn again: the
  // throw starts on the frame the hand lets go, whatever the rest of the
  // screen takes to catch up.
  const answer = (side: Side, speed?: number) => {
    if (!card) return;
    live.current?.leave(side, speed);
    setGone((all) => [...all, { key: index, card }]);
    onAnswer(side, speed);
  };
  useImperativeHandle(ref, () => ({ answer: (side) => answer(side) }));
  const landed = useCallback(
    (key: number) => setGone((all) => all.filter((other) => other.key !== key)),
    [],
  );

  // A button held down shows its answer on the card before it is given. The
  // press that ends on the button answers from where the card already is;
  // one that leaves it gives the card back.
  const [press, setPress] = useState<Side | null>(null);
  const hold = useCallback((side: Side | null) => setPress(side), []);

  const cards = [
    ...gone.filter((other) => other.key !== index),
    ...(card ? [{ key: index, card }] : []),
  ];

  // Written straight to the row and not through state: it changes on every
  // frame of a drag, and nothing else here needs to be drawn again for it.
  const words = useRef<HTMLDivElement>(null);
  const say = useCallback((side: Side | null, amount: number, eased: boolean) => {
    // Under a hand the answers follow frame by frame; easing each frame's
    // step would only make them trail the card.
    words.current?.style.setProperty("--answers-ease", eased ? "150ms" : "0ms");
    words.current?.style.setProperty("--yes", String(side === "right" ? amount : 0));
    words.current?.style.setProperty("--no", String(side === "left" ? amount : 0));
  }, []);

  const shown: Shown | null =
    nudge && nudge.card === index
      ? { id: nudge.id, kind: "lean", toward: nudge.toward, afterMs: nudge.afterMs }
      : index === 0
        ? { id: 0, kind: "sway", toward: "right", afterMs: ARRIVAL_SWAY_AFTER_MS }
        : null;

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col items-center">
      {/* The room the card has: its full height when the window allows, and
          whatever is left when it does not. */}
      <div className="flex min-h-0 w-full flex-[0_1_408px] items-start justify-center [container-type:size]">
        <div
          data-slot="card-deck"
          className="relative isolate aspect-[4/5] w-[max(208px,min(100cqw,calc((100cqh_-_8px)*0.8),320px))]"
        >
          <div
            aria-hidden
            className="border-border bg-surface-secondary absolute inset-0 -z-10 rounded-[20px] border transition-opacity duration-300"
            style={{
              transform: `translateY(${BEHIND.y}px) scale(${BEHIND.scale})`,
              transformOrigin: "50% 100%",
              opacity: card && index < total - 1 ? 1 : 0,
            }}
          />
          {cards.map((each) => {
            const top = each.key === index;
            return (
              <Card
                key={each.key}
                ref={top ? live : undefined}
                id={each.key}
                card={each.card}
                live={top}
                shown={top ? shown : null}
                onThrow={answer}
                onGone={landed}
                onTouch={onTouch}
                onSay={say}
                press={top ? press : null}
              />
            );
          })}
        </div>
      </div>

      {/* The answers stay where they are until the deck is played, and then
          leave the way everything on this screen leaves. */}
      <div
        ref={words}
        inert={!card}
        className={cn(
          "flex shrink-0 items-start gap-7 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] short:pt-4 short:pb-[max(1rem,env(safe-area-inset-bottom))] transition-[opacity,scale] duration-300 ease-[cubic-bezier(0.2,0.8,0,1)]",
          !card && "scale-[0.98] opacity-0",
        )}
      >
        <Answer tone="no" label={NO} onHold={hold} onClick={() => answer("left")} />
        {/* How far along is drawn in the progress pill; here it is only said
            to a screen reader, which cannot see the ring fill. */}
        <p aria-live="polite" className="sr-only">
          Palabra {Math.min(index + 1, total)} de {total}
        </p>
        <Answer tone="yes" label={YES} onHold={hold} onClick={() => answer("right")} />
      </div>
    </div>
  );
}

/** The card on top: it follows the hand, hinges, and answers when let go far enough. */
function Card({
  id,
  card,
  live,
  shown,
  onThrow,
  onGone,
  onTouch,
  onSay,
  press,
  ref,
}: {
  id: number;
  card: DeckCard;
  /** The one being played. Off, it was answered and is on its way out. */
  live: boolean;
  /** The card moved without a hand: swayed to show it swipes, or leant to a side. */
  shown: Shown | null;
  /** Let go far or fast enough to answer, and how fast it was going (px/ms). */
  onThrow: (side: Side, speed: number) => void;
  /** Its way out is over. */
  onGone: (id: number) => void;
  ref?: Ref<CardHandle>;
  onTouch: () => void;
  /** The side the card is on its way to, and how far along, for whoever words it. */
  onSay: (side: Side | null, amount: number, eased: boolean) => void;
  /** The answer whose button is being held down, if one is. */
  press: Side | null;
}) {
  // What is shown runs on its own clock and gives way the moment a hand
  // arrives: the drag goes on from wherever the card was, so catching it in
  // the middle of a lean does not snap it back under the pointer.
  const element = useRef<HTMLDivElement>(null);
  const at = useRef(0);
  /** Thrown: from here on nothing but the throw moves it. */
  const left = useRef(false);

  // Where the card is and what its face says about it are written straight
  // onto the element, never through a render: this runs on every move of a
  // finger and on every frame of a lean, and the card's own layer is all that
  // has to change for it. `face` is whether the face answers to the move (a
  // hand, a lean, a held button) or stays as it is (the arrival sway), and
  // `eased` whether the card travels there or is put there.
  const place = useCallback(
    (dx: number, { face = true, turn = 0, eased = false } = {}) => {
      const card = element.current;
      if (!card || left.current) return;
      at.current = dx;
      // Nothing eases while held: the pointer is the animation. Let go short,
      // it settles back with the faintest overshoot. What is shown is drawn
      // frame by frame and must not be smoothed again.
      card.style.transition = eased ? SETTLE : "none";
      card.style.transform = `translate3d(${dx}px, 0, 0) rotate(${dx * TILT + turn}deg)`;
      const sure = face ? Math.min(Math.abs(dx) / CARD_COMMIT_PX, 1) : 0;
      card.style.setProperty("--to-yes", String(dx > 0 ? sure : 0));
      card.style.setProperty("--to-no", String(dx < 0 ? sure : 0));
      onSay(sure === 0 ? null : dx < 0 ? "left" : "right", Math.min(sure * 2, 1), eased);
    },
    [onSay],
  );

  const stopShown = useRef<() => void>(() => {});
  const { held, holding, handleProps } = useCardDrag({
    origin: () => at.current,
    onMove: (dx, still) => place(dx, { eased: !still }),
    onCommit: (side, _dx, speed) => onThrow(side, speed),
  });

  // The throw. It starts from where the card is drawn right now, which is
  // under the hand after a drag and part of the way to a lean after a held
  // button, and runs as one animation of transform and opacity that the
  // browser can carry without this page's script: the next card is being
  // put on screen in the same moment, and the throw must not wait for it.
  useImperativeHandle(ref, () => ({
    leave: (side, speed) => {
      const card = element.current;
      if (!card || left.current) return;
      stopShown.current();
      const now = new DOMMatrixReadOnly(getComputedStyle(card).transform);
      const fromX = now.m41;
      const fromDeg = (Math.atan2(now.b, now.a) * 180) / Math.PI;
      const toX = side === "left" ? -EXIT_PX : EXIT_PX;
      const push =
        speed === undefined
          ? PUSH.most
          : Math.min(PUSH.most, Math.max(PUSH.least, (speed * DECK_OUT_MS) / Math.abs(toX - fromX)));

      onSay(null, 0, true);
      left.current = true;
      card.style.transition = "none";
      card.style.setProperty("--to-yes", side === "right" ? "1" : "0");
      card.style.setProperty("--to-no", side === "left" ? "1" : "0");
      // Fading with the distance rather than after it: on a decelerating
      // curve most of the travel happens early, so the card thins as it goes
      // and is gone as it slows. The slight shrink is what makes it recede
      // instead of just turning transparent. Transform and opacity only: an
      // animated filter repaints the whole card every frame, and with
      // several in the air from fast swiping that stalled the deck.
      const flight = card.animate(
        [
          { transform: `translate3d(${fromX}px, 0, 0) rotate(${fromDeg}deg) scale(1)`, opacity: 1 },
          {
            transform: `translate3d(${toX}px, 0, 0) rotate(${side === "left" ? -EXIT_DEG : EXIT_DEG}deg) scale(0.94)`,
            opacity: 0,
          },
        ],
        { duration: reducedMotion() ? 0 : DECK_OUT_MS, easing: outEase(push), fill: "forwards" },
      );
      flight.onfinish = () => onGone(id);
    },
  }));

  // What is shown runs on its own clock and gives way the moment a hand
  // arrives: the drag goes on from wherever the card was, so catching it in
  // the middle of a lean does not snap it back under the pointer. While it
  // sways the face stays as it is; a lean is the answer being shown, so the
  // tint and the mark follow it as they follow a hand.
  const shownId = shown?.id;
  const kind = shown?.kind;
  const toward = shown?.toward;
  const afterMs = shown?.afterMs ?? 0;
  useEffect(() => {
    if (shownId === undefined || reducedMotion()) return;
    const sign = toward === "left" ? -1 : 1;
    const lean = kind === "lean";
    const where = lean ? leanAt : swayAt;
    const total = lean ? LEAN_MS : SWAY_MS;
    let frame = 0;
    const start = performance.now() + afterMs;
    const tick = (now: number) => {
      // A card in somebody's hand is theirs: a lean asked for meanwhile is
      // dropped, not played over the drag. It used to put the card back in
      // the middle under the finger and hold it there.
      if (holding.current) return;
      const ms = now - start;
      if (ms > 0) {
        const dx = ms >= total ? 0 : sign * where(ms);
        place(dx, { face: lean, turn: lean ? 0 : dx * SWAY.turn });
      }
      if (ms < total) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    stopShown.current = () => cancelAnimationFrame(frame);
    return () => cancelAnimationFrame(frame);
  }, [shownId, kind, toward, afterMs, place, holding]);

  // An answer's button held down takes the card where that answer would,
  // and letting go of it off the button brings the card back.
  const pressed = useRef(false);
  useEffect(() => {
    if (holding.current || left.current) return;
    if (press !== null) {
      stopShown.current();
      pressed.current = true;
      place(press === "left" ? -LEAN.px : LEAN.px, { eased: true });
    } else if (pressed.current) {
      pressed.current = false;
      place(0, { eased: true });
    }
  }, [press, holding, place]);

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    // What was moving the card lets go first, and the drag goes on from
    // where that left it.
    stopShown.current();
    handleProps.onPointerDown(event);
    onTouch();
  };

  return (
    <div
      {...handleProps}
      ref={element}
      onPointerDown={onPointerDown}
      data-slot={live ? "card-live" : "card-gone"}
      aria-hidden={!live}
      className={cn(
        "absolute inset-0 touch-pan-y select-none will-change-[transform,opacity]",
        live ? "z-10" : "pointer-events-none z-20",
        held ? "cursor-grabbing" : "cursor-grab",
      )}
      style={{ transformOrigin: HINGE }}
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
        <Face card={card} />
      </div>
    </div>
  );
}

/** Let go short of answering, the card settles back with the faintest overshoot. */
const SETTLE = "transform 480ms cubic-bezier(0.2, 1.25, 0.35, 1)";
/**
 * How far the card is on its way to each answer, 0 to 1, as the card that
 * holds the face says it (`--to-yes`, `--to-no`). The hint hands over to the
 * answer in the first half of the way, so the two never sit on top of each
 * other legibly.
 */
const TO_YES = "var(--to-yes, 0)";
const TO_NO = "var(--to-no, 0)";
const handover = (way: string) => `min(1, calc(${way} * 2))`;

/**
 * The card's face: tags at the top (what kind of word, and the band it sits
 * in), the word as the title with how it sounds under it, the question, and
 * a foot that says how to answer. As the card is dragged the tags give way
 * to the answer the hand is giving, stamped in its colour.
 */
function Face({ card }: { card: DeckCard }) {
  const { word } = card;

  // Nothing here is drawn again as the card moves: each piece reads how far
  // along the card is and is its own layer, so a drag changes opacities the
  // compositor already holds.
  return (
    <div className={cn(SURFACE, "@container relative flex h-full flex-col overflow-hidden")}>
      {/* The side's tint, faint, as strong as the hand is sure. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[#1fae5b]/[0.09] will-change-[opacity]"
        style={{ opacity: TO_YES }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[#e0241b]/[0.07] will-change-[opacity]"
        style={{ opacity: TO_NO }}
      />
      {/* The answer the hand is giving, stamped where the tags were: on the
          corner the card is leaving behind, tipped the way it is going. */}
      <Stamp tone="yes" />
      <Stamp tone="no" />

      <div
        className="relative flex flex-1 flex-col p-[22px]"
        style={{ animation: `card-focus ${IN_MS}ms var(--ease-entrance) 40ms backwards` }}
      >
        <div
          className="flex items-center justify-between gap-2 will-change-[opacity]"
          style={{ opacity: `calc(1 - ${handover(`max(${TO_YES}, ${TO_NO})`)})` }}
        >
          <span
            className={cn(
              BLUE_TEXT,
              BLUE_SOFT,
              "rounded-[6px] px-2 py-[3px] text-[12px] font-medium",
            )}
          >
            {POS[word.pos]}
          </span>
          <span className="text-text-secondary border-border rounded-[6px] border px-2 py-[2px] text-[12px] font-medium tabular-nums">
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
          <p className={cn(QUIET_TEXT, "mt-2 text-[15px]")}>{word.ipa}</p>
          <p className="text-text-secondary mt-6 text-[16px] leading-snug">
            ¿Sabés qué significa?
          </p>
        </div>

      </div>
    </div>
  );
}

/**
 * The answer, stamped on the card as it is dragged: one thick mark in the
 * answer's colour, on the corner the card is leaving behind and tipped the
 * way it is going, coming up as the hand gets surer. The mark alone: the
 * words for it are under the deck, where they read better than squeezed in
 * beside it (Joaquin, 4/dic).
 */
function Stamp({ tone }: { tone: "yes" | "no" }) {
  const Icon = tone === "yes" ? Check : X;
  const shown = handover(tone === "yes" ? TO_YES : TO_NO);
  return (
    <span
      aria-hidden
      data-slot="card-stamp"
      className={cn(
        "pointer-events-none absolute top-[14px] z-10 will-change-[opacity,scale]",
        tone === "yes" ? cn(GREEN_TEXT, "left-[16px]") : cn(RED_TEXT, "right-[16px]"),
      )}
      style={{
        opacity: shown,
        rotate: `${tone === "yes" ? -10 : 10}deg`,
        scale: `calc(0.8 + 0.2 * ${shown})`,
      }}
    >
      <Icon className="size-[60px]" strokeWidth={3.5} />
    </span>
  );
}

/** An answer and, under it, what it means. */
function Answer(props: Parameters<typeof Choice>[0]) {
  const yes = props.tone === "yes";
  // How far the card is on its way to this answer, and to the other one.
  // Nothing changes place: the answer being given grows and fills, and the
  // one that is not steps back.
  const own = yes ? "var(--yes, 0)" : "var(--no, 0)";
  const other = yes ? "var(--no, 0)" : "var(--yes, 0)";
  return (
    <div
      className="flex w-[96px] flex-col items-center gap-2 transition-opacity duration-[var(--answers-ease,150ms)]"
      style={{ opacity: `calc(1 - ${other} * 0.65)` }}
    >
      <div
        className="transition-[scale] duration-[var(--answers-ease,150ms)]"
        style={{ scale: `calc(1 + ${own} * 0.18 - ${other} * 0.08)` }}
      >
        <Choice {...props} />
      </div>
      <span
        aria-hidden
        className="text-text-secondary/80 relative text-[12px] leading-4 font-medium whitespace-nowrap transition-[scale,translate] duration-[var(--answers-ease,150ms)]"
        style={{ scale: `calc(1 + ${own} * 0.1)`, translate: `0 calc(${own} * 4px)` }}
      >
        {props.label}
        <span
          className={cn(yes ? GREEN_TEXT : RED_TEXT, "absolute inset-0 transition-opacity duration-[var(--answers-ease,150ms)]")}
          style={{ opacity: own }}
        >
          {props.label}
        </span>
      </span>
    </div>
  );
}

/**
 * A round answer, the size and the soft drop of the call's two controls that
 * take this place afterwards.
 *
 * Green and red, as soft as each other: the colours say which is which, and
 * neither stands out as the screen's main button.
 */
function Choice({
  label,
  tone,
  onClick,
  onHold,
}: {
  label: string;
  tone: "yes" | "no";
  onClick: () => void;
  /** Held down, or let go of. */
  onHold: (side: Side | null) => void;
}) {
  const side: Side = tone === "yes" ? "right" : "left";
  const Icon = tone === "yes" ? Check : X;
  return (
    <button
      type="button"
      onClick={onClick}
      onPointerDown={(event) => event.button === 0 && onHold(side)}
      onPointerUp={() => onHold(null)}
      onPointerLeave={() => onHold(null)}
      onPointerCancel={() => onHold(null)}
      aria-label={label}
      title={label}
      className={cn(
        "relative flex size-12 cursor-pointer items-center justify-center rounded-full outline-none",
        "shadow-[0_5px_5px_-2.5px_rgb(0_0_0/0.03),0_3px_3px_-1.5px_rgb(0_0_0/0.02),0_1px_1px_rgb(0_0_0/0.06)]",
        "transition-[background-color,scale] duration-200 active:scale-95",
        "focus-visible:shadow-[0_0_0_3px_rgb(34_166_214/0.22)]",
        tone === "yes"
          ? cn(GREEN_TEXT, "bg-[#1fae5b]/[0.26] hover:bg-[#1fae5b]/[0.34] dark:bg-[#1fae5b]/[0.28] dark:hover:bg-[#1fae5b]/[0.36]")
          : cn(RED_TEXT, "bg-[#e0241b]/[0.2] hover:bg-[#e0241b]/[0.28] dark:bg-[#e0241b]/[0.28] dark:hover:bg-[#e0241b]/[0.36]"),
      )}
    >
      {/* The same button in full colour, coming up as the card goes its way. */}
      <span
        aria-hidden
        className={cn(
          "absolute inset-0 flex items-center justify-center rounded-full text-white transition-opacity duration-[var(--answers-ease,150ms)]",
          tone === "yes" ? "bg-[#1fae5b]" : "bg-[#e0241b]",
        )}
        style={{ opacity: tone === "yes" ? "var(--yes, 0)" : "var(--no, 0)" }}
      >
        <Icon className="size-5" strokeWidth={3} />
      </span>
      <Icon className="size-5" strokeWidth={3} />
    </button>
  );
}
