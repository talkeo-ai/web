"use client";

import { useLocale } from "next-intl";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { saveAnswers } from "@/app/[locale]/(app)/onboarding/measure-actions";
import { pairsFromAnswers } from "@/lib/onboarding/pairs";

import { Button } from "@/components/ui/button";
import { hush, sayQuestion } from "@/lib/audio/say";
import { claimVoiceOnFirstGesture } from "@/lib/audio/voice";
import {
  QUESTIONS,
  answered,
  cleanName,
  optionsOf,
  type Answers,
  type Option,
  type Question,
} from "@/lib/onboarding/questions";
import {
  clearProgress,
  readProgress,
  saveProgress,
  type Progress,
} from "@/lib/onboarding/progress";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils";

import { ArrowRightIcon } from "./icons/generated/arrow-right-icon";
import { QuestionIcon } from "./question-icons";

/**
 * The tapped questions under the orb: one on screen at a time, its title, its
 * options in a narrow column and the way on at the foot. The orb above is who
 * asks, and each question is said aloud as it arrives.
 *
 * A question leaves before the next one comes: the block fades and sinks, its
 * content is swapped while it is out of sight, and it comes back with the
 * options arriving one after another.
 */

const LEAVE_MS = 170;

type Props = {
  /** These are the screen right now. Off, nothing here speaks or takes focus. */
  active: boolean;
  /** Which question is on screen, so whoever shows progress can follow. */
  onStep: (step: number) => void;
  onDone: (answers: Answers) => void;
  /**
   * Where to open: what the run kept, or a place a development jump chose.
   * Left out, it is what this device remembers.
   */
  from?: Progress | null;
  /** `from` is already what the run holds, so opening on it gives the run nothing. */
  kept?: boolean;
  /**
   * A development preview: the questions are only looked at. Nothing is
   * given to the run and nothing is written to the device.
   */
  preview?: boolean;
};

/** The answers as the run would be given them, to tell a real change from none. */
function asKept(answers: Answers): string {
  return JSON.stringify(pairsFromAnswers(answers));
}

/** Taps closer than this go to the run as one save. */
const SAVE_AFTER_MS = 400;
/** The longest the last question waits on its save before handing over. */
const LAST_SAVE_MS = 1500;

const onBrowser = () => true;
const onServer = () => false;
const never = () => () => {};

/**
 * Drawn in the browser only. Where they left off is on their device, so the
 * server cannot know which question to draw, and drawing the first one to
 * swap it a moment later would show them a question they already answered.
 */
export function Questions(props: Props) {
  const here = useSyncExternalStore(never, onBrowser, onServer);
  return here ? <Asked {...props} /> : null;
}

