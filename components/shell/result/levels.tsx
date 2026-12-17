"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

import { sendLevelTaps } from "@/app/[locale]/(app)/onboarding/result-actions";
import type { LevelCardsResult } from "@/core/contracts";
import { LEVEL_NAME, percentOf, type Level } from "@/lib/measure/result";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils";

import { reducedMotion } from "../measure/look";

type LevelCard = LevelCardsResult["cards"][number];
type Word = LevelCard["words"][number];

/**
 * Words a card shows at a time. "Ver más" brings the next twelve in their
 * place, twice at most, and then goes back to the first: the card keeps its
 * size and the page never grows under it.
 */
const PAGE = 12;
const PAGES = 3;
/** How long the climb rests on a level before going up to the next. */
const FIRST_STEP_MS = 900;
const STEP_MS = 1150;
const COUNT_MS = 900;

/** One colour per level, mixed into the card's own surface so both themes hold it. */
const TONE: Record<string, string> = {
  A1: "#4fae3a",
  A2: "#2b9bd8",
  B1: "#ee8434",
  B2: "#8566e6",
  C1: "#de4f8a",
  C2: "#cf9f12",
};

const TINT = "bg-[color-mix(in_oklab,var(--tone)_13%,var(--card))]";
const TINT_EDGE = "border-[color-mix(in_oklab,var(--tone)_30%,var(--card))]";
const TONE_TEXT = "text-[color-mix(in_oklab,var(--tone)_68%,var(--foreground))]";
const MOVE = "cubic-bezier(0.16, 1, 0.3, 1)";

/**
 * Where the vocabulary stands, level by level: a card for each one, with how
 * much of it they know and words of it. It opens on A1 and climbs to their
 * level by itself, so the level is something they arrive at; after that the
 * cards are theirs to go through, the ones above their level too.
 *
 * The words the measurement asked show what came of them and do not change.
 * The others are the level's most familiar ones, unmarked: tapping one says
 * whether they know it, and that is kept as said.
 */
