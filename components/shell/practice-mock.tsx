"use client";

import { useState, type ReactNode } from "react";

import { ArrowRightIcon } from "./icons/generated/arrow-right-icon";
import { BookIcon } from "./icons/generated/book-icon";
import { ClockIcon } from "./icons/generated/clock-icon";
import { EarIcon } from "./icons/generated/ear-icon";
import { PencilLineIcon } from "./icons/generated/pencil-line-icon";
import { PhoneIcon } from "./icons/generated/phone-icon";
import { UsersIcon } from "./icons/generated/users-icon";
import { VoiceMidIcon } from "./icons/generated/voice-mid-icon";

import { cn } from "@/lib/utils";

/**
 * The practice screen mockup (#120, round 2): what they open every day.
 *
 * One column in the middle of the panel. The first card is the conversation,
 * the one thing asked of them daily, and it is the largest: a few minutes of
 * talking, with Talkeo or with people. Under it, the day's practice cards:
 * whatever reinforces what the last conversation showed was missing.
 *
 * It borrows the shell's own pieces so it reads as the same product: the
 * progress pill's grey for the main surface, the mode switch's thumb, the
 * composer's black round button, 13px text and the one curve. Everything in
 * it is placeholder.
 */

const EASE = "ease-[cubic-bezier(0.2,0.8,0,1)]";

type Partner = "talkeo" | "people";

const PARTNERS = {
  talkeo: {
    title: "Hablá con Talkeo",
    body: "Una charla sobre tu semana en el trabajo. Talkeo te sigue el ritmo y anota lo que te cuesta.",
    action: "Empezar",
  },
  people: {
    title: "Hablá con gente",
    body: "Una sala de voz con personas de tu nivel, sobre el mismo tema. Hay 3 hablando ahora.",
    action: "Unirme",
  },
} as const;

