"use client";

import type { ReactNode } from "react";

import {
  FlameGlyph,
  ListenGlyph,
  PastGlyph,
  VoiceGlyph,
  WordsGlyph,
} from "./glyphs";
import { ArrowRightIcon } from "./icons/generated/arrow-right-icon";
import { EASE, PRIMARY, SURFACE, SURFACE_LIFTED } from "./look";

import { cn } from "@/lib/utils";

/**
 * The practice screen mockup (#120, round 2): what they open every day.
 *
 * A title and today's class as one column, top to bottom, in the order it is
 * done: the conversation first (a few minutes of talking with Talkeo), then
 * whatever reinforces what was missing when they talked. They are all today's
 * class, not a main thing and its extras (Joaquin, 20/nov), so they share one
 * surface and one grammar: a coloured glyph, then the name.
 *
 * The exercises stood as three cards side by side under the conversation.
 * That read as "pick one" rather than "this, then these", and a phone would
 * need the column anyway (Joaquin, 20/nov). So the order is said twice: by
 * the column, and by the first card being the only one with its button while
 * the rest carry their place in the line.
 *
 * Talking with people instead of with Talkeo had a choice in the first card.
 * It is out until that exists: for now there is one way to talk.
 *
 * The page is plain white. A top-to-bottom wash and then a drifting glow at
 * the foot were both tried and taken out: this is the screen they open every
 * day, on a phone too (the glow is in a522e2f).
 *
 * The shapes and weights are in `look.ts`. Everything here is placeholder.
 */

const NEXT = [
  { Glyph: PastGlyph, title: "Pasado simple" },
  { Glyph: ListenGlyph, title: "Escuchar más rápido" },
  { Glyph: WordsGlyph, title: "Palabras de trabajo" },
] as const;

/** Days practised in a row. */
const STREAK = 4;

export function PracticeMock({ shown }: { shown: boolean }) {
  return (
    // A third of the spare height goes above the column and two thirds
    // below. Pinned near the top it looked stranded on a tall window, and
    // dead centre it looked sunk, with the field floating at the foot
    // (Joaquin, 20/nov).
    <div className="relative flex min-h-full flex-col before:flex-[1] after:flex-[2]">
      <div className="relative mx-auto flex w-full max-w-[640px] flex-col px-6 pt-12 pb-10">
        <Arrive
          shown={shown}
          order={0}
          className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4"
        >
          <h1 className="text-foreground text-[30px] leading-9 font-[550] tracking-[-0.02em]">
            Tu práctica de hoy
          </h1>
          <p className="text-foreground flex h-8 items-center gap-1.5 rounded-[12px] pr-3 pl-2 text-[14px] font-[500] shadow-[0_0_0_1px_rgb(0_0_0/0.07),0_1px_2px_rgb(0_0_0/0.04)] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.12)]">
            <FlameGlyph className="size-5" />
            {STREAK} días de racha
          </p>
        </Arrive>

        <ol className="mt-6 flex flex-col gap-3">
          {/* What is done now: the only card with its button. */}
          <Arrive shown={shown} order={1} as="li">
            <section
              className={cn(SURFACE, "flex items-center gap-4 py-5 pr-5 pl-5")}
            >
              <VoiceGlyph />
              <div className="min-w-0 flex-1">
                <h2 className="text-foreground text-[17px] leading-6 font-[550] tracking-[-0.01em]">
                  Conversación
                </h2>
                <p className="text-text-secondary mt-0.5 text-[14px] leading-5">
                  Unos minutos hablando con Talkeo
                </p>
              </div>
              {/* It opens nothing yet. It used to start the call on the home
                  screen, which is Talkeo the assistant; the conversation of
                  a class is a different agent, for role play and the like
                  (Joaquin, 20/nov). */}
              <button
                type="button"
                className={cn(
                  PRIMARY,
                  "group flex h-9 shrink-0 cursor-pointer items-center gap-1.5 pr-3 pl-3.5 text-[14px] transition-[background-color,scale] duration-200 active:scale-[0.97]",
                )}
              >
                Comenzar
                <ArrowRightIcon className="size-4 transition-[translate] duration-200 group-hover:translate-x-0.5" />
              </button>
            </section>
          </Arrive>

          {/* What comes after, in order: each says its place in the line. */}
          {NEXT.map(({ Glyph, title }, index) => (
            <Arrive key={title} shown={shown} order={2 + index} as="li">
              <button
                type="button"
                className={cn(
                  SURFACE,
                  SURFACE_LIFTED,
                  "flex h-16 w-full cursor-pointer items-center gap-4 px-5 text-left transition-[box-shadow,scale] duration-200 active:scale-[0.99]",
                )}
              >
                <Glyph />
                <span className="text-foreground min-w-0 flex-1 truncate text-[15px] leading-[22px] font-[550]">
                  {title}
                </span>
                <span
                  aria-label={`Paso ${index + 2} de ${NEXT.length + 1}`}
                  className="text-text-secondary/70 text-[13px] font-[500] tabular-nums"
                >
                  {index + 2}
                </span>
              </button>
            </Arrive>
          ))}
        </ol>
      </div>
    </div>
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
