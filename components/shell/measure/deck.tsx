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

import type { Pos } from "@/lib/measure/deck";
import type { MeasureCard, Reply, WordCard } from "@/lib/measure/source";
import { CARD_COMMIT_PX, useCardDrag, type Side } from "@/lib/measure/use-card-drag";
import type { Way } from "@/lib/sound/throw";
import { cn } from "@/lib/utils";

import { Explain, ExplainComposer, type ComposerHandle } from "./explain";

/** How far right a card of meanings is pulled before the bar is pointed at. */
const ASK_AT_PX = 40;
import { SURFACE, TONES, reducedMotion } from "./look";
import { Bar, useSlow } from "./shimmer";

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
/**
 * A card that is put down instead of thrown: an answer that is neither side
 * (a doubt, a meaning said). It sinks a little and thins where it stands,
 * quicker than a throw because it has nowhere to travel.
 */
const DOWN = { px: 56, scale: 0.9, ms: 380, ease: "cubic-bezier(0.3, 0, 0.2, 1)" } as const;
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
const UNSURE = "Dudo";

export type DeckCard = MeasureCard;
/** An answer given from outside. One that does not fit the card on top is dropped. */
export type DeckHandle = { answer: (reply: Reply) => void };
/** A lean asked for from outside, for the card that was on top when it was. */
export type Nudge = { card: number; id: number; toward: Side; afterMs: number };
/** What moves the card while no hand is on it. */
type Shown = { id: number; kind: "sway" | "lean"; toward: Side; afterMs: number };
/** A card that was answered and is still on its way out. */
type Gone = { key: number; card: DeckCard };
/**
 * The card in place of the one that has not come: waiting for it, unable to
 * get it, or leaving because the deck was over and none was coming.
 */
export type Pending = "waiting" | "stuck" | "leaving";
type CardHandle = { leave: (way: Way, speed?: number) => void };

/** Where an answer sends its card: a claim to its side, anything else down. */
const wayOf = (reply: Reply): Way =>
  reply.kind === "word" && reply.answer !== "unsure"
    ? reply.answer === "yes"
      ? "right"
      : "left"
    : "down";