function Asked({
  active,
  onStep,
  onDone,
  from: given,
  kept = false,
  preview = false,
}: Props) {
  const [from] = useState(() => (given === undefined ? readProgress() : given));
  const [step, setStep] = useState(from?.step ?? 0);
  const [answers, setAnswers] = useState<Answers>(from?.answers ?? {});
  const [leaving, setLeaving] = useState(false);
  const question = QUESTIONS[step]!;
  const ready = answered(question, answers);

  useEffect(() => onStep(step), [onStep, step]);
  useEffect(() => {
    if (!preview) saveProgress({ step, answers });
  }, [preview, step, answers]);

  // Every change goes to the run, whole, a moment after the last tap, and
  // one save after the other: the first one is what makes the run, and two
  // at once would make two. The page never waits on it.
  const locale = useLocale();
  const saving = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Compared with what the run was last given, and not with "the first
  // render": development mounts every effect twice, and a second first run
  // sent a save nobody had made.
  // Compared as the run keeps them, so an empty name is no answer at all.
  // Opening on no answers is never a save either: the run may hold some this
  // page was not handed (it is past the questions), and "none" would empty
  // them. None is only said once somebody has taken theirs back.
  const opened = from?.answers ?? {};
  const settled = kept || pairsFromAnswers(opened).length === 0;
  const lastSaved = useRef<string | null>(settled ? asKept(opened) : null);
  const unsaved = useRef(!settled);
  const save = (now: Answers) => {
    clearTimeout(pending.current);
    unsaved.current = false;
    lastSaved.current = asKept(now);
    if (preview) return saving.current;
    saving.current = saving.current
      .then(() => saveAnswers(locale, now))
      .catch(() => {});
    return saving.current;
  };
  useEffect(() => {
    if (asKept(answers) === lastSaved.current) return;
    unsaved.current = true;
    clearTimeout(pending.current);
    pending.current = setTimeout(() => void save(answers), SAVE_AFTER_MS);
    // `save` reads only refs and the locale, which does not change here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers]);
  useEffect(() => () => clearTimeout(pending.current), []);

  // The line is asked for when the question changes, with the answers as they
  // stand then. Read through a ref so picking an option does not ask again.
  const latest = useRef(answers);
  useEffect(() => {
    latest.current = answers;
  }, [answers]);
  // Each question is said the first time it comes. Going back, or forward
  // again over ground already covered, is done in silence: hearing the same
  // line twice is the voice not noticing what they did. Coming back to the
  // questions, what was answered on the earlier visit is ground covered too,
  // and the first thing heard says this is where they were.
  const said = useRef<Set<number> | null>(null);
  useEffect(() => {
    if (!active) return;
    const first = said.current === null;
    said.current ??= new Set(Array.from({ length: step }, (_, index) => index));
    if (said.current.has(step)) return hush();
    said.current.add(step);
    void sayQuestion(step, latest.current, first && from !== null);
  }, [active, step, from]);

  useEffect(() => claimVoiceOnFirstGesture(), []);
  // Leaving cuts the line, and what was cut was not said. Development mounts
  // every effect twice: without forgetting here, the second mount found its
  // question already marked as said and the first one's line already cut, so
  // a reload was met with silence (Joaquin, 2/dic).
  useEffect(
    () => () => {
      hush();
      said.current = null;
    },
    [],
  );

  const swap = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(swap.current), []);
  const goTo = (next: number) => {
    if (leaving) return;
    setLeaving(true);
    swap.current = setTimeout(() => {
      setStep(next);
      setLeaving(false);
    }, LEAVE_MS);
  };

  const next = () => {
    if (!ready || leaving) return;
    playSound("question.next");
    if (step < QUESTIONS.length - 1) return goTo(step + 1);
    // The last one hands over without a word of its own: what comes after
    // takes the answer and says what is next in one breath.
    if (!preview) clearProgress();
    // What comes next opens on the run, so the last answers reach it first.
    const done = answers;
    // A run that does not answer does not hold the page: the cards send the
    // answers again when they open.
    const landed = unsaved.current ? save(done) : saving.current;
    void Promise.race([
      landed,
      new Promise((wait) => setTimeout(wait, LAST_SAVE_MS)),
    ]).then(() => onDone(done));
  };

  const back = () => {
    if (leaving) return;
    playSound("question.back");
    goTo(step - 1);
  };

  const pick = (option: Option) => {
    if (question.kind === "one") {
      playSound("option.select");
      setAnswers({
        ...answers,
        [question.id]: option.id,
        // What the purpose is decides what "where" offers, so a different
        // purpose leaves the picks made there meaning nothing.
        ...(question.id === "purpose" &&
          answers.purpose !== option.id && { where: undefined }),
      });
      return;
    }

    const answer = answers[question.id];
    const had = Array.isArray(answer) ? answer : [];
    const on = had.includes(option.id);
    playSound(on ? "option.uncheck" : "option.check");
    if (on) {
      setAnswers({
        ...answers,
        [question.id]: had.filter((id) => id !== option.id),
      });
      return;
    }
    // An option that stands alone ("all of it", "nothing yet") and the rest
    // do not mix: picking either side clears the other.
    const alone = new Set(
      optionsOf(question.id, answers)
        .filter((candidate) => candidate.alone)
        .map((candidate) => candidate.id),
    );
    const kept = option.alone ? [] : had.filter((id) => !alone.has(id));
    setAnswers({ ...answers, [question.id]: [...kept, option.id] });
  };

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col items-center">
      {/* The question takes the room there is. On a phone too short for the
          longest list it scrolls here, under the orb, and the way on stays
          on screen: a button below the fold of a page that cannot be
          scrolled is a question that cannot be answered. */}
      <div className="scroll-quiet flex min-h-0 w-full flex-1 flex-col items-center overflow-y-auto overscroll-contain px-6">
        <div
          className={cn(
            "flex w-full max-w-[400px] flex-col items-center transition-[opacity,translate,filter] ease-[cubic-bezier(0.2,0.8,0,1)]",
            leaving
              ? "translate-y-1 opacity-0 blur-[3px] duration-150"
              : "duration-300",
          )}
        >
          <h1
            key={question.id}
            className="font-heading text-foreground mt-6 animate-[shell-arrive_380ms_cubic-bezier(0.2,0.8,0,1)_backwards] text-center text-[22px] leading-7 font-semibold tracking-[-0.01em] short:mt-4"
          >
            {question.title}
          </h1>

          <div
            key={`${question.id}-answer`}
            className="mt-7 w-full pb-1 short:mt-5"
          >
            {question.kind === "text" ? (
              <NameField
                active={active && !leaving}
                value={typeof answers.name === "string" ? answers.name : ""}
                onChange={(name) =>
                  setAnswers((before) => ({ ...before, name }))
                }
                onEnter={next}
              />
            ) : (
              <Options
                question={question}
                options={optionsOf(question.id, answers)}
                answer={answers[question.id]}
                onPick={pick}
              />
            )}
          </div>
        </div>
      </div>

      {/* Over the keyboard the row sits close to the keys, the way a native
          bar does: the room it keeps from the screen's edge is not needed
          there, and the keyboard has taken half the screen already. */}
      <div
        data-rides-keyboard
        className="flex w-full max-w-[448px] shrink-0 items-center px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] short:pt-4 short:pb-[max(1rem,env(safe-area-inset-bottom))] in-data-keyboard:pt-3! in-data-keyboard:pb-3!"
      >
        {/* The way back takes no room on the first question, where there is
            nowhere to go back to: its column opens from nothing, so the way
            on gives it the room instead of jumping aside. */}
        <div
          inert={step === 0}
          className={cn(
            "grid transition-[grid-template-columns,opacity] duration-300 ease-[cubic-bezier(0.2,0.8,0,1)]",
            step === 0 ? "grid-cols-[0fr] opacity-0" : "grid-cols-[1fr]",
          )}
        >
          <div className="min-w-0 overflow-hidden pr-2">
            {/* A square of the way on's own height and corner, in the grey of
                the other secondary controls: an arrow says "back" in less
                room than the word, and the pair reads as one row. */}
            <button
              type="button"
              aria-label="Atrás"
              onClick={back}
              className="bg-background text-foreground flex size-11 cursor-pointer items-center justify-center rounded-2xl outline-none transition-[scale] duration-200 focus-visible:shadow-[0_0_0_3px_rgb(34_166_214/0.22)] active:scale-95"
            >
              <span className="flex size-full items-center justify-center rounded-2xl bg-black/[0.05] transition-colors duration-200 hover:bg-black/[0.08] dark:bg-white/[0.08] dark:hover:bg-white/[0.12]">
                <ArrowRightIcon className="rotate-180" />
              </span>
            </button>
          </div>
        </div>
        {/* The way on is see-through while it waits for an answer, and the
            voice's glow rises behind it: backed by the page, what shows
            through it is the page and never the glow. */}
        <div className="bg-background flex flex-1 rounded-2xl">
          <Button
            type="button"
            onClick={next}
            disabled={!ready}
            className="flex-1"
          >
            Continuar
          </Button>
        </div>
      </div>
    </div>
  );
}

