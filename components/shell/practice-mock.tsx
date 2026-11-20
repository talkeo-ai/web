"use client";

import { useState, type ReactNode } from "react";

import {
  FlameGlyph,
  ListenGlyph,
  PastGlyph,
  PeopleGlyph,
  VoiceGlyph,
  WordsGlyph,
} from "./glyphs";
import { ArrowRightIcon } from "./icons/generated/arrow-right-icon";
import { EASE, PRIMARY, SURFACE, SURFACE_LIFTED, TILE, TRAY } from "./look";

import { cn } from "@/lib/utils";

/**
 * The practice screen mockup (#120, round 2): what they open every day.
 *
 * A title, the conversation, and the day's exercises, in that order and in
 * one block: the conversation is the one thing asked of them daily (a few
 * minutes of talking, with Talkeo or with people) and the exercises are
 * whatever reinforces what was missing when they talked. They are all
 * today's class, not a main thing and its extras (Joaquin, 20/nov), so they
 * share one surface, one distance and one grammar: the name at the top left,
 * a coloured glyph at the bottom left. The conversation is the same card
 * wider, with its choice and its button.
 *
 * The page is the admin reference's home: a title, one wide box that is the
 * main thing to do, and a row of three cards under it. The cards are an
 * assistant app's grid: a name and a glyph, nothing else. A line under each
 * exercise saying why it was chosen came out: it may not be known when the
 * screen opens, and it read as noise (Joaquin, 20/nov).
 *
 * The shapes and weights are in `look.ts`. Everything here is placeholder.
 */

type Partner = "talkeo" | "people";

const PARTNERS = {
  talkeo: {
    label: "Talkeo",
    line: "Unos minutos hablando con Talkeo",
    Glyph: VoiceGlyph,
  },
  people: {
    label: "Gente",
    line: "Unos minutos hablando con gente de tu nivel",
    Glyph: PeopleGlyph,
  },
} as const;

const PARTNER_KEYS = Object.keys(PARTNERS) as Partner[];

const CARDS = [
  { Glyph: PastGlyph, title: "Pasado simple" },
  { Glyph: ListenGlyph, title: "Escuchar más rápido" },
  { Glyph: WordsGlyph, title: "Palabras de trabajo" },
] as const;

/** Days practised in a row. */
const STREAK = 4;