/**
 * A deck of tall cards. A bare word is played by swiping: right for one that
 * is known, left for one that is not, or the round buttons under it, with a
 * smaller one between them for a doubt. A card of meanings is said or
 * typed into, or passed with a button; it does not swipe. One blank card waits underneath, the top one hinges from
 * below as it is dragged, and the next rises out of the blank and comes into
 * focus.
 *
 * The next card is not always here when the one before it leaves: it can be
 * on its way from the service. It takes its place at once, as a card with
 * nothing on it yet: blocked, and with a quiet motion only if the word is
 * slow. The word fills the same card when it lands, so nothing is swapped.
 * The answers stay where they are without taking one.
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
  done,
  nudge,
  pending = null,
  dictation = null,
  onRetry,
  onAnswer,
  onTouch,
  onListen,
  onWantsMeaning,
  ref,
}: {
  /** Where a spoken answer is sent, or null where there is nowhere to send one. */
  dictation?: string | null;
  /** A microphone is about to open on a card. */
  onListen?: () => void;
  /** A card of meanings was pulled right, the way a known word goes. */
  onWantsMeaning?: () => void;
  /** The card on top, or null while the next one is on its way and once the deck is played. */
  card: DeckCard | null;
  /** How many were answered before it. */
  index: number;
  /** How many the deck is expected to have, for whoever cannot see the ring fill. */
  total: number;
  /** The deck is played: no card is coming. */
  done: boolean;
  nudge: Nudge | null;
  /** The card is being waited for, and for how it stands. */
  pending?: Pending | null;
  /** The word could not be had and the person asked to try again. */
  onRetry?: () => void;
  /** The answer, the way its card left, and how fast (px/ms) when a hand threw it. */
  onAnswer: (reply: Reply, way: Way, speed?: number) => void;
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
  // One answer to a card, however many hands reach it in the same moment: the
  // state that takes the card away has not been drawn yet.
  const answeredIndex = useRef(-1);
  const answer = (reply: Reply, speed?: number, thrown?: Way) => {
    if (!card || reply.kind !== card.kind || answeredIndex.current === index) return;
    answeredIndex.current = index;
    const way = thrown ?? wayOf(reply);
    live.current?.leave(way, speed);
    setGone((all) => [...all, { key: index, card }]);
    onAnswer(reply, way, speed);
  };
  const claim = (side: Side, speed?: number) =>
    answer({ kind: "word", answer: side === "right" ? "yes" : "no" }, speed);
  const pass = (speed?: number, thrown?: Way) =>
    answer({ kind: "explain", text: null, via: "typed" }, speed, thrown);

  // Whether the card of meanings on top may be swiped away: only while
  // nothing is written for it, so a slip never throws an answer away.
  const [draftEmpty, setDraftEmpty] = useState(true);
  const composer = useRef<ComposerHandle>(null);
  useImperativeHandle(ref, () => ({ answer: (reply) => answer(reply) }));

  // Which answers are under the deck. They follow the card on top, and while
  // the next one is on its way they stay as the last one left them: the row
  // does not guess what is coming.
  const [answers, setAnswers] = useState<DeckCard["kind"]>("word");
  if (card && card.kind !== answers) setAnswers(card.kind);
  const landed = useCallback(
    (key: number) => setGone((all) => all.filter((other) => other.key !== key)),
    [],
  );

  // A button held down shows its answer on the card before it is given. The
  // press that ends on the button answers from where the card already is;
  // one that leaves it gives the card back.
  const [press, setPress] = useState<Side | null>(null);
  const hold = useCallback((side: Side | null) => setPress(side), []);

  const onTable = card !== null || pending !== null;
  const cards: { key: number; card: DeckCard | null }[] = [
    ...gone.filter((other) => other.key !== index),
    ...(onTable ? [{ key: index, card }] : []),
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
            className="absolute inset-0 -z-10 rounded-[24px] border border-black/[0.09] transition-opacity duration-300 dark:border-white/[0.1]"
            style={{
              background: `color-mix(in oklch, ${TONES.blue} 28%, var(--card))`,
              transform: `translateY(${BEHIND.y}px) scale(${BEHIND.scale})`,
              transformOrigin: "50% 100%",
              opacity: done ? 0 : 1,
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
                pending={top ? pending : null}
                onRetry={onRetry}
                shown={top && each.card?.kind === "word" ? shown : null}
                onThrow={claim}
                canPass={top && draftEmpty}
                onPass={(speed) => pass(speed, "left")}
                onWantsMeaning={() => {
                  composer.current?.ask();
                  onWantsMeaning?.();
                }}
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
          leave the way everything on this screen leaves. The two rows share
          one place, so the deck above does not move when one takes over from
          the other. */}
      <div
        ref={words}
        inert={!card}
        className={cn(
          "grid w-full shrink-0 justify-items-center pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] short:pt-4 short:pb-[max(1rem,env(safe-area-inset-bottom))] transition-[opacity,scale] duration-300 ease-[cubic-bezier(0.2,0.8,0,1)]",
          done && "scale-[0.98] opacity-0",
        )}
      >
        {/* How far along is drawn in the progress pill; here it is only said
            to a screen reader, which cannot see the ring fill. */}
        <p aria-live="polite" className="sr-only">
          Palabra {Math.min(index + 1, total)} de {Math.max(total, index + 1)}
        </p>
        <div
          inert={answers !== "word"}
          data-slot="answers-word"
          className={cn(
            "col-start-1 row-start-1 flex items-start gap-3 transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.2,0.8,0,1)] min-[360px]:gap-6",
            answers !== "word" && "scale-[0.96] opacity-0",
          )}
        >
          <Answer tone="no" label={NO} onHold={hold} onClick={() => claim("left")} />
          <Unsure onClick={() => answer({ kind: "word", answer: "unsure" })} />
          <Answer tone="yes" label={YES} onHold={hold} onClick={() => claim("right")} />
        </div>
        <div
          inert={answers === "word"}
          data-slot="answers-explain"
          className={cn(
            "col-start-1 row-start-1 flex w-full justify-center self-start transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.2,0.8,0,1)]",
            answers === "word" && "scale-[0.96] opacity-0",
          )}
        >
          {/* One per card, so what was typed for one never carries to the next. */}
          <ExplainComposer
            ref={composer}
            key={index}
            card={card?.kind === "explain" ? card : null}
            live={card?.kind === "explain"}
            dictation={dictation}
            onSend={(text, via) => answer({ kind: "explain", text, via })}
            onSkip={() => pass()}
            onDraft={setDraftEmpty}
            onTouch={onTouch}
            onListen={onListen ?? (() => {})}
          />
        </div>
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
  canPass,
  onPass,
  onWantsMeaning,
  pending,
  onRetry,
  onGone,
  onTouch,
  onSay,
  press,
  ref,
}: {
  /** A card of meanings may be swiped left for "No sé". */
  canPass: boolean;
  /** It was, and how fast (px/ms). */
  onPass: (speed: number) => void;
  /** A card of meanings was pulled right, the way a known word goes. */
  onWantsMeaning: () => void;
  id: number;
  /** What is on it, or null while the word is on its way. */
  card: DeckCard | null;
  /** How the wait stands, on the card that is waiting. */
  pending: Pending | null;
  onRetry?: () => void;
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
  // A card of meanings goes left for "No sé" while nothing is written for it:
  // a half-written answer is not thrown away by a slip. One that is still
  // being waited for takes no answer at all.
  const swipes = card?.kind === "word";
  const passes = card?.kind === "explain" && canPass;
  const farthest = useRef(0);
  const { held, holding, handleProps } = useCardDrag({
    allow: { left: swipes || passes, right: swipes },
    // Right is where a known word goes. A card of meanings follows the hand
    // there too, so it does not feel stuck, and comes back: the meaning is
    // what answers it.
    free: { right: card?.kind === "explain" },
    origin: () => at.current,
    onMove: (dx, still) => {
      // A card of meanings pulled right, as a known word is, is let go and
      // comes back; what it asks for is shown under it instead.
      if (still) farthest.current = Math.max(farthest.current, dx);
      else {
        if (card?.kind === "explain" && farthest.current >= ASK_AT_PX) onWantsMeaning();
        farthest.current = 0;
      }
      place(dx, { eased: !still });
    },
    onCommit: (side, _dx, speed) => (swipes ? onThrow(side, speed) : onPass(speed)),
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

      if (side === "down") {
        onSay(null, 0, true);
        left.current = true;
        card.style.transition = "none";
        card.style.setProperty("--to-yes", "0");
        card.style.setProperty("--to-no", "0");
        const sinking = card.animate(
          [
            { transform: `translate3d(${fromX}px, 0, 0) rotate(${fromDeg}deg) scale(1)`, opacity: 1 },
            {
              transform: `translate3d(${fromX}px, ${DOWN.px}px, 0) rotate(${fromDeg}deg) scale(${DOWN.scale})`,
              opacity: 0,
            },
          ],
          { duration: reducedMotion() ? 0 : DOWN.ms, easing: DOWN.ease, fill: "forwards" },
        );
        sinking.onfinish = () => onGone(id);
        return;
      }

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
      data-slot={card === null ? "card-pending" : live ? "card-live" : "card-gone"}
      aria-hidden={!live}
      aria-busy={card === null}
      className={cn(
        "absolute inset-0 touch-pan-y select-none will-change-[transform,opacity]",
        live ? "z-10" : "pointer-events-none z-20",
        // Opacity and scale on this layer, which no animation of the card's
        // own is running on once it is waiting.
        "transition-[opacity,scale] duration-300 ease-[cubic-bezier(0.2,0.8,0,1)]",
        pending === "leaving" && "pointer-events-none scale-[0.96] opacity-0",
        swipes || passes ? (held ? "cursor-grabbing" : "cursor-grab") : "cursor-default",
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
        {card === null ? (
          <Waiting stuck={pending === "stuck"} onRetry={onRetry} />
        ) : card.kind === "word" ? (
          <Face card={card} />
        ) : (
          // Swiped left it is stamped like a no, on the same corner.
          <div className="relative h-full">
            <Explain card={card} />
            <Stamp tone="no" />
            <Stamp tone="write" />
          </div>
        )}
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
 * The face of a bare word: tags at the top when the card brings them (what
 * kind of word, and the band it sits in), the word as the title with how it
 * sounds under it, and the question. As the card is dragged the tags give way
 * to the answer the hand is giving, stamped in its colour.
 *
 * The service sends the word and nothing else: what kind of word it is and
 * how hard it is would be answering for the person. The list in the page
 * brings all three.
 */
function Face({ card }: { card: WordCard }) {

  // Nothing here is drawn again as the card moves: each piece reads how far
  // along the card is and is its own layer, so a drag changes opacities the
  // compositor already holds.
  return (
    <div className={cn(SURFACE, "@container relative flex h-full flex-col overflow-hidden")}>
      {/* The side's tint, faint, as strong as the hand is sure: the same
          green and red the answers under the deck are. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 will-change-[opacity]"
        style={{ opacity: TO_YES, background: `color-mix(in oklch, ${TONES.yes} 42%, transparent)` }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 will-change-[opacity]"
        style={{ opacity: TO_NO, background: `color-mix(in oklch, ${TONES.no} 42%, transparent)` }}
      />
      <Block />
      {/* The answer the hand is giving, stamped where the tags were: on the
          corner the card is leaving behind, tipped the way it is going. */}
      <Stamp tone="yes" />
      <Stamp tone="no" />

      <div
        className="relative flex flex-1 flex-col"
        style={{ animation: `card-focus ${IN_MS}ms var(--ease-entrance) 40ms backwards` }}
      >
        <div className={cn(BLOCK_ROOM, "flex flex-col p-[22px] pb-[18px]")}>
        <div
          className="flex items-center justify-between gap-2 will-change-[opacity]"
          style={{ opacity: `calc(1 - ${handover(`max(${TO_YES}, ${TO_NO})`)})` }}
        >
          {/* The row keeps its height with nothing in it, so the word sits in
              the same place on a card with tags and on one without. */}
          <span
            className={cn(
              "text-foreground/60 py-1 text-[11px] leading-4 font-semibold tracking-[0.09em] uppercase",
              !card.pos && "invisible",
            )}
          >
            {card.pos ? POS[card.pos] : " "}
          </span>
          {/* The band as the result draws it: a white tile with a hard shade, leaning. */}
          {card.band && (
            <span className="text-foreground/70 border-foreground/15 bg-card/60 rounded-full border px-2.5 py-[3px] text-[12px] leading-4 font-semibold tabular-nums">
              {card.band}
            </span>
          )}
        </div>

        <div className="mt-auto">
          {/* Sized against the card, so the longest word still fits on one
              line: about 0.56em a letter at this weight. */}
          <p
            lang="en"
            className="font-heading text-foreground leading-[1.02] font-semibold tracking-[-0.035em]"
            style={{ fontSize: `min(46px, calc((100cqw - 44px) / ${card.word.length * 0.56}))` }}
          >
            {card.word}
          </p>
          {card.ipa && <p className="mt-1.5 text-[15px] text-foreground/55">{card.ipa}</p>}
        </div>
        </div>

        <p className="text-text-secondary px-[22px] pt-[18px] text-[16px] leading-snug">
          ¿Sabés qué significa?
        </p>
      </div>
    </div>
  );
}

/** How much of the card its colour takes: the word sits at the foot of it. */
const BLOCK_ROOM = "h-[58%] shrink-0";

/**
 * A colour as light falling on the card: strongest in the corner the word is
 * read from, gone by the question. No edge and no flat field, which next to
 * the type read as a toy (Joaquin, 17/dic: "infantil y poco premium").
 */
const wash = (tone: string) =>
  [
    `radial-gradient(120% 70% at 12% 0%, color-mix(in oklch, ${tone} 62%, transparent), transparent 72%)`,
    `radial-gradient(90% 55% at 100% 8%, color-mix(in oklch, ${tone} 34%, transparent), transparent 70%)`,
  ].join(", ");

/**
 * The card's colour: the brand's blue, washed over the part the word is on.
 * It turns to the answer's colour as the card goes that way. A layer of its
 * own under the face, so it is already there while the word is still coming
 * and nothing jumps when it lands.
 */
function Block() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div
        className="absolute inset-0 will-change-[opacity]"
        style={{
          opacity: `calc(1 - ${handover(`max(${TO_YES}, ${TO_NO})`)})`,
          background: wash(TONES.blueDeep),
        }}
      />
      <div
        className="absolute inset-0 will-change-[opacity]"
        style={{ opacity: handover(TO_YES), background: wash(TONES.yesStrong) }}
      />
      <div
        className="absolute inset-0 will-change-[opacity]"
        style={{ opacity: handover(TO_NO), background: wash(TONES.noStrong) }}
      />
    </div>
  );
}

/** A speech bubble, the one the first level's card is drawn with. */
const BUBBLE =
  "M34 14H84a22 22 0 0 1 22 22V60a22 22 0 0 1-22 22H58L35 105l2-23H34A22 22 0 0 1 12 60V36A22 22 0 0 1 34 14Z";

/**
 * The card whose word has not come: the shape of one with nothing on it,
 * blocked. If the word is quick it never shows more than that. Past a moment
 * the places the word will take fade in and a slow light crosses them, and
 * after a long wait it says so and offers to try again, in the same card.
 * The word fills this same card when it lands, so nothing here is swapped
 * for it: its own face comes into focus over what was left.
 */
function Waiting({ stuck, onRetry }: { stuck: boolean; onRetry?: () => void }) {
  const bars = useSlow() && !stuck;

  return (
    <div className={cn(SURFACE, "@container relative flex h-full flex-col overflow-hidden")}>
      <Block />
      <div className="relative flex flex-1 flex-col">
        <p className="sr-only" role="status">
          {stuck ? "No pudimos traer la próxima palabra" : "Trayendo la próxima palabra"}
        </p>
        <div
          aria-hidden
          data-slot="card-waiting"
          className={cn(
            "flex flex-1 flex-col transition-[opacity,scale] duration-300 ease-[cubic-bezier(0.2,0.8,0,1)]",
            !bars && "scale-[0.98] opacity-0",
          )}
        >
          <div className={cn(BLOCK_ROOM, "flex flex-col p-[22px] pb-[18px]")}>
            <Bar className="h-[22px] w-[34%] rounded-full" />
            <Bar className="mt-auto h-[44px] w-[72%] rounded-[12px]" />
          </div>
          <Bar className="mx-[22px] mt-[18px] h-[16px] w-[52%] rounded-[8px]" />
        </div>
        <div
          inert={!stuck}
          role={stuck ? "alert" : undefined}
          className={cn(
            "absolute inset-0 flex flex-col items-center justify-center gap-4 p-[22px] text-center transition-[opacity,scale] duration-300 ease-[cubic-bezier(0.2,0.8,0,1)]",
            !stuck && "pointer-events-none scale-[0.98] opacity-0",
          )}
        >
          <p className="text-text-secondary text-[15px] leading-[1.4]">
            No pudimos traer la próxima palabra.
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="bg-foreground text-background cursor-pointer rounded-full px-5 py-2.5 text-[14px] font-medium outline-none transition-[scale,opacity] duration-200 hover:opacity-90 active:scale-[0.97] focus-visible:shadow-[0_0_0_3px_rgb(34_166_214/0.22)]"
          >
            Reintentar
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * The answer between the two: a doubt. Smaller and without a colour of its
 * own, because it is not a third side: the fast answers stay the two big
 * ones, and this is where a word goes when neither is true.
 */
function Unsure({ onClick }: { onClick: () => void }) {
  return (
    <div
      className="flex w-14 flex-col items-center gap-2 pt-1 transition-opacity duration-[var(--answers-ease,150ms)]"
      style={{ opacity: "calc(1 - max(var(--yes, 0), var(--no, 0)) * 0.65)" }}
    >
      <button
        type="button"
        onClick={onClick}
        aria-label={UNSURE}
        title={UNSURE}
        className={cn(
          "text-text-secondary flex size-10 cursor-pointer items-center justify-center rounded-full outline-none",
          "bg-black/[0.05] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:hover:bg-white/[0.12]",
          "transition-[background-color,scale] duration-200 active:scale-95",
          "focus-visible:shadow-[0_0_0_3px_rgb(34_166_214/0.22)]",
        )}
      >
        <span aria-hidden className="font-heading text-[18px] leading-none font-semibold">
          ?
        </span>
      </button>
      <span
        aria-hidden
        className="text-text-secondary/80 text-[12px] leading-4 font-medium whitespace-nowrap"
      >
        {UNSURE}
      </span>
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
function Stamp({ tone }: { tone: "yes" | "no" | "write" }) {
  // "write" is a card of meanings pulled right: what a known word answers
  // with there is its meaning, so the mark is a speech bubble, not a check.
  const right = tone !== "no";
  const shown = handover(right ? TO_YES : TO_NO);
  return (
    <span
      aria-hidden
      data-slot="card-stamp"
      className={cn(
        "pointer-events-none absolute top-[14px] z-10 will-change-[opacity,scale]",
        right ? "left-[16px]" : "right-[16px]",
      )}
      style={{
        opacity: shown,
        rotate: `${right ? -10 : 10}deg`,
        scale: `calc(0.8 + 0.2 * ${shown})`,
      }}
    >
      {/* A sticker in the result's hand: a flat disc of the answer's colour,
          a thick black line and one hard shade. */}
      <svg viewBox="0 0 72 72" className="size-[62px] overflow-visible">
        <g stroke="#111" strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round">
          {tone === "write" ? (
            <g transform="translate(2 4) scale(0.56)">
              <path d={BUBBLE} transform="translate(6 7)" fill="#111" strokeWidth="8" />
              <path d={BUBBLE} fill={TONES.blue} strokeWidth="8" />
              <g fill="#111" stroke="none">
                <circle cx="40" cy="48" r="6" />
                <circle cx="59" cy="48" r="6" />
                <circle cx="78" cy="48" r="6" />
              </g>
            </g>
          ) : (
            <>
              <circle cx="39.5" cy="40" r="29" fill="#111" />
              <circle cx="36" cy="36" r="29" fill={tone === "yes" ? TONES.yesStrong : TONES.noStrong} />
              <path
                d={tone === "yes" ? "M23 37.5l9 9 17.5-19" : "M26 26l20 20M46 26L26 46"}
                fill="none"
                strokeWidth="6.5"
              />
            </>
          )}
        </g>
      </svg>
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
        // Flat colour with black on it, as the result's cards are: the same
        // in light and dark.
        "relative flex size-12 cursor-pointer items-center justify-center rounded-full text-[#111] outline-none",
        "border border-black/[0.1]",
        "shadow-[0_5px_5px_-2.5px_rgb(0_0_0/0.03),0_3px_3px_-1.5px_rgb(0_0_0/0.02),0_1px_1px_rgb(0_0_0/0.06)]",
        "transition-[filter,scale] duration-200 hover:brightness-[0.96] active:scale-95",
        "focus-visible:shadow-[0_0_0_3px_rgb(34_166_214/0.22)]",
      )}
      style={{ background: tone === "yes" ? TONES.yes : TONES.no }}
    >
      {/* The same button in its strong colour, coming up as the card goes its way. */}
      <span
        aria-hidden
        className="absolute inset-0 flex items-center justify-center rounded-full transition-opacity duration-[var(--answers-ease,150ms)]"
        style={{
          opacity: tone === "yes" ? "var(--yes, 0)" : "var(--no, 0)",
          background: tone === "yes" ? TONES.yesStrong : TONES.noStrong,
        }}
      >
        <Icon className="size-[22px]" strokeWidth={3.25} />
      </span>
      <Icon className="size-[22px]" strokeWidth={3.25} />
    </button>
  );
}
