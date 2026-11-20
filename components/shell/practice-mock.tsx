"use client";

import { useState, type ReactNode } from "react";

import { ArrowRightIcon } from "./icons/generated/arrow-right-icon";
import { BookIcon } from "./icons/generated/book-icon";
import { EarIcon } from "./icons/generated/ear-icon";
import { PencilLineIcon } from "./icons/generated/pencil-line-icon";

import { cn } from "@/lib/utils";

/**
 * The practice screen mockup (#120, round 2): what they open every day.
 *
 * One column in the middle of the panel, one list. The first card is the
 * conversation, the one thing asked of them daily: a few minutes of talking,
 * with Talkeo or with people. After it, at the same distance and on the same
 * surface, the day's practice cards: whatever reinforces what was missing
 * when they talked. They are all today's class, not a main thing and its
 * extras (Joaquin, 20/nov).
 *
 * The look is the one Joaquin pointed at in two assistants' apps: few words,
 * a title set large in a regular weight with a fine grey line under it,
 * white cards lifted by a soft shadow instead of drawn with a border, and
 * everything that appears coming into focus rather than sliding in. The
 * sizes are the middle of two earlier passes: one with 24px radii, a 56px
 * orb and pill buttons read as giant and soft, and one with 14px radii and
 * 13px text read as cramped and severe (both Joaquin, 20/nov). Here: 20px on
 * cards, 12px on controls, 14-17px text.
 *
 * Everything in it is placeholder.
 */

const EASE = "ease-[cubic-bezier(0.2,0.8,0,1)]";

type Partner = "talkeo" | "people";

const PARTNERS = {
  talkeo: { label: "Talkeo", line: "Con Talkeo, sobre tu semana en el trabajo" },
  people: { label: "Gente", line: "Con gente de tu nivel, en una sala de voz" },
} as const;

const CARDS = [
  {
    icon: PencilLineIcon,
    title: "Pasado simple",
    why: "Dijiste «I go yesterday» dos veces",
  },
  {
    icon: EarIcon,
    title: "Escuchar a velocidad real",
    why: "Pediste que te repitan tres preguntas",
  },
  {
    icon: BookIcon,
    title: "Palabras de trabajo",
    why: "Te faltaron 6 para contar tu proyecto",
  },
] as const;

/** This week: four days practised in a row, and today still open. */
const WEEK = [
  { day: "Lun", date: 16, state: "done" },
  { day: "Mar", date: 17, state: "done" },
  { day: "Mié", date: 18, state: "done" },
  { day: "Jue", date: 19, state: "done" },
  { day: "Vie", date: 20, state: "today" },
  { day: "Sáb", date: 21, state: "ahead" },
  { day: "Dom", date: 22, state: "ahead" },
] as const;

/** Every card's surface: the panel's own white, lifted by a soft shadow and
    the faintest edge. */