export function Levels({ data }: { data: LevelCardsResult }) {
  const cards = data.cards;
  const last = cards.length - 1;
  const level = (data.estimate ?? "A0") as Level;
  // Where the climb ends. Below A1 it is the A1 card, and nothing is called theirs.
  const top = Math.max(0, cards.findIndex((card) => card.band === data.estimate));
  const own = cards[top]!;

  const [index, setIndex] = useState(0);
  const [climbing, setClimbing] = useState(top > 0);
  const [arrived, setArrived] = useState(top === 0);
  const [seen, setSeen] = useState<ReadonlySet<number>>(new Set([0]));
  const [pages, setPages] = useState<Record<string, number>>({});
  const [marks, setMarks] = useState<Record<string, boolean>>({});

  const show = useCallback(
    (to: number) => {
      const next = Math.min(Math.max(to, 0), last);
      setIndex(next);
      setSeen((all) => (all.has(next) ? all : new Set(all).add(next)));
      if (next === top) setArrived(true);
    },
    [last, top],
  );

  // The climb: one level at a time, resting on each long enough to read it.
  useEffect(() => {
    if (!climbing) return;
    if (index >= top) {
      const done = setTimeout(() => setClimbing(false), 0);
      return () => clearTimeout(done);
    }
    const timer = setTimeout(
      () => {
        playSound(index + 1 === top ? "option.check" : "option.deselect");
        show(index + 1);
      },
      reducedMotion() ? 0 : index === 0 ? FIRST_STEP_MS : STEP_MS,
    );
    return () => clearTimeout(timer);
  }, [climbing, index, top, show]);

  /** Their own move: the climb stops where it is and the level is said at once. */
  const go = useCallback(
    (to: number) => {
      setClimbing(false);
      setArrived(true);
      if (to !== index && to >= 0 && to <= last) playSound("option.deselect");
      show(to);
    },
    [index, last, show],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const at = event.target as HTMLElement | null;
      if (at && /^(INPUT|TEXTAREA)$/.test(at.tagName)) return;
      if (event.key === "ArrowLeft") go(index - 1);
      if (event.key === "ArrowRight") go(index + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index]);

  // A pull sideways turns the card; a tap on a word is still a tap.
  const pull = useRef<{ x: number; y: number } | null>(null);
  const pulled = useRef(false);
  const onDown = (event: React.PointerEvent) => {
    pull.current = { x: event.clientX, y: event.clientY };
    pulled.current = false;
  };
  const onUp = (event: React.PointerEvent) => {
    const from = pull.current;
    pull.current = null;
    if (!from) return;
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    pulled.current = true;
    go(index + (dx < 0 ? 1 : -1));
  };

  const mark = (word: Word) => {
    if (word.measured || pulled.current) return;
    const now = marks[word.item_id] ?? word.known ?? null;
    const known = now !== true;
    playSound(known ? "option.select" : "option.deselect");
    setMarks((all) => ({ ...all, [word.item_id]: known }));
    void sendLevelTaps([{ id: word.item_id, known }]);
  };

  const heading = arrived ? level : ((cards[index]?.band ?? level) as Level);
  const ownPercent = percentOf(own.share);
  const counted = useCount(ownPercent, arrived);

  return (
    <div className="flex w-full flex-col items-center gap-5">
      <div className="flex flex-col items-center gap-1.5 px-6 text-center">
        <p className="text-text-secondary text-[13px] leading-4 font-medium">Tu vocabulario</p>
        <h1
          key={heading}
          className="font-heading text-foreground animate-[result-in_360ms_var(--ease-entrance)_backwards] text-[30px] leading-9 font-semibold tracking-[-0.02em]"
        >
          {level === "A0" && arrived ? "Recién estás empezando" : LEVEL_NAME[heading]}
        </h1>
        <p
          aria-hidden={!arrived}
          className={cn(
            "text-text-secondary text-[15px] leading-[1.4] transition-[opacity,scale] duration-500",
            !arrived && "scale-[0.98] opacity-0",
          )}
          style={{ transitionTimingFunction: MOVE }}
        >
          Conocés cerca del{" "}
          <span className="text-foreground font-semibold tabular-nums">{counted}%</span>{" "}
          {level === "A0" ? "de las palabras más básicas." : "de las palabras de este nivel."}
        </p>
      </div>

      <div
        role="group"
        aria-roledescription="carrusel"
        aria-label="Tu vocabulario, nivel por nivel"
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={() => (pull.current = null)}
        className="grid w-full touch-pan-y justify-items-center overflow-x-clip px-6 py-2 [grid-template-areas:'stack']"
      >
        {cards.map((card, at) => (
          <Card
            key={card.band}
            card={card}
            offset={at - index}
            own={at === top && data.estimate !== null}
            arrived={arrived}
            seen={seen.has(at)}
            page={pages[card.band] ?? 0}
            marks={marks}
            onMark={mark}
            onMore={(to) => setPages((all) => ({ ...all, [card.band]: to }))}
            onPick={() => go(at)}
          />
        ))}
      </div>

      {last > 0 ? (
        <div className="flex items-center gap-4">
          <Arrow to="back" disabled={index === 0} onClick={() => go(index - 1)} />
          <div className="flex items-center gap-1.5">
            {cards.map((card, at) => (
              <button
                key={card.band}
                type="button"
                aria-label={`Nivel ${card.band}`}
                aria-current={at === index}
                onClick={() => go(at)}
                style={{ "--tone": TONE[card.band] } as CSSProperties}
                className={cn(
                  "h-1.5 cursor-pointer rounded-full outline-none transition-[width,background-color] duration-300",
                  "focus-visible:shadow-[0_0_0_3px_rgb(34_166_214/0.22)]",
                  at === index
                    ? "w-5 bg-[var(--tone)]"
                    : "w-1.5 bg-black/15 hover:bg-black/30 dark:bg-white/20 dark:hover:bg-white/40",
                )}
              />
            ))}
          </div>
          <Arrow to="next" disabled={index === last} onClick={() => go(index + 1)} />
        </div>
      ) : null}
    </div>
  );
}

