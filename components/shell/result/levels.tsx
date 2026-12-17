"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { sendLevelTaps } from "@/app/[locale]/(app)/onboarding/result-actions";
import type { LevelCardsResult } from "@/core/contracts";
import { LEVEL_NAME, levelSentence, ownCard, percentOf, type Level } from "@/lib/measure/result";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils";

import { reducedMotion } from "../measure/look";
import { Bar } from "../measure/shimmer";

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

const MOVE = "cubic-bezier(0.16, 1, 0.3, 1)";
const SHORT = "[@media(max-height:760px)]";

/**
 * The screen's own shape, shared with what stands in for it while it loads so
 * nothing moves when it arrives. It takes the height it is given: the card
 * fills what is left between the two lines above and the levels below, up to
 * a size, and everything in it is sized off that. Under the least it needs,
 * the screen scrolls.
 */
const FRAME = cn(
  "mx-auto flex h-full max-h-[640px] min-h-[400px] w-full flex-col items-center gap-4",
  `${SHORT}:gap-2.5`,
);
const STAGE =
  "grid min-h-0 w-full flex-1 grid-rows-[minmax(0,1fr)] items-center justify-items-center py-2 [container-type:size] [grid-template-areas:'stack']";
const CARD = "h-full max-h-[472px] w-[min(372px,calc(100vw-56px))]";
/**
 * One material for the whole screen: the card's surface, a hairline and the
 * type's own black. No colour per level; what stands out is the number.
 */
const CARD_SURFACE = cn(
  "bg-card border-border overflow-hidden rounded-[24px] border",
  "shadow-[0_1px_2px_rgb(0_0_0/0.04),0_10px_24px_-14px_rgb(0_0_0/0.16)]",
  "dark:shadow-[0_1px_3px_rgb(0_0_0/0.35),0_12px_28px_-12px_rgb(0_0_0/0.6)]",
);

/**
 * Where the vocabulary stands, level by level: a card for each one, with how
 * much of it they know and words of it. It opens on the first and climbs to
 * their level by itself, so the level is something they arrive at; after that
 * the cards are theirs to go through, the ones above their level too.
 *
 * One card is read at a time. The two beside it only show an edge from behind
 * it, enough to say there is a level each way.
 *
 * The words the measurement asked show what came of them and do not change.
 * The others are unmarked: tapping one says whether they know it, and that is
 * kept as said.
 */