function NameField({
  active,
  value,
  onChange,
  onEnter,
}: {
  active: boolean;
  value: string;
  onChange: (name: string) => void;
  onEnter: () => void;
}) {
  const field = useRef<HTMLInputElement>(null);
  // Focused once the screen has arrived, not on mount: a caret blinking in a
  // field that is still fading in reads as a glitch.
  useEffect(() => {
    if (!active) return;
    const wait = setTimeout(
      () => field.current?.focus({ preventScroll: true }),
      420,
    );
    return () => clearTimeout(wait);
  }, [active]);

  return (
    <input
      ref={field}
      type="text"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onBlur={() => onChange(cleanName(value))}
      onKeyDown={(event) => {
        if (event.key === "Enter") onEnter();
      }}
      maxLength={40}
      autoComplete="given-name"
      autoCapitalize="words"
      spellCheck={false}
      aria-label="Tu nombre"
      placeholder="Tu nombre"
      className="border-border hover:border-border-strong text-foreground placeholder:text-text-secondary/70 focus:border-[#22a6d6]/70 h-13 w-full animate-[shell-arrive_380ms_cubic-bezier(0.2,0.8,0,1)_60ms_backwards] rounded-2xl border bg-transparent px-4 text-center text-[17px] outline-none select-text transition-[border-color,box-shadow] duration-200 focus:shadow-[0_0_0_3px_rgb(34_166_214/0.16)] dark:focus:shadow-[0_0_0_3px_rgb(34_166_214/0.24)]"
    />
  );
}