export function PracticeMock({
  shown,
  onTalk,
}: {
  shown: boolean;
  /** Start the conversation with Talkeo. */
  onTalk: () => void;
}) {
  const [partner, setPartner] = useState<Partner>("talkeo");

  return (
    <div className="relative min-h-full">
      {/* A glow rising from the foot of the panel, behind the field: three
          soft lights in the glyphs' colours, blurred into one another and
          fading out upwards. The top of the page stays plain white, where a
          straight top-to-bottom wash read as cheap (Joaquin, 20/nov). */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-80 overflow-hidden [mask-image:linear-gradient(to_top,black,rgb(0_0_0/0.55)_35%,rgb(0_0_0/0.15)_65%,transparent)]"
      >
        {/* Each light is a radial fade with its centre under the panel's
            edge, so only the top of its halo shows: saturated at the very
            foot, gone well before the cards. Solid discs under one blur
            showed their outline and looked milky. They drift slowly, each at
            its own pace. */}
        <div className="absolute inset-x-0 -bottom-44 h-[420px] blur-[28px]">
          <span className="absolute bottom-0 left-[-6%] h-full w-[52%] animate-[shell-drift_19s_ease-in-out_infinite_alternate] bg-[radial-gradient(closest-side,rgb(34_166_214/0.55),rgb(34_166_214/0.18)_55%,transparent)]" />
          <span className="absolute bottom-0 left-[22%] h-[92%] w-[46%] animate-[shell-drift_26s_ease-in-out_infinite_alternate-reverse] bg-[radial-gradient(closest-side,rgb(124_92_252/0.5),rgb(124_92_252/0.16)_55%,transparent)]" />
          <span className="absolute bottom-0 left-[46%] h-[88%] w-[40%] animate-[shell-drift_22s_ease-in-out_infinite_alternate] bg-[radial-gradient(closest-side,rgb(255_95_162/0.4),rgb(255_95_162/0.12)_55%,transparent)]" />
          <span className="absolute right-[-6%] bottom-0 h-full w-[46%] animate-[shell-drift_30s_ease-in-out_infinite_alternate-reverse] bg-[radial-gradient(closest-side,rgb(255_163_60/0.5),rgb(255_163_60/0.16)_55%,transparent)]" />
        </div>
      </div>

      <div className="relative mx-auto flex w-full max-w-[720px] flex-col px-6 pt-[max(72px,13vh)] pb-28">
        <Arrive
          shown={shown}
          order={0}
          className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4"
        >
          <h1 className="text-foreground text-[30px] leading-9 font-[550] tracking-[-0.02em]">
            Tu práctica de hoy
          </h1>
          {/* The streak, said once: a flame and a number. A strip of the
              week's days stood here and was more than the title needed. */}
          <p
            aria-label={`Racha de ${STREAK} días`}
            className="text-text-secondary flex items-center gap-1.5 text-[14px] leading-5"
          >
            <FlameGlyph className="size-5" />
            <span>
              <span className="text-foreground font-[550]">{STREAK}</span> días
            </span>
          </p>
        </Arrive>

        <Arrive shown={shown} order={1} className="mt-6">
          <section className={cn(SURFACE, "flex min-h-[140px] flex-col p-5")}>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-foreground text-[17px] leading-6 font-[550] tracking-[-0.01em]">
                  Conversación
                </h2>
                {/* Both lines are mounted in one cell: changing partner
                    brings one into focus as the other goes out of it. */}
                <p className="text-text-secondary mt-0.5 grid text-[14px] leading-5">
                  {PARTNER_KEYS.map((key) => (
                    <span
                      key={key}
                      aria-hidden={partner !== key}
                      className={cn(
                        "col-start-1 row-start-1 transition-[opacity,filter] duration-300",
                        EASE,
                        partner !== key && "opacity-0 blur-[4px]",
                      )}
                    >
                      {PARTNERS[key].line}
                    </span>
                  ))}
                </p>
              </div>
              <PartnerSwitch partner={partner} onChange={setPartner} />
            </div>

            <div className="mt-auto flex items-end justify-between gap-4 pt-4">
              <span className="relative size-7">
                {PARTNER_KEYS.map((key) => {
                  const { Glyph } = PARTNERS[key];
                  return (
                    <Glyph
                      key={key}
                      className={cn(
                        "absolute inset-0 transition-[opacity,scale,filter] duration-300",
                        EASE,
                        partner !== key && "scale-75 opacity-0 blur-[3px]",
                      )}
                    />
                  );
                })}
              </span>
              <button
                type="button"
                onClick={partner === "talkeo" ? onTalk : undefined}
                className={cn(
                  PRIMARY,
                  "group flex h-9 cursor-pointer items-center gap-1.5 pr-3 pl-3.5 text-[14px] transition-[background-color,scale] duration-200 active:scale-[0.97]",
                )}
              >
                Comenzar
                <ArrowRightIcon className="size-4 transition-[translate] duration-200 group-hover:translate-x-0.5" />
              </button>
            </div>
          </section>
        </Arrive>

        <ul className="mt-3 grid grid-cols-3 gap-3">
          {CARDS.map(({ Glyph, title }, index) => (
            <Arrive key={title} shown={shown} order={2 + index} as="li">
              <button
                type="button"
                className={cn(
                  SURFACE,
                  SURFACE_LIFTED,
                  "flex h-[120px] w-full cursor-pointer flex-col justify-between p-5 text-left transition-[box-shadow,scale] duration-200 active:scale-[0.985]",
                )}
              >
                <span className="text-foreground text-[15px] leading-[22px] font-[550]">
                  {title}
                </span>
                <Glyph />
              </button>
            </Arrive>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** With Talkeo or with people. */
function PartnerSwitch({
  partner,
  onChange,
}: {
  partner: Partner;
  onChange: (next: Partner) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Con quién hablar"
      className={cn(TRAY, "relative grid shrink-0 grid-cols-2")}
    >
      <span
        aria-hidden
        className={cn(
          TILE,
          "absolute top-[3px] bottom-[3px] left-[3px] w-[calc(50%-3px)] transition-[translate] duration-300",
          EASE,
          partner === "people" && "translate-x-full",
        )}
      />
      {PARTNER_KEYS.map((key) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={partner === key}
          onClick={() => onChange(key)}
          className={cn(
            "relative flex h-[30px] cursor-pointer items-center justify-center rounded-[9px] px-4 text-[14px] font-[500] transition-colors duration-200",
            partner === key
              ? "text-foreground"
              : "text-text-secondary hover:text-foreground",
          )}
        >
          {PARTNERS[key].label}
        </button>
      ))}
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
