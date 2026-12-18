"use client";

import { useLocale } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";

import { answerMeasure, openMeasure } from "@/app/[locale]/(app)/onboarding/measure-actions";
import { dictationUrl } from "@/core/dictation";
import { hush, sayMeasure, speaking } from "@/lib/audio/say";
import { OPENING, afterAnswer, points, whileWaiting, yields } from "@/lib/measure/coach";
import type { Answer } from "@/lib/measure/deck";
import type { Answers } from "@/lib/onboarding/questions";
import type { MeasureLine } from "@/lib/measure/lines";
import {
  coreSource,
  localSource,
  type ExplainSample,
  type MeasureCard,
  type MeasureSource,
  type Reply,
  type Step,
} from "@/lib/measure/source";
import { preloadDial } from "@/lib/sound/dial";
import { playThrow, preloadThrow, type Way } from "@/lib/sound/throw";
import { cn } from "@/lib/utils";

import { peekBoth, prefetchResult } from "../result/fetch";
import { LevelsWaiting } from "../result/levels";
import { DECK_OUT_MS, Deck, type DeckHandle, type Nudge, type Pending } from "./deck";
import { SAMPLE_DICTATION } from "./explain";

/** What the voice says when a card of meanings is pulled right, in turn. */
const TELL: readonly MeasureLine[] = ["tell", "tell_2", "tell_3"];

/** How often a card that is not being answered is looked at. */
const WATCH_MS = 400;
/**
 * How long the wait for the level is seen at the least: under it the dial
 * would be a flash, and the level something that was just there. And the
 * most it waits, for a line still being said and for the result to come;
 * past that the next screen does its own waiting.
 */
const WAIT_MIN_MS = 1_900;
const LAST_LINE_MAX_MS = 6_000;
const RESULT_MAX_MS = 8_000;

/** Where the cards are drawn from, for whoever opens this screen on purpose. */
export type MeasureFrom = {
  /** The page's own list, part of the way through. Nothing is kept. */
  answers?: Answer[];
  /** The page's own list even where a service is configured. Nothing is kept. */
  local?: boolean;
  /** The page's own list opened on a card of meanings, for looking at that card. */
  sample?: ExplainSample;
  /** A new run on the service instead of the one this browser was in. */
  fresh?: boolean;
  /** What the questions got, for the service to have. Sent once, with the run. */
  questions?: Answers;
};

type Table = {
  /** How many cards were answered on this screen: what tells one card from the next. */
  played: number;
  /** The card to play, or null while the next one is on its way and once it is over. */
  card: MeasureCard | null;
  answered: number;
  expected: number;
  /**
   * `waiting` is an answer given and its next card on the way; `stuck` is one
   * that could not be had after trying again, with the answer kept to send.
   */
  state: "opening" | "playing" | "waiting" | "stuck" | "over" | "unreachable";
};