function Card({
  card,
  offset,
  own,
  arrived,
  seen,
  page,
  marks,
  onMark,
  onMore,
  onPick,
}: {
  card: LevelCard;
  offset: number;
  own: boolean;
  arrived: boolean;
  seen: boolean;
  page: number;
  marks: Record<string, boolean>;
  onMark: (word: Word) => void;
  onMore: (to: number) => void;
  onPick: () => void;
}) {
  const front = offset === 0;
  const near = Math.abs(offset) === 1;
  const percent = percentOf(card.share);
  const counted = useCount(percent, seen);
  const pages = Math.min(PAGES, Math.ceil(card.words.length / PAGE));
  const words = card.words.slice(page * PAGE, (page + 1) * PAGE);
  const next = (page + 1) % Math.max(pages, 1);

  return (
    <div
      aria-hidden={!front}
      style={
        {
          "--tone": TONE[card.band] ?? TONE.A1,
          gridArea: "stack",
          translate: `calc(${offset} * (100% + 10px))`,
          rotate: `${Math.max(-1, Math.min(1, offset)) * 3}deg`,
          scale: front ? 1 : 0.92,
          opacity: front ? 1 : near ? 0.7 : 0,
          zIndex: front ? 2 : 1,
          transition: `translate 560ms ${MOVE}, rotate 560ms ${MOVE}, scale 560ms ${MOVE}, opacity 320ms ease`,
        } as CSSProperties
      }
      className={cn(
        "relative flex w-[min(340px,calc(100vw-88px))] flex-col gap-4 self-start rounded-[24px] border p-5",
        TINT,
        TINT_EDGE,
        "shadow-[0_1px_2px_rgb(0_0_0/0.04),0_14px_30px_-16px_rgb(0_0_0/0.2)]",
        "dark:shadow-[0_1px_3px_rgb(0_0_0/0.35),0_14px_30px_-14px_rgb(0_0_0/0.6)]",
        !front && !near && "pointer-events-none",
      )}
    >
      {!front ? (
        <button
          type="button"
          tabIndex={near ? 0 : -1}
          aria-label={`Ver el nivel ${card.band}`}
          onClick={onPick}
          className="absolute inset-0 z-10 cursor-pointer rounded-[24px] outline-none"
        />
      ) : null}

      <div inert={!front} className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <p className={cn(TONE_TEXT, "text-[13px] leading-4 font-semibold")}>
            <span className="tabular-nums">{card.band}</span>
            <span className="opacity-50"> · </span>
            {LEVEL_NAME[card.band as Level]}
          </p>
          {own && arrived ? (
            <span className="animate-[level-pop_520ms_var(--ease-entrance)_backwards] rounded-full bg-[var(--tone)] px-2.5 py-1 text-[11px] leading-3 font-semibold text-white">
              Tu nivel
            </span>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-baseline gap-2">
            <p className="font-heading text-foreground text-[44px] leading-[44px] font-semibold tracking-[-0.03em] tabular-nums">
              {counted}
              <span className="text-[26px] tracking-normal">%</span>
            </p>
            <p className="text-text-secondary text-[13px] leading-4">de este nivel</p>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--tone)_18%,transparent)]">
            <div
              className="h-full rounded-full bg-[var(--tone)]"
              style={{
                width: `${seen ? percent : 0}%`,
                transition: `width ${COUNT_MS}ms ${MOVE}`,
              }}
            />
          </div>
        </div>

        {/* Six rows whatever the page holds, so a short last page does not move the card. */}
        <ul className="grid min-h-[212px] grid-cols-2 content-start gap-x-2 gap-y-1">
          {words.map((word, at) => (
            <li
              key={word.item_id}
              style={
                page > 0 || at >= PAGE
                  ? { animation: `result-in 320ms ${MOVE} ${(at * 22).toFixed(0)}ms backwards` }
                  : undefined
              }
            >
              <WordRow word={word} mark={marks[word.item_id]} onMark={onMark} />
            </li>
          ))}
        </ul>

        {pages > 1 ? (
          <button
            type="button"
            onClick={() => onMore(next)}
            className={cn(
              TONE_TEXT,
              "cursor-pointer self-center rounded-full px-4 py-2 text-[13px] leading-4 font-semibold outline-none",
              "bg-[color-mix(in_oklab,var(--tone)_12%,transparent)] hover:bg-[color-mix(in_oklab,var(--tone)_20%,transparent)]",
              "transition-[background-color,scale] duration-200 active:scale-[0.97]",
              "focus-visible:shadow-[0_0_0_3px_color-mix(in_oklab,var(--tone)_30%,transparent)]",
            )}
          >
            {next === 0 ? "Volver a las primeras" : "Ver más palabras"}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/**
 * A word and what is known of it. One the cards asked is fixed; any other is
 * a button that says "la sé" on the first tap and "no la sé" on the next.
 */
function WordRow({
  word,
  mark,
  onMark,
}: {
  word: Word;
  mark: boolean | undefined;
  onMark: (word: Word) => void;
}) {
  const known = word.measured ? (word.known ?? null) : (mark ?? word.known ?? null);
  const label =
    known === true ? "la conocés" : known === false ? "no la conocés" : "tocá si la conocés";

  const inner = (
    <>
      <Dot known={known} fixed={word.measured} />
      <span
        lang="en"
        className={cn(
          "min-w-0 truncate text-[15px] leading-5",
          known === false ? "text-text-secondary" : "text-foreground",
          word.measured && known === true && "font-medium",
        )}
      >
        {word.word}
      </span>
    </>
  );

  if (word.measured) {
    return (
      <div
        title={known ? "La conocías cuando te la preguntamos" : "No la conocías cuando te la preguntamos"}
        aria-label={`${word.word}: ${label}`}
        className="flex items-center gap-2 rounded-[10px] px-2 py-1.5"
      >
        {inner}
      </div>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={known === true}
      aria-label={`${word.word}: ${label}`}
      onClick={() => onMark(word)}
      className={cn(
        "group flex w-full cursor-pointer items-center gap-2 rounded-[10px] px-2 py-1.5 text-left outline-none",
        "transition-[background-color,scale] duration-150 active:scale-[0.97]",
        "hover:bg-[color-mix(in_oklab,var(--tone)_14%,transparent)]",
        "focus-visible:shadow-[0_0_0_3px_color-mix(in_oklab,var(--tone)_30%,transparent)]",
      )}
    >
      {inner}
    </button>
  );
}

/** The mark beside a word: a check, a cross, or an empty ring waiting for a tap. */
function Dot({ known, fixed }: { known: boolean | null; fixed: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-[18px] shrink-0 items-center justify-center rounded-full transition-[background-color,border-color,scale] duration-200",
        known === true &&
          (fixed
            ? "bg-[var(--tone)] text-white"
            : "bg-[color-mix(in_oklab,var(--tone)_26%,transparent)] text-[color-mix(in_oklab,var(--tone)_78%,var(--foreground))]"),
        known === false && "bg-black/[0.07] text-black/45 dark:bg-white/[0.1] dark:text-white/50",
        known === null &&
          "border-[1.5px] border-[color-mix(in_oklab,var(--tone)_42%,transparent)] text-transparent group-hover:scale-110 group-hover:text-[color-mix(in_oklab,var(--tone)_60%,transparent)]",
      )}
    >
      <svg viewBox="0 0 12 12" className="size-[10px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        {known === false ? <path d="M3.2 3.2l5.6 5.6M8.8 3.2L3.2 8.8" /> : <path d="M2.6 6.3l2.3 2.3 4.5-4.9" />}
      </svg>
    </span>
  );
}

function Arrow({
  to,
  disabled,
  onClick,
}: {
  to: "back" | "next";
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={to === "back" ? "Nivel anterior" : "Nivel siguiente"}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "text-foreground flex size-9 cursor-pointer items-center justify-center rounded-full outline-none",
        "bg-black/[0.05] hover:bg-black/[0.1] dark:bg-white/[0.08] dark:hover:bg-white/[0.16]",
        "transition-[background-color,scale,opacity] duration-200 active:scale-[0.94] disabled:cursor-default disabled:opacity-30",
        "focus-visible:shadow-[0_0_0_3px_rgb(34_166_214/0.22)]",
      )}
    >
      <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d={to === "back" ? "M10 3.5L5.5 8l4.5 4.5" : "M6 3.5L10.5 8 6 12.5"} />
      </svg>
    </button>
  );
}

/** A number rising to where it stands, once it is told to run. Arrives at once under reduced motion. */
function useCount(target: number, run: boolean): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!run) return;
    const still = reducedMotion();
    const from = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const along = still ? 1 : Math.min(1, (now - from) / COUNT_MS);
      setValue(Math.round(target * (1 - (1 - along) ** 3)));
      if (along < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, run]);
  return value;
}
