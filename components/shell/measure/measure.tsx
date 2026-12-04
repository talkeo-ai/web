"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { hush, sayMeasure } from "@/lib/audio/say";
import {
  DECK_SIZE,
  level,
  nextWord,
  type Answer,
  type Level,
  type Word,
} from "@/lib/measure/deck";
import type { Side } from "@/lib/measure/use-card-drag";
import { CARD_OUT_MS } from "@/lib/onboarding/motion";
import { playSound, preloadSounds } from "@/lib/sound";
import { cn } from "@/lib/utils";

import { CardDeck, type DeckCard } from "./card-deck";
import { SwipeCard, type CardControls, type CardExit } from "./swipe-card";

/** How long the last line is left to be heard before the screen moves on. */
const AFTER_LAST_MS = 2600;

type Shown = { word: Word; exit?: CardExit };

/**
 * The word cards that follow the questions: a word, and whether it is known.
 *
 * A card is answered by dragging it away (right for yes, left for no), by the
 * two buttons under the deck, or by the arrow keys. All three are the same
 * answer: a deck that can only be dragged cannot be answered from a keyboard.
 *
 * Nothing is graded on screen and nothing is confirmed back. What is kept is
 * the answer and how long it took, timed from the card's first paint.
 */
export function Measure({
  active,
  onProgress,
  onDone,
}: {
  /** Whether this is the screen being used: keys and voice follow it. */
  active: boolean;
  onProgress: (answered: number, of: number) => void;
  onDone: (level: Level, answers: Answer[]) => void;
}) {
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [shown, setShown] = useState<Shown[]>(() => {
    const first = nextWord([]);
    return first ? [{ word: first }] : [];
  });
  const live = shown.find((card) => !card.exit);
  const finished = answers.length > 0 && !live;

  useEffect(() => {
    if (active) preloadSounds("card.yes", "card.no", "measure.done");
  }, [active]);
  useEffect(() => onProgress(answers.length, DECK_SIZE), [onProgress, answers.length]);

  // Timed from the paint of the card being answered, not from the answer to
  // the one before: what is timed is the person, not the exit animation.
  const since = useRef(0);
  const onScreen = live?.word.word;
  useEffect(() => {
    if (active && onScreen) since.current = performance.now();
  }, [active, onScreen]);

  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending) clearTimeout(timer);
      hush();
    };
  }, []);
  const later = (run: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      run();
    }, ms);
    timers.current.add(timer);
  };

  const swipe = useCallback(
    (exit: CardExit) => {
      if (!live) return;
      const known = exit.side === "right";
      const answer: Answer = {
        word: live.word,
        known,
        latencyMs: Math.max(0, Math.round(performance.now() - since.current)),
      };
      const all = [...answers, answer];
      const next = nextWord(all);

      playSound(known ? "card.yes" : "card.no");
      setAnswers(all);
      setShown((cards) => [
        ...cards.map((card) => (card.word === live.word ? { ...card, exit } : card)),
        ...(next ? [{ word: next }] : []),
      ]);
      later(
        () => setShown((cards) => cards.filter((card) => card.word !== live.word)),
        CARD_OUT_MS,
      );

      if (next && all.length === Math.floor(DECK_SIZE / 2)) void sayMeasure("half");
      if (!next) {
        later(() => {
          playSound("measure.done");
          void sayMeasure("done");
        }, CARD_OUT_MS);
        later(() => onDone(level(all), all), CARD_OUT_MS + AFTER_LAST_MS);
      }
    },
    [answers, live, onDone],
  );

  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "ArrowRight") swipe({ side: "right", fromX: 0 });
      else if (event.key === "ArrowLeft") swipe({ side: "left", fromX: 0 });
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, swipe]);

  const cards: DeckCard[] = shown.map(({ word, exit }) => ({
    id: word.word,
    exit,
    card: (
      <SwipeCard onSwipe={swipe}>{(controls) => <WordFace word={word} {...controls} />}</SwipeCard>
    ),
  }));

  return (
    <div className="flex w-full flex-1 flex-col items-center px-6">
      <div className="flex w-full max-w-[400px] flex-col items-center">
        <h1
          className={cn(
            "font-heading text-foreground mt-6 text-center text-[22px] leading-7 font-semibold tracking-[-0.01em] transition-[opacity,scale] duration-300 ease-[cubic-bezier(0.2,0.8,0,1)]",
            finished && "scale-[0.98] opacity-0",
          )}
        >
          ¿Conocés esta palabra?
        </h1>
        <div className="mt-7 w-full">
          <CardDeck cards={cards} more={answers.length < DECK_SIZE - 1} />
        </div>
      </div>

      <div
        inert={finished}
        className={cn(
          "mt-auto flex w-full max-w-[400px] items-center gap-2 pt-6 pb-6 transition-[opacity,scale] duration-300 ease-[cubic-bezier(0.2,0.8,0,1)]",
          finished && "scale-[0.98] opacity-0",
        )}
      >
        <AnswerButton side="left" onAnswer={swipe}>
          No la sé
        </AnswerButton>
        <AnswerButton side="right" onAnswer={swipe}>
          La sé
        </AnswerButton>
      </div>
    </div>
  );
}