const CARDS = [
  {
    icon: PencilLineIcon,
    title: "Pasado simple",
    why: "Dijiste «I go yesterday» dos veces",
    minutes: 4,
  },
  {
    icon: EarIcon,
    title: "Escuchar a velocidad real",
    why: "Pediste que te repitan tres preguntas",
    minutes: 3,
  },
  {
    icon: BookIcon,
    title: "Palabras de trabajo",
    why: "Te faltaron 6 para contar tu proyecto",
    minutes: 3,
  },
] as const;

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
    <div className="mx-auto flex w-full max-w-[592px] flex-col px-6 pt-[72px] pb-12">
      <Rise shown={shown} order={0}>
        <p className="text-text-secondary text-[13px]">Viernes 20 de noviembre</p>
        <h1 className="font-heading text-foreground mt-1 text-[26px] leading-8 font-semibold tracking-[-0.02em]">
          Tu práctica de hoy
        </h1>
      </Rise>

      {/* The conversation: the day's main thing, so the one large card. */}
      <Rise shown={shown} order={1} className="mt-7">
        <section className="relative overflow-hidden rounded-[24px] bg-[#f2f2f2] p-5 dark:bg-[#262626]">
          {/* The orb's light, low in the corner, as in the shell's frame. */}
          <div
            aria-hidden
            className="pointer-events-none absolute right-0 bottom-0 h-56 w-[70%] bg-[radial-gradient(90%_100%_at_100%_100%,rgb(34_166_214/0.2),rgb(34_166_214/0.06)_50%,transparent_75%)]"
          />

          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="bg-surface-secondary border-border relative size-9 overflow-hidden rounded-full border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logo.png"
                  alt=""
                  className="absolute inset-[4.5%] h-[91%] w-[91%] rounded-full object-cover"
                />
              </span>
              <span className="text-foreground text-[13px] font-[500]">
                Conversación
              </span>
            </div>
            <PartnerSwitch partner={partner} onChange={setPartner} />
          </div>

          {/* Both partners' words are mounted in the same cell and cross-fade,
              so the card keeps the taller one's height and never jumps. */}
          <div className="relative mt-9 grid">
            {(Object.keys(PARTNERS) as Partner[]).map((key) => (
              <div
                key={key}
                inert={partner !== key}
                className={cn(
                  "col-start-1 row-start-1 transition-[opacity,translate] duration-300",
                  EASE,
                  partner !== key && "translate-y-1 opacity-0",
                )}
              >
                <h2 className="font-heading text-foreground text-[22px] leading-7 font-semibold tracking-[-0.015em]">
                  {PARTNERS[key].title}
                </h2>
                <p className="text-text-secondary mt-1.5 max-w-[400px] text-[14px] leading-[21px]">
                  {PARTNERS[key].body}
                </p>
              </div>
            ))}
          </div>

          <div className="relative mt-7 flex items-center justify-between">
            <span className="text-text-secondary flex items-center gap-1.5 text-[13px]">
              <ClockIcon className="size-4" />
              10 min
              <span
                className="bg-text-secondary/40 mx-1 size-[3px] rounded-full"
                aria-hidden
              />
              mínimo 5
            </span>
            <button
              type="button"
              onClick={partner === "talkeo" ? onTalk : undefined}
              className="relative flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[#1a1a1a] pr-4 pl-3.5 text-[13px] font-[500] text-white shadow-[0_5px_5px_-2.5px_rgb(0_0_0/0.06),0_1px_1px_rgb(0_0_0/0.1)] transition-[background-color,scale] duration-200 hover:bg-black active:scale-[0.97] dark:bg-white dark:text-black dark:hover:bg-[#ededed]"
            >
              <span className="relative size-[18px]">
                <PhoneIcon
                  className={cn(
                    "absolute inset-0 transition-[opacity,scale] duration-200",
                    partner !== "talkeo" && "scale-75 opacity-0",
                  )}
                />
                <UsersIcon
                  className={cn(
                    "absolute inset-0 transition-[opacity,scale] duration-200",
                    partner !== "people" && "scale-75 opacity-0",
                  )}
                />
              </span>
              <span className="grid">
                {(Object.keys(PARTNERS) as Partner[]).map((key) => (
                  <span
                    key={key}
                    aria-hidden={partner !== key}
                    className={cn(
                      "col-start-1 row-start-1 transition-opacity duration-200",
                      partner !== key && "opacity-0",
                    )}
                  >
                    {PARTNERS[key].action}
                  </span>
                ))}
              </span>
            </button>
          </div>
        </section>
      </Rise>

      <Rise shown={shown} order={2} className="mt-8">
        <div className="flex items-baseline justify-between px-1">
          <h2 className="text-foreground text-[13px] font-[500]">Para reforzar</h2>
          <p className="text-text-secondary text-[13px]">
            Sale de tu última conversación
          </p>
        </div>
      </Rise>

      <ul className="mt-3 flex flex-col gap-2">
        {CARDS.map(({ icon: Icon, title, why, minutes }, index) => (
          <Rise key={title} shown={shown} order={3 + index} as="li">
            <button
              type="button"
              className="group flex w-full cursor-pointer items-center gap-3.5 rounded-[20px] p-3 pr-4 text-left shadow-[0_0_0_1px_rgb(0_0_0/0.07),0_1px_2px_rgb(0_0_0/0.04)] transition-[background-color,box-shadow] duration-200 hover:bg-[#f7f7f7] hover:shadow-[0_0_0_1px_rgb(0_0_0/0.1),0_4px_12px_-4px_rgb(0_0_0/0.1)] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.1)] dark:hover:bg-white/[0.04]"
            >
              <span className="text-foreground/80 flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-[#f2f2f2] dark:bg-white/[0.08]">
                <Icon />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-foreground text-[14px] leading-5 font-[500]">
                  {title}
                </span>
                <span className="text-text-secondary truncate text-[13px] leading-5">
                  {why}
                </span>
              </span>
              <span className="text-text-secondary text-[13px] tabular-nums">
                {minutes} min
              </span>
              <span className="text-text-secondary group-hover:text-foreground flex size-8 shrink-0 items-center justify-center rounded-full transition-[color,translate] duration-200 group-hover:translate-x-0.5">
                <ArrowRightIcon />
              </span>
            </button>
          </Rise>
        ))}
      </ul>
    </div>
  );
}

/** With Talkeo or with people: the mode switch's own pill, with words. */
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
      className="relative grid grid-cols-2 rounded-full bg-black/[0.06] p-[3px] dark:bg-white/[0.08]"
    >
      <span
        aria-hidden
        className={cn(
          "bg-background absolute top-[3px] bottom-[3px] left-[3px] w-[calc(50%-3px)] rounded-full shadow-[0_1px_2px_rgb(0_0_0/0.1),0_0_0_0.5px_rgb(0_0_0/0.04)] transition-[translate] duration-300 dark:bg-white/15",
          EASE,
          partner === "people" && "translate-x-full",
        )}
      />
      {(
        [
          ["talkeo", VoiceMidIcon, "Talkeo"],
          ["people", UsersIcon, "Gente"],
        ] as const
      ).map(([key, Icon, label]) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={partner === key}
          onClick={() => onChange(key)}
          className={cn(
            "relative flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-full pr-3.5 pl-3 text-[13px] font-[500] transition-colors duration-200",
            partner === key
              ? "text-foreground"
              : "text-text-secondary hover:text-foreground",
          )}
        >
          <Icon className="size-4" />
          {label}
        </button>
      ))}
    </div>
  );
}

/** A block that comes up into place a beat after the one above it, and
    leaves at once. */
function Rise({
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
      style={{ transitionDelay: shown ? `${80 + order * 55}ms` : "0ms" }}
      className={cn(
        "transition-[opacity,translate] duration-500",
        EASE,
        !shown && "translate-y-3 opacity-0",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
