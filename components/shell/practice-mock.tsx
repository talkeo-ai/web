"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import {
  FlameGlyph,
  ListenGlyph,
  PastGlyph,
  VoiceGlyph,
  WordsGlyph,
} from "./glyphs";
import { ArrowRightIcon } from "./icons/generated/arrow-right-icon";
import { EASE, PRIMARY, SECONDARY, SURFACE, SURFACE_LIFTED } from "./look";

import { prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * The practice screen mockup (#120, round 2): what they open every day.
 *
 * A title and today's class as one column, top to bottom, in the order it is
 * done: the conversation first (a few minutes of talking), then whatever
 * reinforces what was missing when they talked. They are all today's class,
 * not a main thing and its extras (Joaquin, 20/nov), so they share one
 * surface and one grammar: a coloured glyph, then the name.
 *
 * The exercises stood as three cards side by side under the conversation.
 * That read as "pick one" rather than "this, then these", and a phone would
 * need the column anyway (Joaquin, 20/nov).
 *
 * There is one button, under the list at its right edge, and it always does
 * what comes next: the list says where they are and the button moves them on.
 * A done step keeps its colour and its ink and only trades its number for a
 * tick: greyed out it looked disabled, and like a penalty for having done it.
 * The step that is next is not raised either, a heavier shadow on it looked
 * out of place; its number is in full ink and the button is right under it
 * (Joaquin, 20/nov). The button used to live in the first card, which made that card the
 * only one that could be started. The rows can be pressed too, to do a
 * step out of order or do one again.
 *
 * Mock: pressing the button marks the step as done instead of opening it.
 * The conversation of a class is its own agent (role play and the like), not
 * Talkeo the assistant on the home screen, and neither it nor the exercises
 * have a screen yet. When the last one is done the streak goes up by one and
 * confetti is thrown.
 *
 * The page is plain white. A top-to-bottom wash and then a drifting glow at
 * the foot were both tried and taken out: this is the screen they open every
 * day, on a phone too (the glow is in a522e2f).
 *
 * The shapes and weights are in `look.ts`. Everything here is placeholder.
 */

const STEPS = [
  {
    Glyph: VoiceGlyph,
    title: "Conversación",
    note: "Unos minutos hablando con Talkeo",
  },
  { Glyph: PastGlyph, title: "Pasado simple", note: null },
  { Glyph: ListenGlyph, title: "Escuchar más rápido", note: null },
  { Glyph: WordsGlyph, title: "Palabras de trabajo", note: null },
] as const;

/** What is said beside the progress, by how many steps are done. */
const CHEERS = [
  "Cuatro pasos y listo",
  "Buen arranque",
  "Vas por la mitad",
  "Te queda uno",
  "Listo por hoy",
] as const;

/** Days practised in a row, before today. */
const STREAK = 4;

export function PracticeMock({ shown }: { shown: boolean }) {
  // Which steps are done, by their place in the list.
  const [steps, setSteps] = useState<readonly boolean[]>(() =>
    STEPS.map(() => false),
  );
  const done = steps.filter(Boolean).length;
  const finished = done === STEPS.length;
  // What the button does: the first step still to do.
  const next = steps.indexOf(false);
  // Mock: doing a step marks it done. Doing a done one again leaves it done.
  const complete = (index: number) =>
    setSteps((list) => list.map((value, at) => value || at === index));

  return (
    // A third of the spare height goes above the column and two thirds
    // below. Pinned near the top it looked stranded on a tall window, and
    // dead centre it looked sunk, with the field floating at the foot
    // (Joaquin, 20/nov).
    <div className="relative flex min-h-full flex-col before:flex-[1] after:flex-[2]">
      <Confetti run={finished} />

      <div className="relative mx-auto flex w-full max-w-[640px] flex-col px-6 pt-12 pb-10">
        <Arrive
          shown={shown}
          order={0}
          className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4"
        >
          <h1 className="text-foreground text-[30px] leading-9 font-[550] tracking-[-0.02em]">
            Tu práctica de hoy
          </h1>
          <Streak days={STREAK} grown={finished} />
        </Arrive>

        <ol className="mt-6 flex flex-col gap-3">
          {STEPS.map(({ Glyph, title, note }, index) => {
            const state = steps[index]
              ? "done"
              : index === next
                ? "now"
                : "later";
            return (
              <Arrive key={title} shown={shown} order={1 + index} as="li">
                {/* Any step can be done from its row, in any order, and a
                    done one done again; the button under the list is only
                    the shortcut to whatever is next. */}
                <button
                  type="button"
                  aria-current={state === "now" ? "step" : undefined}
                  onClick={() => complete(index)}
                  className={cn(
                    SURFACE,
                    SURFACE_LIFTED,
                    "group/row flex min-h-16 w-full cursor-pointer items-center gap-4 px-5 py-4 text-left transition-[box-shadow,scale] duration-200 active:scale-[0.995]",
                  )}
                >
                  <Glyph />
                  <span className="min-w-0 flex-1">
                    <span className="text-foreground block truncate text-[15px] leading-[22px] font-[550]">
                      {title}
                    </span>
                    {note ? (
                      <span className="text-text-secondary block text-[14px] leading-5">
                        {note}
                      </span>
                    ) : null}
                  </span>
                  <Place
                    number={index + 1}
                    done={state === "done"}
                    now={state === "now"}
                  />
                </button>
              </Arrive>
            );
          })}
        </ol>

        <Arrive shown={shown} order={1 + STEPS.length} className="mt-5">
          <NextButton
            steps={steps}
            next={next}
            onNext={() => {
              if (next !== -1) complete(next);
            }}
          />
        </Arrive>
      </div>
    </div>
  );
}

/**
 * A step's place in the line, at the right of its row: its number until it is
 * done, then a tick. Both are mounted; one goes out of focus as the other
 * comes in, and the tick is drawn as it does.
 */
function Place({
  number,
  done,
  now,
}: {
  number: number;
  done: boolean;
  /** The step that is next: its number is in full ink. */
  now: boolean;
}) {
  return (
    <span className="relative flex size-6 shrink-0 items-center justify-center">
      {/* Under the pointer the row says it can be opened: the number or the
          tick gives way to an arrow. */}
      <ArrowRightIcon className="text-foreground absolute inset-1 size-4 -translate-x-1 opacity-0 transition-[opacity,translate] duration-200 group-hover/row:translate-x-0 group-hover/row:opacity-100" />
      <span
        aria-hidden={done}
        className={cn(
          "text-[13px] font-[500] tabular-nums transition-[opacity,scale,filter,color] duration-300 group-hover/row:opacity-0",
          EASE,
          now ? "text-foreground" : "text-text-secondary/70",
          done && "scale-75 opacity-0 blur-[3px]",
        )}
      >
        {number}
      </span>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        role="img"
        aria-label="Hecho"
        aria-hidden={!done}
        className={cn(
          "absolute inset-0.5 size-5 transition-[opacity,scale] duration-400 group-hover/row:opacity-0",
          EASE,
          !done && "scale-50 opacity-0",
        )}
      >
        <circle cx="12" cy="12" r="10" fill="#22a6d6" />
        <path
          d="m7.75 12.25 2.9 2.9 5.6-6.05"
          stroke="white"
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={done ? 0 : 1}
          className={cn(
            "transition-[stroke-dashoffset] duration-400",
            EASE,
            done && "delay-150",
          )}
        />
      </svg>
    </span>
  );
}

/**
 * The streak: a flame and the count. When today's class is finished the
 * count rolls up by one.
 */
function Streak({ days, grown }: { days: number; grown: boolean }) {
  return (
    <p
      aria-label={`${grown ? days + 1 : days} días de racha`}
      className="text-foreground flex h-8 items-center gap-1.5 rounded-[12px] pr-3 pl-2 text-[14px] font-[500] shadow-[0_0_0_1px_rgb(0_0_0/0.07),0_1px_2px_rgb(0_0_0/0.04)] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.12)]"
    >
      <FlameGlyph className="size-5" />
      <span aria-hidden className="flex items-center gap-1">
        <span className="relative grid h-5 overflow-hidden tabular-nums">
          {[days, days + 1].map((count, index) => (
            <span
              key={count}
              className={cn(
                "col-start-1 row-start-1 leading-5 transition-[translate,opacity] duration-500",
                EASE,
                grown && "delay-300",
                index === 0
                  ? grown && "-translate-y-full opacity-0"
                  : !grown && "translate-y-full opacity-0",
              )}
            >
              {count}
            </span>
          ))}
        </span>
        días de racha
      </span>
    </p>
  );
}

/**
 * The one button: it starts the class, then carries on with whatever is
 * next. It stays once everything is done, offering more practice: finishing
 * the class does not close anything. A short line beside it says the day is
 * done. A longer sentence with a link to run the class again stood here and
 * was too much (Joaquin, 20/nov).
 */
function NextButton({
  steps,
  next,
  onNext,
}: {
  /** Which steps are done, by their place in the list. */
  steps: readonly boolean[];
  /** The step the button opens, or -1 once they are all done. */
  next: number;
  onNext: () => void;
}) {
  const done = steps.filter(Boolean).length;
  const finished = done === STEPS.length;
  // The button is as wide as what it says. The width is measured rather
  // than left to the layout so that it can move from one to the next.
  const content = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState<number>();
  useEffect(() => {
    const element = content.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setWidth(element.offsetWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="flex items-center justify-between gap-4">
      {/* How much of today is done, at the left of the button: one short
          mark per step, of a fixed size so nothing here changes length, and
          a line that says where they are in words a person would use
          rather than a count. A bare count read as text from nowhere; a
          line stretched to the button changed length with the button; a
          line under the title was liked less than this place (Joaquin,
          20/nov). */}
      <div className="flex min-w-0 items-center gap-3 pl-1">
        <span
          role="img"
          aria-label={`${done} de ${STEPS.length} hechos`}
          className="flex shrink-0 gap-1"
        >
          {STEPS.map(({ title }, index) => (
            <span
              key={title}
              className="relative h-1.5 w-5 overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/[0.12]"
            >
              <span
                className={cn(
                  "absolute inset-0 origin-left rounded-full bg-[#22a6d6] transition-[scale] duration-500",
                  EASE,
                  // It counts how many are done, not which: it fills from
                  // the left even when a step is done out of order.
                  index >= done && "scale-x-0",
                )}
              />
            </span>
          ))}
        </span>
        <p
          key={done}
          className={cn(
            "animate-[shell-arrive_420ms_cubic-bezier(0.2,0.8,0,1)_both] truncate text-[14px] leading-5",
            finished ? "text-foreground font-[550]" : "text-text-secondary",
          )}
        >
          {CHEERS[done]}
        </p>
      </div>
      {/* It names what it opens: the number the step carries in the list
          and the step's name. "Comenzar" alone did not say which one, and
          the button was as wide as its longest wording whatever it said
          (Joaquin, 20/nov); now it is as wide as what it says and the
          width follows when that changes.
          Mock: after the last step it opens nothing yet. */}
      <button
        type="button"
        onClick={onNext}
        style={{ width }}
        className={cn(
          // The class's own button is the filled one. What it turns into at
          // the end leads somewhere else, so it is the quiet one.
          finished ? SECONDARY : PRIMARY,
          "group h-9 shrink-0 cursor-pointer overflow-hidden text-[14px] transition-[width,background-color,color,box-shadow,scale] duration-300 active:scale-[0.97]",
          EASE,
        )}
      >
        <span
          ref={content}
          className="flex h-full w-max items-center gap-2 pr-3 pl-2"
        >
          <span
            key={next}
            className="flex animate-[shell-arrive_380ms_cubic-bezier(0.2,0.8,0,1)_both] items-center gap-2"
          >
            {finished ? (
              <span className="pl-1.5">Otros ejercicios</span>
            ) : (
              <>
                <span className="flex size-5 items-center justify-center rounded-full bg-white/20 text-[12px] tabular-nums dark:bg-black/15">
                  {next + 1}
                </span>
                {STEPS[next].title}
              </>
            )}
          </span>
          <ArrowRightIcon className="size-4 transition-[translate] duration-200 group-hover:translate-x-0.5" />
        </span>
      </button>
    </div>
  );
}

const CONFETTI_COLORS = [
  "#22a6d6",
  "#8ad6f0",
  "#7c5cfc",
  "#b9a8ff",
  "#ec4f8c",
  "#ff8f1f",
  "#ffc94a",
  "#1fbf75",
];

type Piece = {
  x: number;
  y: number;
  /** How fast it falls, and how long it waits before it starts. */
  fall: number;
  wait: number;
  /** Width and height of the piece of paper. */
  w: number;
  h: number;
  /** Its spin on the page, and how fast. */
  angle: number;
  spin: number;
  /** Its tumble towards and away from the eye, and how fast. */
  flip: number;
  tumble: number;
  /** How far it sways sideways as it falls. */
  sway: number;
  color: string;
  round: boolean;
};

/**
 * Confetti for a finished class, drawn on a canvas over the whole panel.
 *
 * It falls from above the top edge, across the full width, each piece
 * starting a little after the last so it comes down as a shower and not as a
 * sheet. Each falls at its own steady pace, swaying and tumbling, and leaves
 * through the bottom edge. Two throws from the lower corners stood here
 * first; Joaquin preferred it coming down over the whole page (20/nov).
 *
 * Drawn by code, which the stylesheet's reduced-motion rule cannot reach, so
 * it is skipped here when that is asked for.
 */
function Confetti({ run }: { run: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!run || !canvas || prefersReducedMotion()) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const { width, height } = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    context.scale(ratio, ratio);

    const between = (low: number, high: number) =>
      low + Math.random() * (high - low);
    // As many pieces as the panel is wide, within reason.
    const count = Math.round(Math.min(Math.max(width / 6, 90), 220));
    const pieces: Piece[] = Array.from({ length: count }, () => {
      const round = Math.random() < 0.2;
      return {
        x: between(0, width),
        y: -12,
        fall: between(190, 430),
        wait: between(0, 1.5),
        w: round ? between(5, 7) : between(6, 10),
        h: round ? 0 : between(3.5, 6),
        angle: between(0, Math.PI * 2),
        spin: between(-5, 5),
        flip: between(0, Math.PI * 2),
        tumble: between(3, 9),
        sway: between(15, 55),
        color:
          CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        round,
      };
    });

    let frame = 0;
    let last = performance.now();
    let age = 0;
    const draw = (now: number) => {
      const step = Math.min((now - last) / 1000, 0.033);
      last = now;
      age += step;
      context.clearRect(0, 0, width, height);
      let alive = false;
      for (const piece of pieces) {
        if (piece.y > height + 12) continue;
        alive = true;
        if (age < piece.wait) continue;
        piece.flip += piece.tumble * step;
        piece.angle += piece.spin * step;
        piece.x += Math.sin(piece.flip * 0.5) * piece.sway * step;
        // Face-on to the air it falls slower than edge-on.
        piece.y +=
          piece.fall * (0.75 + 0.25 * Math.abs(Math.sin(piece.flip))) * step;

        context.fillStyle = piece.color;
        context.save();
        context.translate(piece.x, piece.y);
        context.rotate(piece.angle);
        if (piece.round) {
          context.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(piece.flip)));
          context.beginPath();
          context.arc(0, 0, piece.w / 2, 0, Math.PI * 2);
          context.fill();
        } else {
          // Seen edge-on it is a sliver; face-on, its full height.
          const seen = piece.h * (0.15 + 0.85 * Math.abs(Math.cos(piece.flip)));
          context.fillRect(-piece.w / 2, -seen / 2, piece.w, seen);
        }
        context.restore();
      }
      if (alive) frame = requestAnimationFrame(draw);
      else context.clearRect(0, 0, width, height);
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [run]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute inset-0 z-10 size-full"
    />
  );
}

/** A block coming into focus a beat after the one above it: soft and a few
    pixels low, then sharp and in place. It leaves at once. */
function Arrive({
  shown,
  order,
  as: Tag = "div",
  className,
  children,
}: {
  shown: boolean;
  order: number;
  as?: "div" | "li";
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag
      style={{ transitionDelay: shown ? `${60 + order * 60}ms` : "0ms" }}
      className={cn(
        "transition-[opacity,translate,filter] duration-500",
        EASE,
        !shown && "translate-y-1.5 opacity-0 blur-[6px]",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