/**
 * The card's face: the word, large and alone, and in the top corners what
 * letting go would say, brightening as the drag gets closer to saying it. A
 * label that is always lit is instructions; one that answers the hand reads
 * as the card responding.
 */
function WordFace({ word, side, commitment }: { word: Word } & CardControls) {
  return (
    <div className="relative flex h-64 flex-col items-center justify-center p-6">
      <div className="pointer-events-none absolute inset-x-5 top-5 flex justify-between">
        <Hint lit={side === "left" ? commitment : 0}>No la sé</Hint>
        <Hint lit={side === "right" ? commitment : 0} yes>
          La sé
        </Hint>
      </div>
      {/* Wrapping is allowed rather than shrunk to fit: a long word over two
          lines is still the same card, and one scaled down is a different one. */}
      <p
        lang="en"
        className="font-heading text-foreground text-center text-[40px] leading-[1.1] font-semibold tracking-[-0.02em] wrap-anywhere"
      >
        {word.word}
      </p>
    </div>
  );
}

function Hint({
  lit,
  yes = false,
  children,
}: {
  lit: number;
  yes?: boolean;
  children: string;
}) {
  return (
    <span
      className={cn(
        "rounded-full border px-3 py-1 text-[11px] font-semibold tracking-wide uppercase",
        yes
          ? "border-[#22a6d6]/40 bg-[#22a6d6]/10 text-[#0f8fc4]"
          : "border-border bg-surface-secondary text-text-secondary",
      )}
      style={{ opacity: 0.18 + lit * 0.82 }}
    >
      {children}
    </span>
  );
}

function AnswerButton({
  side,
  onAnswer,
  children,
}: {
  side: Side;
  onAnswer: (exit: CardExit) => void;
  children: string;
}) {
  const answer = () => onAnswer({ side, fromX: 0 });

  // Yes is the screen's one primary control, the same as the way on in the
  // questions; no is the grey of the other secondary controls. Both are
  // backed by the page, so the voice's glow never shows through them.
  if (side === "right") {
    return (
      <div className="bg-background flex flex-1 rounded-2xl">
        <Button type="button" onClick={answer} className="flex-1">
          {children}
        </Button>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={answer}
      className="bg-background text-foreground flex h-11 flex-1 cursor-pointer rounded-2xl text-[15px] font-semibold outline-none transition-[scale] duration-200 focus-visible:shadow-[0_0_0_3px_rgb(34_166_214/0.22)] active:scale-[0.985]"
    >
      <span className="flex size-full items-center justify-center rounded-2xl bg-black/[0.05] transition-colors duration-200 hover:bg-black/[0.08] dark:bg-white/[0.08] dark:hover:bg-white/[0.12]">
        {children}
      </span>
    </button>
  );
}
