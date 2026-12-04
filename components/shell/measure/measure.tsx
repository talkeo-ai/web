"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { hush, sayMeasure } from "@/lib/audio/say";
import {
  DECK_SIZE,
  bandShown,
  level,
  nextWord,
  type Answer,
  type Level,
} from "@/lib/measure/deck";
import type { Side } from "@/lib/measure/use-card-drag";
import { playSound, preloadSounds } from "@/lib/sound";
import { cn } from "@/lib/utils";

import { DECK_OUT_MS, Deck, type DeckCard, type DeckHandle } from "./deck";

/** How long the last line is left to be heard before the screen moves on. */
const AFTER_LAST_MS = 2600;

/**
 * The word cards that follow the questions: a word, and whether it is known.
 *
 * A card is answered by swiping it away (right for yes, left for no), by the
 * two round buttons under the deck, or by the arrow keys. All three are the
 * same answer: a deck that can only be dragged cannot be answered from a
 * keyboard.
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
  const card = useMemo<DeckCard | null>(() => {
    const word = nextWord(answers);
    return word ? { word, shown: bandShown(word, answers) } : null;
  }, [answers]);

  useEffect(() => {
    if (active) preloadSounds("card.swipe");
  }, [active]);
  useEffect(() => onProgress(answers.length, DECK_SIZE), [onProgress, answers.length]);

  // Timed from the paint of the card being answered, not from the answer to
  // the one before: what is timed is the person, not the exit animation.
  const since = useRef(0);
  const onScreen = card?.word.word;
  useEffect(() => {
    if (active && onScreen) since.current = performance.now();
  }, [active, onScreen]);

  // Only a line this screen started is this screen's to cut. The line that
  // announces the cards is the questions' last one and is still being said
  // when this mounts: cutting it here left the cards arriving in silence.
  const spoke = useRef(false);
  const say = (line: Parameters<typeof sayMeasure>[0]) => {
    spoke.current = true;
    void sayMeasure(line);
  };
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending) clearTimeout(timer);
      pending.clear();
      if (spoke.current) hush();
    };
  }, []);
  const later = (run: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      run();
    }, ms);
    timers.current.add(timer);
  };

  const answer = useCallback(
    (side: Side) => {
      if (!card) return;
      const all = [
        ...answers,
        {
          word: card.word,
          known: side === "right",
          latencyMs: Math.max(0, Math.round(performance.now() - since.current)),
        },
      ];
      setAnswers(all);
      // One sound for both sides: a yes that sounded better than a no would
      // be the screen grading the answer.
      playSound("card.swipe");

      if (all.length === Math.floor(DECK_SIZE / 2)) say("half");
      if (all.length === DECK_SIZE) {
        later(() => say("done"), DECK_OUT_MS / 2);
        later(() => onDone(level(all), all), DECK_OUT_MS / 2 + AFTER_LAST_MS);
      }
    },
    [answers, card, onDone],
  );

  const deck = useRef<DeckHandle>(null);
  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      event.preventDefault();
      deck.current?.answer(event.key === "ArrowRight" ? "right" : "left");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);

  const finished = card === null;

  return (
    <div className="flex w-full flex-1 flex-col items-center px-6">
      <h1
        className={cn(
          "font-heading text-foreground mt-6 text-center text-[22px] leading-7 font-semibold tracking-[-0.01em] transition-[opacity,scale] duration-300 ease-[cubic-bezier(0.2,0.8,0,1)]",
          finished && "scale-[0.98] opacity-0",
        )}
      >
        Midiendo tu nivel
      </h1>
      <div className="mt-8">
        <Deck ref={deck} card={card} index={answers.length} total={DECK_SIZE} onAnswer={answer} />
      </div>
    </div>
  );
}