/**
 * The word cards that follow the questions: a word, and whether it is known.
 *
 * A bare word is answered by swiping it away (right for yes, left for no), by
 * the round buttons under the deck, or by the arrow keys; the small button
 * between the two, or the down arrow, is for a doubt. Where the answers stop
 * telling knowing from recognising, the card asks for the meaning instead and
 * is answered by saying it or typing it, or by passing it. Every way of
 * answering is the same answer: a deck that can only be dragged cannot be
 * answered from a keyboard.
 *
 * The cards come from the service, one at a time, each chosen from the
 * answers before it; with no service they come from a list in the page that
 * keeps nothing (`lib/measure/source.ts`). This screen is the same over both.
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
  from?: MeasureFrom;
  onProgress: (answered: number, of: number) => void;
  onDone: () => void;
}) {
  const locale = useLocale();
  const [table, setTable] = useState<Table>({
    played: 0,
    card: null,
    answered: from?.answers?.length ?? 0,
    expected: 1,
    state: "opening",
  });
  const { card, played } = table;
  const playing = active && card !== null;

  useEffect(
    () => onProgress(table.answered, table.expected),
    [onProgress, table.answered, table.expected],
  );

  // Timed from the paint of the card being answered, not from the answer to
  // the one before: what is timed is the person, not the exit animation nor
  // the trip that brought the card.
  const since = useRef(0);
  useEffect(() => {
    if (playing) since.current = performance.now();
  }, [playing, played]);

  /** Every line said in this run, the ones said to the card on top, and the last one. */
  const said = useRef(new Set<MeasureLine>());
  const onCard = useRef(new Set<MeasureLine>());
  const hearing = useRef<MeasureLine | null>(null);
  const top = useRef(0);
  /** How many times the voice has asked for a meaning, to take the next way of saying it. */
  const told = useRef(0);
  useEffect(() => {
    top.current = played;
  }, [played]);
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
  /** Off once this screen is gone: a card that lands after that lands nowhere. */
  const here = useRef(true);
  // Leaving takes this screen's lines and nobody else's: the last question's
  // answer is still being said when this mounts. What was cut was not said,
  // and development mounts everything twice, so it is forgotten here and the
  // second mount says it again.
  useEffect(() => {
    here.current = true;
    const pending = timers.current;
    const lines = said.current;
    return () => {
      here.current = false;
      for (const timer of pending) clearTimeout(timer);
      pending.clear();
      lines.clear();
      hush("measure");
    };
  }, []);

  /** How many "no" in a row, for the line that says it does not matter. */
  const unknownRun = useRef(0);
  const answeredAt = useRef(0);

  // The end says nothing (Joaquin, 17/dic: no "Listo, ya tengo tu nivel"): the
  // dial is what says the level is being worked out. It hands over once the
  // result has come, so the next screen opens on the level and not on a wait
  // of its own, which was the dial leaving, coming back and leaving again. It
  // also lets a line still being said finish, and gives up on both in time.
  const finish = useCallback(() => {
    const wait = (from: number) => {
      const spent = performance.now() - from;
      if (
        (speaking() && spent < LAST_LINE_MAX_MS) ||
        (peekBoth() === null && spent < RESULT_MAX_MS)
      ) {
        return later(() => wait(from), 100);
      }
      onDone();
    };
    const sinceAnswer = performance.now() - answeredAt.current;
    later(
      () => {
        const from = performance.now();
        later(() => wait(from), WAIT_MIN_MS);
      },
      Math.max(0, DECK_OUT_MS / 2 - sinceAnswer),
    );
  }, [later, onDone]);

  /** What the service, or the list, says is on the table now. */
  const land = useCallback(
    (step: Step) => {
      if (!here.current) return;
      setTable((last) => ({
        played: last.played,
        card: step.card,
        answered: step.answered,
        expected: step.expected,
        state: step.card ? "playing" : "over",
      }));

      const line = afterAnswer(
        {
          answered: step.answered,
          expected: step.expected,
          unknownRun: unknownRun.current,
          over: step.card === null,
          explainNext: step.card?.kind === "explain",
          verifyNext: step.card?.kind === "explain" && step.card.verify === true,
          askAgain: step.card?.kind === "explain" && step.card.askAgain === true,
          offerTyping: step.card?.kind === "explain" && step.card.offerTyping === true,
        },
        said.current,
      );
      if (line === "done") {
        // The result is asked for as the cards end, so the screen that
        // follows has it by the time it is there.
        prefetchResult();
        finish();
      }
      // How to answer a card that just changed is said even behind another
      // line. A mark is not worth that: it waits for the next card, and past
      // a couple of them it is simply not said.
      else if (line === "explain" || line === "verify" || line === "again" || line === "type") {
        speak(line, { after: speaking() });
      }
      else if (line && !speaking()) speak(line);
    },
    [finish, speak],
  );

  const source = useRef<MeasureSource | null>(null);
  /** Where a spoken answer goes: only a run on the service has somewhere. */
  const [dictation, setDictation] = useState<string | null>(null);
  const listening = useCallback(() => hush("measure"), []);
  const open = useCallback(async () => {
    setTable((last) => ({ ...last, card: null, state: "opening" }));
    let cards: MeasureSource | null = null;
    if (from?.answers || from?.local || from?.sample) {
      cards = localSource(from.answers, from.sample);
      // The preview's card of meanings has a microphone too, with a made-up voice.
      if (from.sample) setDictation(SAMPLE_DICTATION);
    } else {
      const opened = await openMeasure(locale, from?.fresh === true, from?.questions ?? null).catch(
        () => ({ from: "nowhere" }) as const,
      );
      if (opened.from === "service") {
        cards = coreSource(opened.step, { answer: answerMeasure });
        setDictation(dictationUrl(opened.session));
      } else if (opened.from === "page") cards = localSource();
    }
    if (!here.current) return;
    if (!cards) {
      setTable((last) => ({ ...last, state: "unreachable" }));
      return;
    }
    source.current = cards;
    land(await cards.open());
  }, [from, land, locale]);

  // Opened once, when the screen is first the one in use: development mounts
  // everything twice and Fast Refresh runs effects again, and neither is a
  // reason to ask for the cards a second time.
  const opened = useRef(false);
  useEffect(() => {
    if (!active || opened.current) return;
    opened.current = true;
    void open();
  }, [active, open]);

  // The last answer taken and what this is, in one breath, cutting whatever
  // the questions were still saying; then each side as its own sentence,
  // with the card leaning to it.
  useEffect(() => {
    if (!active) return;
    preloadThrow();
    preloadDial();
    if (said.current.has("intro")) return;
    OPENING.forEach((line, order) => speak(line, { after: order > 0 }));
  }, [active, speak]);

  // A card left unanswered. The clock runs only while nothing is being said
  // and nobody is holding the card, and not in a tab nobody is looking at.
  const waitingSince = useRef(0);
  const kind = card?.kind;
  useEffect(() => {
    if (!playing || !kind) return;
    waitingSince.current = performance.now();
    onCard.current = new Set();

    const watch = setInterval(() => {
      const now = performance.now();
      if (document.hidden || speaking()) {
        waitingSince.current = now;
        return;
      }
      const line = whileWaiting(now - waitingSince.current, onCard.current, said.current, kind);
      if (!line) return;
      onCard.current.add(line);
      waitingSince.current = now;
      // Somebody stuck with the sounds off still gets the card pointing.
      speak(line, { unheard: true });
    }, WATCH_MS);
    return () => clearInterval(watch);
  }, [playing, played, kind, speak]);
  const touched = useCallback(() => {
    waitingSince.current = performance.now();
  }, []);

  /** The answer on its way, kept so that trying again sends the same one. */
  const sending = useRef<{ cards: MeasureSource; card: MeasureCard; reply: Reply; latencyMs: number } | null>(null);
  const send = useCallback(
    (cards: MeasureSource, card: MeasureCard, reply: Reply, latencyMs: number) => {
      sending.current = { cards, card, reply, latencyMs };
      cards.answer(card, reply, latencyMs).then(
        (step) => {
          sending.current = null;
          land(step);
        },
        () => {
          if (here.current) setTable((last) => ({ ...last, state: "stuck" }));
        },
      );
    },
    [land],
  );
  const retry = useCallback(() => {
    const kept = sending.current;
    if (!kept) return;
    setTable((last) => ({ ...last, state: "waiting" }));
    send(kept.cards, kept.card, kept.reply, kept.latencyMs);
  }, [send]);

  const answer = useCallback(
    (reply: Reply, way: Way, speed?: number) => {
      const cards = source.current;
      if (!card || !cards) return;
      const latencyMs = Math.max(0, Math.round(performance.now() - since.current));
      answeredAt.current = performance.now();
      unknownRun.current =
        reply.kind === "word" && reply.answer === "no" ? unknownRun.current + 1 : 0;

      // The table is cleared and the ring moves on the gesture, not on the
      // trip: what was answered is answered whatever the network is doing.
      // The next card takes its place at once, empty, and fills when it lands.
      setTable((last) => ({
        ...last,
        played: last.played + 1,
        state: "waiting",
        card: null,
        answered: last.answered + 1,
        expected: Math.max(last.expected, last.answered + 1),
      }));
      // One sound for every answer: a yes that sounded better than a no would
      // be the screen grading it.
      playThrow(way, speed);

      // A line about how to answer, or about not answering, has nothing left
      // to say.
      if (hearing.current && yields(hearing.current) && speaking()) hush("measure");

      send(cards, card, reply, latencyMs);
    },
    [card, send],
  );

  const deck = useRef<DeckHandle>(null);
  useEffect(() => {
    if (!active || !card) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const reply = replyOf(event.key, card);
      if (!reply) return;
      event.preventDefault();
      deck.current?.answer(reply);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, card]);

  // What the heading says follows the card on top, and stays as it was while
  // the next one is on its way.
  const [asks, setAsks] = useState<MeasureCard["kind"]>("word");
  if (card && card.kind !== asks) setAsks(card.kind);
  const over = table.state === "over";
  const unreachable = table.state === "unreachable";
  const pending: Pending | null =
    table.state === "waiting" || table.state === "stuck"
      ? table.state
      : over && played > 0
        ? "leaving"
        : null;

  return (
    <div className="relative flex min-h-0 w-full flex-1 flex-col items-center px-6">
      {/* The cards are over and the level is being worked out: the wait
          starts here, while the last line is said, and not on an empty
          screen. It stands where the result's own waiting does, so the one
          becomes the other without a move. */}
      <div
        inert
        className={cn(
          "absolute inset-x-0 top-3 bottom-1 transition-[opacity,scale] delay-200 duration-300 ease-[cubic-bezier(0.2,0.8,0,1)]",
          !over && "scale-[0.98] opacity-0 delay-0",
        )}
      >
        {over ? <LevelsWaiting /> : null}
      </div>
      {/* What to do, read: the name of the stage is in the progress pill, and
          the voice does not explain a gesture to somebody already making it.
          The two headings share one place, so nothing under them moves when
          the cards change. */}
      <div
        className={cn(
          "mt-5 grid shrink-0 text-center transition-[opacity,scale] duration-300 ease-[cubic-bezier(0.2,0.8,0,1)] short:mt-3",
          (over || unreachable) && "scale-[0.98] opacity-0",
        )}
      >
        <Heading
          shown={asks === "word"}
          title="Deslizá cada palabra"
          sub="A la derecha si la conocés, a la izquierda si no"
        />
        <Heading
          shown={asks === "explain"}
          title="Explicá cada palabra"
        />
      </div>
      <div className="relative mt-5 flex min-h-0 w-full flex-1 flex-col short:mt-3">
        <div
          inert={unreachable}
          className={cn(
            "flex min-h-0 w-full flex-1 flex-col transition-[opacity,scale] duration-300 ease-[cubic-bezier(0.2,0.8,0,1)]",
            unreachable && "scale-[0.98] opacity-0",
          )}
        >
          <Deck
            ref={deck}
            card={card}
            index={played}
            total={table.expected}
            done={over}
            nudge={nudge}
            pending={pending}
            onRetry={retry}
            dictation={dictation}
            onAnswer={answer}
            onTouch={touched}
            onListen={listening}
            onWantsMeaning={() => {
              // Never over the voice: pulled again while anything is being
              // said, only the bar shakes. Pulled again after, the next way
              // of saying it.
              if (speaking()) return;
              speak(TELL[told.current % TELL.length]!);
              told.current += 1;
            }}
          />
        </div>
        {/* The cards could not be had. Said plainly, with the one thing there
            is to do about it. Always here, so it has a way in and a way out. */}
        <div
          inert={!unreachable}
          role="status"
          className={cn(
            "absolute inset-0 flex flex-col items-center justify-center gap-4 text-center transition-[opacity,scale] duration-300 ease-[cubic-bezier(0.2,0.8,0,1)]",
            !unreachable && "pointer-events-none scale-[0.98] opacity-0",
          )}
        >
          {unreachable && (
            <p className="text-text-secondary max-w-[260px] text-[15px] leading-[1.4]">
              No pudimos traer las palabras. Revisá tu conexión.
            </p>
          )}
          <button
            type="button"
            onClick={() => void open()}
            className="bg-foreground text-background cursor-pointer rounded-full px-5 py-2.5 text-[14px] font-medium outline-none transition-[scale,opacity] duration-200 hover:opacity-90 active:scale-[0.97] focus-visible:shadow-[0_0_0_3px_rgb(34_166_214/0.22)]"
          >
            Reintentar
          </button>
        </div>
      </div>
    </div>
  );
}