const SURFACE =
  "bg-background rounded-[20px] shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_1px_2px_rgb(0_0_0/0.04),0_10px_24px_-14px_rgb(0_0_0/0.14)] dark:bg-white/[0.04] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.08)]";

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
    <div className="mx-auto flex w-full max-w-[720px] flex-col px-6 pt-14 pb-28">
      <Arrive
        shown={shown}
        order={0}
        className="flex flex-wrap items-end justify-between gap-x-6 gap-y-5 px-1"
      >
        <div>
          <h1 className="text-foreground text-[30px] leading-9 font-normal tracking-[-0.025em]">
            Tu práctica de hoy
          </h1>
          <p className="text-text-secondary mt-1 text-[15px] leading-[22px]">
            4 actividades · racha de 4 días
          </p>
        </div>
        <Week />
      </Arrive>

      <ul className="mt-7 flex flex-col gap-2.5">
        <Arrive shown={shown} order={1} as="li">
          <section className={cn(SURFACE, "p-5")}>
            <h2 className="text-foreground text-[17px] leading-6 font-[500] tracking-[-0.01em]">
              Conversación
            </h2>
            {/* Both lines are mounted in one cell: changing partner brings
                one into focus as the other goes out of it. */}
            <p className="text-text-secondary mt-0.5 grid text-[14px] leading-5">
              {(Object.keys(PARTNERS) as Partner[]).map((key) => (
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

            <div className="mt-6 flex items-center justify-between gap-4">
              <PartnerSwitch partner={partner} onChange={setPartner} />
              <button
                type="button"
                onClick={partner === "talkeo" ? onTalk : undefined}
                className="group flex h-9 cursor-pointer items-center gap-1.5 rounded-[12px] bg-[#1a1a1a] pr-3 pl-3.5 text-[14px] font-[500] text-white transition-[background-color,scale] duration-200 hover:bg-black active:scale-[0.98] dark:bg-white dark:text-black dark:hover:bg-[#ededed]"
              >
                Comenzar
                <ArrowRightIcon className="size-4 transition-[translate] duration-200 group-hover:translate-x-0.5" />
              </button>
            </div>
          </section>
        </Arrive>

        {CARDS.map(({ icon: Icon, title, why }, index) => (
          <Arrive key={title} shown={shown} order={2 + index} as="li">
            <button
              type="button"
              className={cn(
                SURFACE,
                "group flex w-full cursor-pointer items-center gap-3.5 px-4 py-3.5 text-left transition-[box-shadow,scale] duration-200 hover:shadow-[0_0_0_1px_rgb(0_0_0/0.08),0_2px_4px_rgb(0_0_0/0.04),0_14px_28px_-14px_rgb(0_0_0/0.2)] active:scale-[0.995] dark:hover:bg-white/[0.06]",
              )}
            >
              <span className="text-foreground/75 flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-black/[0.045] dark:bg-white/[0.08]">
                <Icon />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-foreground text-[15px] leading-[22px] font-[500]">
                  {title}
                </span>
                <span className="text-text-secondary truncate text-[14px] leading-5">
                  {why}
                </span>
              </span>
              <ArrowRightIcon className="text-text-secondary/70 group-hover:text-foreground shrink-0 transition-[color,translate] duration-200 group-hover:translate-x-0.5" />
            </button>
          </Arrive>
        ))}
      </ul>
    </div>
  );
}

/**
 * The week, for the streak: a quiet strip beside the title. A day practised
 * carries a dot; today is the raised tile; what is ahead is fainter. It says
 * where the streak stands without a number shouting it.
 */
function Week() {
  return (
    <ol
      aria-label="Tu semana"
      className="flex rounded-[16px] bg-black/[0.04] p-1 dark:bg-white/[0.06]"
    >
      {WEEK.map(({ day, date, state }) => (
        <li
          key={date}
          aria-current={state === "today" ? "date" : undefined}
          className={cn(
            "flex h-[54px] w-10 flex-col items-center justify-center rounded-[12px]",
            state === "today" &&
              "bg-background shadow-[0_1px_3px_rgb(0_0_0/0.1),0_0_0_0.5px_rgb(0_0_0/0.05)] dark:bg-white/15",
          )}
        >
          <span
            className={cn(
              "text-[11px] leading-[14px]",
              state === "ahead"
                ? "text-text-secondary/55"
                : "text-text-secondary",
            )}
          >
            {day}
          </span>
          <span
            className={cn(
              "text-[14px] leading-5 tabular-nums",
              state === "ahead" ? "text-text-secondary/55" : "text-foreground",
            )}
          >
            {date}
          </span>
          <span
            aria-hidden
            className={cn(
              "mt-0.5 size-1 rounded-full",
              state === "done"
                ? "bg-[#22a6d6]"
                : state === "today"
                  ? "bg-black/15 dark:bg-white/25"
                  : "bg-transparent",
            )}
          />
        </li>
      ))}
    </ol>
  );
}

/** With Talkeo or with people: a segmented control with the week strip's
    own shape, a tile that slides inside a soft tray. */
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
      className="relative grid shrink-0 grid-cols-2 rounded-[12px] bg-black/[0.045] p-[3px] dark:bg-white/[0.08]"
    >
      <span
        aria-hidden
        className={cn(
          "bg-background absolute top-[3px] bottom-[3px] left-[3px] w-[calc(50%-3px)] rounded-[9px] shadow-[0_1px_3px_rgb(0_0_0/0.1),0_0_0_0.5px_rgb(0_0_0/0.05)] transition-[translate] duration-300 dark:bg-white/15",
          EASE,
          partner === "people" && "translate-x-full",
        )}
      />
      {(Object.keys(PARTNERS) as Partner[]).map((key) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={partner === key}
          onClick={() => onChange(key)}
          className={cn(
            "relative flex h-[30px] cursor-pointer items-center justify-center rounded-[9px] px-4 text-[14px] transition-colors duration-200",
            partner === key
              ? "text-foreground font-[500]"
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