function Options({
  question,
  options,
  answer,
  onPick,
}: {
  question: Question;
  options: readonly Option[];
  answer: string | string[] | undefined;
  onPick: (option: Option) => void;
}) {
  const many = question.kind === "many";
  const on = (id: string) =>
    Array.isArray(answer) ? answer.includes(id) : answer === id;

  return (
    <div
      role={many ? "group" : "radiogroup"}
      aria-label={question.title}
      className="flex flex-col gap-2 short:gap-1.5"
    >
      {options.map((option, index) => {
        const chosen = on(option.id);
        return (
          <button
            key={option.id}
            type="button"
            role={many ? "checkbox" : "radio"}
            aria-checked={chosen}
            onClick={() => onPick(option)}
            style={{ animationDelay: `${60 + index * 35}ms` }}
            className={cn(
              // A key, as the cards and answers of the measurement are: one
              // line all round and a thicker foot it sinks onto when pressed.
              "bg-card flex h-[52px] w-full shrink-0 short:h-[48px] animate-[shell-arrive_340ms_cubic-bezier(0.2,0.8,0,1)_backwards] cursor-pointer items-center gap-3 rounded-[14px] border-[1.5px] border-b-4 px-4 text-left text-[15px] leading-5 outline-none transition-[background-color,border-color,color,translate] duration-150 active:translate-y-[2px]",
              "focus-visible:shadow-[0_0_0_3px_rgb(34_166_214/0.22)]",
              chosen
                ? "border-[#22a6d6] bg-[#eaf6fb] text-[#0f6f96] dark:bg-[#22a6d6]/[0.14] dark:text-[#7fd3f0]"
                : "text-foreground border-[#dedee3] hover:bg-surface-secondary dark:border-white/[0.16]",
            )}
          >
            {question.id === "self" ? (
              <Bars level={index + 1} of={options.length} lit={chosen} />
            ) : (
              <QuestionIcon
                question={question.id}
                option={option.id}
                className="size-[26px] shrink-0"
              />
            )}
            <span className="min-w-0 flex-1 font-[600]">{option.label}</span>
            {many && <Check on={chosen} />}
          </button>
        );
      })}
    </div>
  );
}

/** A multiple pick says so with a box, never with a radio's dot. */
function Check({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded-md border transition-[background-color,border-color] duration-200",
        on ? "border-[#22a6d6] bg-[#22a6d6]" : "border-border-strong",
      )}
    >
      <svg
        viewBox="0 0 12 12"
        className={cn(
          "size-3 transition-[opacity,scale] duration-200",
          on ? "opacity-100" : "scale-75 opacity-0",
        )}
      >
        <path
          d="M2.5 6.2 5 8.6l4.5-5"
          fill="none"
          stroke="white"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/** How far along an answer is, as bars: the scale is seen before it is read. */
function Bars({ level, of, lit }: { level: number; of: number; lit: boolean }) {
  return (
    <span aria-hidden className="flex h-4 shrink-0 items-end gap-[2px]">
      {Array.from({ length: of }, (_, index) => (
        <span
          key={index}
          style={{ height: `${40 + (index * 60) / (of - 1)}%` }}
          className={cn(
            "w-[3px] rounded-full transition-colors duration-200",
            index < level
              ? lit
                ? "bg-[#0f8fc4]"
                : "bg-[#22a6d6]"
              : "bg-[#22a6d6]/20",
          )}
        />
      ))}
    </span>
  );
}
