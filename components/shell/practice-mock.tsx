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
import { EASE, PRIMARY, SURFACE } from "./look";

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
 * only one that could be started. The rows themselves are not pressed.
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

/** Days practised in a row, before today. */
const STREAK = 4;

export function PracticeMock({ shown }: { shown: boolean }) {
  const [done, setDone] = useState(0);
  const finished = done === STEPS.length;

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
            const state =
              index < done ? "done" : index === done ? "now" : "later";
            return (
              <Arrive key={title} shown={shown} order={1 + index} as="li">
                <div
                  aria-current={state === "now" ? "step" : undefined}
                  className={cn(
                    SURFACE,
                    "flex min-h-16 items-center gap-4 px-5 py-4",
                  )}
                >
                  <Glyph />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-foreground truncate text-[15px] leading-[22px] font-[550]">
                      {title}
                    </h2>
                    {note ? (
                      <p className="text-text-secondary text-[14px] leading-5">
                        {note}
                      </p>
                    ) : null}
                  </div>
                  <Place
                    number={index + 1}
                    done={state === "done"}
                    now={state === "now"}
                  />
                </div>
              </Arrive>
            );
          })}
        </ol>

        <Arrive shown={shown} order={1 + STEPS.length} className="mt-5">
          <NextButton
            done={done}
            onNext={() => setDone((count) => Math.min(count + 1, STEPS.length))}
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
      <span
        aria-hidden={done}
        className={cn(
          "text-[13px] font-[500] tabular-nums transition-[opacity,scale,filter,color] duration-300",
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
          "absolute inset-0.5 size-5 transition-[opacity,scale] duration-400",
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
function NextButton({ done, onNext }: { done: number; onNext: () => void }) {
  const finished = done === STEPS.length;
  const labels = ["Comenzar", "Continuar", "Practicar más"] as const;
  const label = finished ? 2 : done === 0 ? 0 : 1;

  return (
    <div className="flex items-center justify-between gap-4">
      {/* How much of today is done: one mark per step, filling as they go,
          and the count in words. Finished, the count gives way to a line
          saying so. */}
      <div className="flex items-center gap-3 pl-1">
        <span aria-hidden className="flex gap-1">
          {STEPS.map(({ title }, index) => (
            <span
              key={title}
              className="relative h-1.5 w-5 overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/[0.12]"
            >
              <span
                className={cn(
                  "absolute inset-0 origin-left rounded-full bg-[#22a6d6] transition-[scale] duration-500",
                  EASE,
                  index >= done && "scale-x-0",
                )}
              />
            </span>
          ))}
        </span>
        <p className="grid text-[14px] leading-5">
          <span
            aria-hidden={finished}
            className={cn(
              "text-text-secondary col-start-1 row-start-1 tabular-nums transition-[opacity,filter] duration-300",
              EASE,
              finished && "opacity-0 blur-[3px]",
            )}
          >
            {Math.min(done, STEPS.length - 1)} de {STEPS.length}
          </span>
          <span
            aria-hidden={!finished}
            className={cn(
              "text-foreground col-start-1 row-start-1 font-[550] whitespace-nowrap transition-[opacity,filter] duration-300",
              EASE,
              finished ? "delay-150" : "opacity-0 blur-[3px]",
            )}
          >
            Listo por hoy
          </span>
        </p>
      </div>
      {/* Mock: after the last step it opens nothing yet. */}
      <button
        type="button"
        onClick={onNext}
        className={cn(
          PRIMARY,
          "group flex h-9 cursor-pointer items-center gap-1.5 pr-3 pl-3.5 text-[14px] transition-[background-color,scale] duration-200 active:scale-[0.97]",
        )}
      >
        <span className="grid">
          {labels.map((text, index) => (
            <span
              key={text}
              aria-hidden={label !== index}
              className={cn(
                "col-start-1 row-start-1 text-center transition-[opacity,filter] duration-300",
                EASE,
                label !== index && "opacity-0 blur-[3px]",
              )}
            >
              {text}
            </span>
          ))}
        </span>
        <ArrowRightIcon className="size-4 transition-[translate] duration-200 group-hover:translate-x-0.5" />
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
  vx: number;
  vy: number;
  /** Width and height of the piece of paper. */
  w: number;
  h: number;
  /** Its spin on the page, and how fast. */
  angle: number;
  spin: number;
  /** Its tumble towards and away from the eye, and how fast. */
  flip: number;
  tumble: number;
  /** How much it sways sideways as it falls. */
  sway: number;
  color: string;
  round: boolean;
  life: number;
};

/**
 * Confetti for a finished class, drawn on a canvas over the page.
 *
 * Two throws, from the lower left and the lower right, each up and towards
 * the middle, so the paper crosses over the list and falls through it. Each
 * piece is thrown hard and slowed by the air, then falls slowly, swaying and
 * tumbling: fast at first and long in the fall is what makes it read as
 * paper and not as dots following a curve. It fades out near the end rather
 * than piling up or being cut off.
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
    const reach = Math.min(width / 2, 420);
    const pieces: Piece[] = [];
    for (const side of [-1, 1]) {
      for (let index = 0; index < 80; index += 1) {
        // Up and towards the middle, spread over a wide fan.
        const direction = -Math.PI / 2 - side * between(0.15, 0.95);
        const speed = between(650, 1500);
        const round = Math.random() < 0.2;
        pieces.push({
          x: width / 2 + side * reach,
          y: height * 0.82,
          vx: Math.cos(direction) * speed,
          vy: Math.sin(direction) * speed,
          w: round ? between(5, 7) : between(6, 10),
          h: round ? 0 : between(3.5, 6),
          angle: between(0, Math.PI * 2),
          spin: between(-7, 7),
          flip: between(0, Math.PI * 2),
          tumble: between(4, 11),
          sway: between(20, 70),
          color:
            CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
          round,
          life: between(2.4, 3.6),
        });
      }
    }

    let frame = 0;
    let last = performance.now();
    let age = 0;
    const draw = (now: number) => {
      const step = Math.min((now - last) / 1000, 0.033);
      last = now;
      age += step;
      context.clearRect(0, 0, width, height);
      let alive = false;
      // The air takes most of the throw in the first half second.
      const drag = Math.exp(-2.1 * step);
      for (const piece of pieces) {
        if (age > piece.life) continue;
        alive = true;
        piece.vx *= drag;
        piece.vy = piece.vy * drag + 620 * step;
        piece.flip += piece.tumble * step;
        piece.angle += piece.spin * step;
        piece.x += (piece.vx + Math.sin(piece.flip) * piece.sway) * step;
        piece.y += piece.vy * step;

        const left = piece.life - age;
        context.globalAlpha = Math.min(1, left / 0.6);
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
      context.globalAlpha = 1;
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