export function Levels({ data }: { data: LevelCardsResult }) {
  const cards = data.cards;
  const last = cards.length - 1;
  const level = (data.estimate ?? "A0") as Level;
  // Where the climb ends. Below A1 it is the first card, and nothing is called theirs.
  const top = Math.max(0, cards.indexOf(ownCard(cards, data.estimate)!));
  const ownShare = cards[top]!.share;
  const named = data.estimate != null;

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

  // The line the voice says, once the climb is there; on the way, the level it is passing.
  const title = arrived
    ? levelSentence(data.estimate).replace(/\.$/, "")
    : LEVEL_NAME[(cards[index]?.band ?? level) as Level];
  const counted = useCount(percentOf(ownShare), arrived);

  return (
    <div className={FRAME}>
      <div className="flex shrink-0 flex-col items-center gap-1 px-6 text-center">
        <h1
          key={title}
          className={cn(
            "font-heading text-foreground animate-[result-in_360ms_var(--ease-entrance)_backwards] text-[30px] leading-9 font-semibold tracking-[-0.02em]",
            `${SHORT}:text-[25px] ${SHORT}:leading-8`,
          )}
        >
          {title}
        </h1>
        <p
          aria-hidden={!arrived}
          className={cn(
            "text-text-secondary text-[15px] leading-[1.4] transition-[opacity,scale] duration-500",
            `${SHORT}:text-[14px]`,
            !arrived && "scale-[0.98] opacity-0",
          )}
          style={{ transitionTimingFunction: MOVE }}
        >
          Conocés cerca del{" "}
          <span className="text-foreground font-semibold tabular-nums">{counted}%</span>{" "}
          {named ? "de las palabras de este nivel." : "de las palabras más básicas."}
        </p>
      </div>

      <div
        role="group"
        aria-roledescription="carrusel"
        aria-label="Tu vocabulario, nivel por nivel"
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={() => (pull.current = null)}
        className={cn(STAGE, "relative touch-pan-y")}
      >
        {/* Beside the cards, past the edge of the ones behind. A narrow screen has no room for them: there it is a pull, or the levels below. */}
        <Arrow to="back" disabled={index === 0} onClick={() => go(index - 1)} className="right-[calc(50%+286px)]" />
        <Arrow to="next" disabled={index === last} onClick={() => go(index + 1)} className="left-[calc(50%+286px)]" />
        {cards.map((card, at) => (
          <Card
            key={card.band}
            card={card}
            offset={at - index}
            own={named && at === top}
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

      <div className="flex shrink-0 items-center gap-2">
        <div className="flex items-center gap-0.5 rounded-full bg-black/[0.045] p-1 dark:bg-white/[0.07]">
          {cards.map((card, at) => (
            <button
              key={card.band}
              type="button"
              aria-label={`Nivel ${card.band}`}
              aria-current={at === index}
              onClick={() => go(at)}
              className={cn(
                "relative h-7 min-w-9 cursor-pointer rounded-full px-2 text-[12px] leading-4 font-semibold tabular-nums outline-none",
                "transition-[background-color,color,scale] duration-300 active:scale-[0.94]",
                "focus-visible:shadow-[0_0_0_3px_rgb(34_166_214/0.22)]",
                at === index
                  ? "bg-foreground text-background"
                  : "text-text-secondary hover:text-foreground",
              )}
            >
              {card.band}
              {/* Which of them is theirs, while they are looking at another. */}
              <span
                aria-hidden
                className={cn(
                  "absolute inset-x-0 bottom-[3px] mx-auto bg-foreground size-[3px] rounded-full transition-opacity duration-300",
                  named && at === top && at !== index && arrived ? "opacity-100" : "opacity-0",
                )}
              />
            </button>
          ))}
        </div>
      </div>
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
  const side = Math.sign(offset);
  const percent = percentOf(card.share);
  const counted = useCount(percent, seen);
  const pages = Math.min(PAGES, Math.ceil(card.words.length / PAGE));
  const words = card.words.slice(page * PAGE, (page + 1) * PAGE);
  const next = (page + 1) % Math.max(pages, 1);
  const open = words.some((word) => !word.measured);

  return (
    <div
      aria-hidden={!front}
      style={{
        gridArea: "stack",
        // Beside the one in front, a card stands behind it and shows an edge.
        translate: front ? "0" : `${side * (near ? 27 : 38)}%`,
        rotate: `${side * (near ? 3.5 : 6)}deg`,
        scale: front ? 1 : near ? 0.9 : 0.82,
        zIndex: front ? 3 : near ? 2 : 1,
        transition: `translate 560ms ${MOVE}, rotate 560ms ${MOVE}, scale 560ms ${MOVE}, opacity 320ms ease`,
      }}
      className={cn(
        CARD,
        CARD_SURFACE,
        "relative flex flex-col",
        front ? "opacity-100" : near ? "opacity-60 hover:opacity-100" : "pointer-events-none opacity-0",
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

      <div
        className="border-border relative shrink-0 border-b px-5"
        style={{ paddingBlock: "clamp(12px, 4.2cqh, 20px)" }}
      >
        {/* All a card behind another says of itself: which level it is. */}
        <span
          aria-hidden
          className={cn(
            "text-text-secondary absolute top-4 font-mono text-[12px] leading-4 font-medium transition-opacity duration-300",
            side < 0 ? "left-4" : "right-4",
            near ? "opacity-100" : "opacity-0",
          )}
        >
          {card.band}
        </span>

        <div
          inert={!front}
          className={cn(
            "relative flex flex-col transition-opacity duration-300",
            !front && "opacity-0",
          )}
          style={{ gap: "clamp(6px, 2.4cqh, 12px)" }}
        >
          <div className="flex h-6 items-center justify-between gap-3">
            <p className="text-text-secondary text-[13px] leading-4">
              <span className="text-foreground font-mono text-[12px] font-medium">{card.band}</span>
              <span className="mx-1.5 opacity-50">·</span>
              {LEVEL_NAME[card.band as Level]}
            </p>
            {own && arrived ? (
              <span className="bg-foreground text-background animate-[level-pop_520ms_var(--ease-entrance)_backwards] rounded-full px-2.5 py-1 text-[11px] leading-3 font-medium">
                Tu nivel
              </span>
            ) : null}
          </div>

          <div className="flex items-baseline gap-2">
            <p
              className="font-heading text-foreground font-semibold tracking-[-0.03em] tabular-nums"
              style={{ fontSize: "clamp(32px, 10.5cqh, 46px)", lineHeight: 1 }}
            >
              {counted}
              <span className="text-text-secondary text-[0.5em] font-medium tracking-normal">%</span>
            </p>
            <p className="text-text-secondary text-[13px] leading-4">de este nivel</p>
          </div>

          <div className="h-[3px] w-full overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/[0.1]">
            {/* It fills as the number rises, the first card's too. */}
            <div className="bg-foreground h-full rounded-full" style={{ width: `${counted}%` }} />
          </div>
        </div>
      </div>

      <div
        inert={!front}
        className={cn(
          "flex min-h-0 flex-1 flex-col px-3 pt-2 pb-2.5 transition-opacity duration-300",
          !front && "opacity-0",
        )}
      >
        {/* Six rows whatever the page holds, so a short last page does not move the card. */}
        <ul className="grid min-h-0 flex-1 grid-cols-2 grid-rows-6 gap-x-1">
          {words.map((word, at) => (
            <li
              key={word.item_id}
              className="flex min-h-0 min-w-0 items-center"
              style={
                page > 0
                  ? { animation: `result-in 320ms ${MOVE} ${(at * 22).toFixed(0)}ms backwards` }
                  : undefined
              }
            >
              <WordRow word={word} mark={marks[word.item_id]} onMark={onMark} />
            </li>
          ))}
        </ul>

        <div className="flex h-8 shrink-0 items-center justify-between gap-2 pl-2">
          <p className="text-text-secondary min-w-0 truncate text-[12px] leading-4">
            {open ? "Tocá las que conocés" : "Las que ya te preguntamos"}
          </p>
          {pages > 1 ? (
            <button
              type="button"
              onClick={() => onMore(next)}
              className={cn(
                "flex shrink-0 cursor-pointer items-center gap-1 rounded-full py-1.5 pr-2 pl-3 text-[12px] leading-4 font-semibold outline-none",
                "text-foreground bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14]",
                "transition-[background-color,scale] duration-200 active:scale-[0.97]",
                "focus-visible:shadow-[0_0_0_3px_rgb(34_166_214/0.22)]",
              )}
            >
              {next === 0 ? "Ver las primeras" : "Ver más palabras"}
              <svg viewBox="0 0 16 16" aria-hidden className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d={next === 0 ? "M10 3.5L5.5 8l4.5 4.5" : "M6 3.5L10.5 8 6 12.5"} />
              </svg>
            </button>
          ) : null}
        </div>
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
  const row = "flex h-full max-h-9 w-full min-w-0 items-center gap-2 rounded-[10px] px-2";

  const inner = (
    <>
      <Dot known={known} fixed={word.measured} />
      <span
        lang="en"
        title={word.word}
        className={cn(
          "min-w-0 truncate leading-5",
          known === false ? "text-text-secondary" : "text-foreground",
          word.measured && known === true && "font-medium",
        )}
        style={{ fontSize: "clamp(13px, 3.7cqh, 15px)" }}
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
        className={row}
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
        row,
        "group cursor-pointer text-left outline-none",
        "transition-[background-color,scale] duration-150 active:scale-[0.97]",
        "hover:bg-black/[0.04] dark:hover:bg-white/[0.06]",
        "focus-visible:shadow-[0_0_0_3px_rgb(34_166_214/0.22)]",
      )}
    >
      {inner}
    </button>
  );
}

/**
 * The mark beside a word, small and in the type's own colour. A filled one is
 * an answer they gave in the measurement; an outlined one is a tap here, and
 * lands with a small pop; a faint ring waits for one.
 */
function Dot({ known, fixed }: { known: boolean | null; fixed: boolean }) {
  return (
    <span
      key={String(known)}
      aria-hidden
      className={cn(
        "flex size-4 shrink-0 items-center justify-center rounded-full transition-[background-color,border-color,color,scale] duration-200",
        !fixed && known !== null && "animate-[level-pop_360ms_var(--ease-entrance)]",
        known === true &&
          (fixed ? "bg-foreground text-background" : "border-foreground text-foreground border-[1.5px]"),
        known === false && "text-text-secondary/70",
        known === null &&
          "border-[1.5px] border-black/[0.14] text-transparent group-hover:border-black/40 dark:border-white/[0.2] dark:group-hover:border-white/50",
      )}
    >
      <svg viewBox="0 0 12 12" className="size-[9px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {known === false ? <path d="M3 3l6 6M9 3L3 9" /> : <path d="M2.6 6.3l2.3 2.3 4.5-4.9" />}
      </svg>
    </span>
  );
}

function Arrow({
  to,
  disabled,
  onClick,
  className,
}: {
  to: "back" | "next";
  disabled: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={to === "back" ? "Nivel anterior" : "Nivel siguiente"}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        className,
        "text-foreground absolute inset-y-0 z-[4] my-auto flex size-10 cursor-pointer items-center justify-center rounded-full outline-none max-[719px]:hidden",
        "bg-black/[0.045] hover:bg-black/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.14]",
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

/**
 * The same screen before it has anything to say: the two lines, the card and
 * the levels, each where it will be.
 */
export function LevelsWaiting() {
  return (
    <div aria-hidden className={FRAME}>
      <div className="flex shrink-0 flex-col items-center gap-2 px-6 pt-1">
        <Bar className={cn("h-7 w-[230px] rounded-[10px]", `${SHORT}:h-6`)} />
        <Bar className="h-4 w-[300px] max-w-full rounded-[6px]" />
      </div>
      <div className={STAGE}>
        <div className={cn(CARD, CARD_SURFACE, "flex flex-col [grid-area:stack]")}>
          <div
            className="border-border flex shrink-0 flex-col border-b px-5"
            style={{ paddingBlock: "clamp(12px, 4.2cqh, 20px)", gap: "clamp(6px, 2.4cqh, 12px)" }}
          >
            <Bar className="my-1 h-4 w-[120px] rounded-[6px]" />
            <Bar className="w-[96px] rounded-[10px] [height:clamp(32px,10.5cqh,46px)]" />
            <Bar className="h-[3px] w-full rounded-full" />
          </div>
          <div className="flex min-h-0 flex-1 flex-col px-3 pt-2 pb-2.5">
            <div className="grid min-h-0 flex-1 grid-cols-2 grid-rows-6 gap-x-1">
              {Array.from({ length: PAGE }, (_, at) => (
                <div key={at} className="flex min-h-0 items-center gap-2 px-2">
                  <Bar className="size-[18px] shrink-0 rounded-full" />
                  <Bar className={cn("h-3.5 rounded-[5px]", at % 3 === 0 ? "w-[52%]" : at % 3 === 1 ? "w-[68%]" : "w-[44%]")} />
                </div>
              ))}
            </div>
            <div className="h-8 shrink-0" />
          </div>
        </div>
      </div>
      <Bar className="h-9 w-[316px] max-w-[calc(100%-48px)] shrink-0 rounded-full" />
    </div>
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