/** The answer a key gives to the card on top, if it gives one. */
function replyOf(key: string, card: MeasureCard): Reply | null {
  // A card to be said or typed has its own field, which has the keyboard.
  if (card.kind !== "word") return null;
  if (key === "ArrowRight") return { kind: "word", answer: "yes" };
  if (key === "ArrowLeft") return { kind: "word", answer: "no" };
  if (key === "ArrowDown") return { kind: "word", answer: "unsure" };
  return null;
}

function Heading({ shown, title, sub }: { shown: boolean; title: string; sub?: string }) {
  return (
    <div
      aria-hidden={!shown}
      className={cn(
        "col-start-1 row-start-1 transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.2,0.8,0,1)]",
        !shown && "scale-[0.98] opacity-0",
      )}
    >
      {shown ? (
        <h1 className="font-heading text-foreground text-[22px] leading-7 font-semibold tracking-[-0.01em]">
          {title}
        </h1>
      ) : (
        <p className="font-heading text-foreground text-[22px] leading-7 font-semibold tracking-[-0.01em]">
          {title}
        </p>
      )}
      {/* On a short window the card needs these lines' room more than the
          person needs the sentence: each answer is named under its button. */}
      {sub && <p className="text-text-secondary mt-1 text-[14px] leading-5 short:hidden">{sub}</p>}
    </div>
  );
}
