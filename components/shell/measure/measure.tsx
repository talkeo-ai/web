"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { hush, sayMeasure, speaking } from "@/lib/audio/say";
import { OPENING, afterAnswer, points, whileWaiting, yields } from "@/lib/measure/coach";
import {
  DECK_SIZE,
  bandShown,
  level,
  nextWord,
  type Answer,
  type Level,
} from "@/lib/measure/deck";
import type { MeasureLine } from "@/lib/measure/lines";
import type { Side } from "@/lib/measure/use-card-drag";
import { playThrow, preloadThrow } from "@/lib/sound/throw";
import { cn } from "@/lib/utils";

import { DECK_OUT_MS, Deck, type DeckCard, type DeckHandle, type Nudge } from "./deck";

/** How often a card that is not being answered is looked at. */
const WATCH_MS = 400;
/** The least and the most the last line is waited for before the screen moves on. */
const LAST_LINE_MIN_MS = 900;
const LAST_LINE_MAX_MS = 6_000;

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
 *
 * The voice is part of the screen and not a caption over it: it says what to
 * do as the cards arrive, speaks up when a card is left unanswered, and marks
 * the way through the deck. When it speaks is `lib/measure/coach.ts`; this
 * only keeps the clock it needs and says the lines.
 */
export function Measure({
  active,
  from,
  onProgress,
  onDone,
}: {
  /** Whether this is the screen being used: keys and voice follow it. */
  active: boolean;
  /** Answers already given, for a deck opened part of the way through. */
  from?: Answer[];
  onProgress: (answered: number, of: number) => void;
  onDone: (level: Level, answers: Answer[]) => void;
}) {
  const [answers, setAnswers] = useState<Answer[]>(from ?? []);
  const card = useMemo<DeckCard | null>(() => {
    const word = nextWord(answers);
    return word ? { word, shown: bandShown(word, answers) } : null;
  }, [answers]);
  const index = answers.length;
  const playing = active && card !== null;

  useEffect(() => onProgress(index, DECK_SIZE), [onProgress, index]);

  // Timed from the paint of the card being answered, not from the answer to
  // the one before: what is timed is the person, not the exit animation.
  const since = useRef(0);
  useEffect(() => {
    if (playing) since.current = performance.now();
  }, [playing, index]);

  /** Every line said in this run, the ones said to the card on top, and the last one. */
  const said = useRef(new Set<MeasureLine>());
  const onCard = useRef(new Set<MeasureLine>());
  const hearing = useRef<MeasureLine | null>(null);
  const top = useRef(0);
  useEffect(() => {
    top.current = index;
  }, [index]);
  const [nudge, setNudge] = useState<Nudge | null>(null);
  /**
   * A line that names a side is shown as it is said: the card on top leans
   * that way as the word is heard. With no voice to hear, `unheard` decides
   * whether the card says it on its own.
   */
  const speak = useCallback(
    (line: MeasureLine, { after = false, unheard = false } = {}) => {
      said.current.add(line);
      hearing.current = line;
      const way = points(line);
      void sayMeasure(line, {
        after,
        onHeard: (heard) => {
          if (!way || (!heard && !unheard)) return;
          setNudge((last) => ({
            card: top.current,
            id: (last?.id ?? 0) + 1,
            toward: way.toward,
            afterMs: heard ? way.afterMs : 0,
          }));
        },
      });
    },
    [],
  );

  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const later = useCallback((run: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      run();
    }, ms);
    timers.current.add(timer);
  }, []);
  // Leaving takes this screen's lines and nobody else's: the last question's
  // answer is still being said when this mounts. What was cut was not said,
  // and development mounts everything twice, so it is forgotten here and the
  // second mount says it again.
  useEffect(() => {
    const pending = timers.current;
    const lines = said.current;
    return () => {
      for (const timer of pending) clearTimeout(timer);
      pending.clear();
      lines.clear();
      hush("measure");
    };
  }, []);

  // The last answer taken and what this is, in one breath, cutting whatever
  // the questions were still saying; then each side as its own sentence,
  // with the card leaning to it.
  useEffect(() => {
    if (!active) return;
    preloadThrow();
    if (said.current.has("intro")) return;
    OPENING.forEach((line, order) => speak(line, { after: order > 0 }));
  }, [active, speak]);

  // A card left unanswered. The clock runs only while nothing is being said
  // and nobody is holding the card, and not in a tab nobody is looking at.
  const waitingSince = useRef(0);
  useEffect(() => {
    if (!playing) return;
    waitingSince.current = performance.now();
    onCard.current = new Set();

    const watch = setInterval(() => {
      const now = performance.now();
      if (document.hidden || speaking()) {
        waitingSince.current = now;
        return;
      }
      const line = whileWaiting(now - waitingSince.current, onCard.current, said.current);
      if (!line) return;
      onCard.current.add(line);
      waitingSince.current = now;
      // Somebody stuck with the sounds off still gets the card pointing.
      speak(line, { unheard: true });
    }, WATCH_MS);
    return () => clearInterval(watch);
  }, [playing, index, speak]);
  const touched = useCallback(() => {
    waitingSince.current = performance.now();
  }, []);

  const answer = useCallback(
    (side: Side, speed?: number) => {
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
      playThrow(side, speed);

      // A line about how to answer, or about not answering, has nothing left
      // to say.
      if (hearing.current && yields(hearing.current) && speaking()) hush("measure");

      const line = afterAnswer(all, said.current);
      if (line === "done") {
        // The end waits for its own line and not for a guess at its length;
        // with no voice to wait for, it does not wait.
        const finish = (from: number) => {
          if (speaking() && performance.now() - from < LAST_LINE_MAX_MS) {
            return later(() => finish(from), 150);
          }
          onDone(level(all), all);
        };
        later(() => {
          speak("done");
          const from = performance.now();
          later(() => finish(from), LAST_LINE_MIN_MS);
        }, DECK_OUT_MS / 2);
      } else if (line && !speaking()) {
        // A mark is not worth cutting what is being said: it waits for the
        // next card, and past a couple of them it is simply not said.
        speak(line);
      }
    },
    [answers, card, later, onDone, speak],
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

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col items-center px-6">
      {/* What to do, read: the name of the stage is in the progress pill, and
          the voice does not explain a gesture to somebody already making it. */}
      <div
        className={cn(
          "mt-5 shrink-0 text-center transition-[opacity,scale] duration-300 ease-[cubic-bezier(0.2,0.8,0,1)] short:mt-3",
          card === null && "scale-[0.98] opacity-0",
        )}
      >
        <h1 className="font-heading text-foreground text-[22px] leading-7 font-semibold tracking-[-0.01em]">
          Deslizá cada palabra
        </h1>
        {/* On a short window the card needs these lines' room more than the
            person needs the sentence: each answer is named under its button. */}
        <p className="text-text-secondary mt-1 text-[14px] leading-5 short:hidden">
          A la derecha si la conocés, a la izquierda si no
        </p>
      </div>
      <div className="mt-5 flex min-h-0 w-full flex-1 flex-col short:mt-3">
        <Deck
          ref={deck}
          card={card}
          index={index}
          total={DECK_SIZE}
          nudge={nudge}
          onAnswer={answer}
          onTouch={touched}
        />
      </div>
    </div>
  );
}
