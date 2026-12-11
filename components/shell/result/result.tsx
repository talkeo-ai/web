"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { openCheck, sendCheck, type CheckBand } from "@/app/[locale]/(app)/onboarding/result-actions";
import type { MeasureResult } from "@/core/contracts";
import { hush, sayMeasure } from "@/lib/audio/say";
import {
  doubtSentences,
  INVENTED_SENTENCE,
  LEVEL_NAME,
  NO_MEANINGS_SENTENCE,
  SCOPE_SENTENCE,
  compare,
  comparisonSentence,
  levelSentence,
  movedSentence,
  outcomeSentence,
  rangeSentence,
  spokenLines,
  type Level,
} from "@/lib/measure/result";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils";

import { BLUE_SOFT, BLUE_TEXT, QUIET_TEXT, SURFACE } from "../measure/look";
import { Bar, useSlow } from "../measure/shimmer";
import { takeResult } from "./fetch";

/** How long something takes to leave before what replaces it arrives. */
const LEAVE_MS = 180;
const EASE = "ease-[cubic-bezier(0.2,0.8,0,1)]";

type Load = { state: "loading" } | { state: "ready"; result: MeasureResult } | { state: "failed" };

/**
 * What the measurement found, once the cards are over: where the vocabulary
 * stands, how that sits with what they said of themselves, and what was not
 * looked at. Then, if they want, a check of it with words they tap.
 *
 * The voice says the three parts and invites the check, and does not hold
 * anything up: "Seguir" is there from the first moment. The page scrolls as
 * a page does, with the orb fixed above it.
 */
export function Result({ active, onDone }: { active: boolean; onDone: () => void }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  // What the voice says is what was first found: a check that moves the level
  // does not make it say the result again.
  const [heard, setHeard] = useState<MeasureResult | null>(null);
  const started = useRef(false);

  const ask = useCallback(() => {
    setLoad({ state: "loading" });
    void takeResult().then((got) => {
      if (got.ok) setHeard((first) => first ?? got.value);
      setLoad(got.ok ? { state: "ready", result: got.value } : { state: "failed" });
    });
  }, []);

  useEffect(() => {
    if (!active || started.current) return;
    started.current = true;
    ask();
  }, [active, ask]);

  const result = load.state === "ready" ? load.result : null;
  const spoken = useRef(false);
  useEffect(() => {
    if (!active || !heard || spoken.current) return;
    spoken.current = true;
    spokenLines(heard).forEach((line, order) => void sayMeasure(line, { after: order > 0 }));
  }, [active, heard]);
  useEffect(() => {
    if (!active) {
      hush("measure");
      spoken.current = false;
    }
  }, [active]);

  const next = () => {
    hush("measure");
    playSound("question.next");
    onDone();
  };

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      <div
        data-slot="result-scroll"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 [scrollbar-width:none]"
      >
        <div
          aria-busy={load.state === "loading"}
          className="relative mx-auto flex w-full max-w-[420px] flex-col gap-5 pt-5 pb-6"
        >
          <Part show={load.state === "loading"} className="absolute inset-x-0 top-5">
            <Waiting />
          </Part>
          <Part show={load.state === "failed"} className="absolute inset-x-0 top-5">
            <div role="alert" className="flex flex-col items-center gap-4 pt-10 text-center">
              <p className="text-text-secondary max-w-[260px] text-[15px] leading-[1.4]">
                No pudimos traer tu resultado.
              </p>
              <Button quiet onClick={ask}>
                Reintentar
              </Button>
            </div>
          </Part>
          {result ? <Found result={result} onResult={(changed) => setLoad({ state: "ready", result: changed })} /> : null}
        </div>
      </div>

      <div className="shrink-0 px-6 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex w-full max-w-[420px] justify-center">
          <Button onClick={next}>Seguir</Button>
        </div>
      </div>
    </div>
  );
}

function Found({
  result,
  onResult,
}: {
  result: MeasureResult;
  onResult: (result: MeasureResult) => void;
}) {
  const level = (result.estimate ?? "A0") as Level;
  const range = rangeSentence(result);
  const compared = compare(result);

  return (
    <>
      <Enter at={0}>
        <div className={cn(SURFACE, "flex flex-col gap-3 p-[22px]")}>
          <p className="text-text-secondary text-[13px] leading-4 font-medium">Tu vocabulario</p>
          {/* Changes with a check, and says so by coming in again. */}
          <div key={level} className="flex flex-col gap-3 animate-[result-in_320ms_var(--ease-entrance)_backwards]">
            <div className="flex items-baseline gap-2.5">
              <h1 className="font-heading text-foreground text-[28px] leading-8 font-semibold tracking-[-0.02em]">
                {LEVEL_NAME[level]}
              </h1>
              {result.estimate ? (
                <span
                  className={cn(
                    BLUE_TEXT,
                    BLUE_SOFT,
                    "rounded-[6px] px-2 py-[2px] text-[12px] font-medium tabular-nums",
                  )}
                >
                  {result.estimate}
                </span>
              ) : null}
            </div>
            <p className="text-foreground text-[15px] leading-[1.45]">{levelSentence(result.estimate)}</p>
            {range ? <p className={cn(QUIET_TEXT, "text-[13px] leading-[1.4]")}>{range}</p> : null}
          </div>
        </div>
      </Enter>

      {compared ? (
        <Enter at={90}>
          <p className="text-foreground text-[15px] leading-[1.45]">{comparisonSentence(compared)}</p>
        </Enter>
      ) : null}

      <Enter at={180}>
        <div className="flex flex-col gap-2">
          {result.not_measured.length > 0 ? (
            <p className="text-text-secondary text-[14px] leading-[1.45]">{SCOPE_SENTENCE}</p>
          ) : null}
          {result.level_from_yesno_only ? (
            <p className="text-text-secondary text-[14px] leading-[1.45]">{NO_MEANINGS_SENTENCE}</p>
          ) : null}
          {doubtSentences(result).map((line) => (
            <p key={line} className="text-text-secondary text-[14px] leading-[1.45]">
              {line}
            </p>
          ))}
        </div>
      </Enter>

      <Enter at={270}>
        <Check result={result} onResult={onResult} />
      </Enter>
    </>
  );
}

/** What is set in place as the screen arrives: opacity and scale, a beat after the one before. */
function Enter({ at, children }: { at: number; children: ReactNode }) {
  return (
    <div style={{ animation: `result-in 380ms var(--ease-entrance) ${at}ms backwards` }}>{children}</div>
  );
}

/**
 * Something that comes and goes, and stays drawn until its way out is over.
 * Both ends are a transition of opacity and scale.
 */
function Part({
  show,
  className,
  children,
}: {
  show: boolean;
  className?: string;
  children: ReactNode;
}) {
  const [drawn, setDrawn] = useState(show);
  const [shown, setShown] = useState(false);
  const [was, setWas] = useState(show);
  // Drawn the moment it is asked for and kept until its way out is over.
  if (show !== was) {
    setWas(show);
    if (show) setDrawn(true);
    else setShown(false);
  }
  useEffect(() => {
    if (show) {
      const frame = requestAnimationFrame(() => setShown(true));
      return () => cancelAnimationFrame(frame);
    }
    const timer = setTimeout(() => setDrawn(false), 300);
    return () => clearTimeout(timer);
  }, [show]);
  if (!drawn) return null;
  return (
    <div
      inert={!show}
      className={cn(
        className,
        "transition-[opacity,scale] duration-300",
        EASE,
        !shown && "scale-[0.98] opacity-0",
      )}
    >
      {children}
    </div>
  );
}

/** The result's own shape while it is on its way: nothing at first, shapes if it is slow. */
function Waiting() {
  const slow = useSlow();
  return (
    <div
      aria-hidden
      className={cn(
        SURFACE,
        "flex flex-col gap-3 p-[22px] transition-[opacity,scale] duration-300",
        EASE,
        !slow && "scale-[0.98] opacity-0",
      )}
    >
      <Bar className="h-[14px] w-[30%] rounded-[6px]" />
      <Bar className="h-[30px] w-[60%] rounded-[10px]" />
      <Bar className="h-[14px] w-[92%] rounded-[6px]" />
      <Bar className="h-[14px] w-[70%] rounded-[6px]" />
    </div>
  );
}

function Button({
  quiet,
  onClick,
  disabled,
  children,
}: {
  quiet?: boolean;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "cursor-pointer rounded-full px-5 py-2.5 text-[14px] leading-5 font-medium outline-none",
        "transition-[scale,opacity,background-color] duration-200 active:scale-[0.97] disabled:cursor-default disabled:opacity-50",
        "focus-visible:shadow-[0_0_0_3px_rgb(34_166_214/0.22)]",
        quiet
          ? "text-foreground bg-black/[0.06] hover:bg-black/[0.1] dark:bg-white/[0.1] dark:hover:bg-white/[0.16]"
          : "bg-foreground text-background hover:opacity-90",
      )}
    >
      {children}
    </button>
  );
}

type Step =
  | { at: "closed" }
  | { at: "loading" }
  | { at: "failed" }
  | { at: "band"; index: number }
  | { at: "over" };

/**
 * The check: the words of each level, seven of them, to tap the ones they
 * know. One level at a time, no clock, and they can stop whenever. Of the
 * seven one was made up, and which one is not said until they have tapped:
 * the point is to see whether they would say they know a word that is not
 * there. After each level it says how many of the real ones they knew, and
 * whether the level moved.
 */
function Check({
  result,
  onResult,
}: {
  result: MeasureResult;
  onResult: (result: MeasureResult) => void;
}) {
  const [step, setStep] = useState<Step>({ at: "closed" });
  const [leaving, setLeaving] = useState(false);
  const [bands, setBands] = useState<CheckBand[]>([]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  /** What each level of the check said, in the order they were done. */
  const [said, setSaid] = useState<Record<number, string[]>>({});
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  /** Takes what is showing out, changes it, and brings the new one in. */
  const go = (to: Step) => {
    clearTimeout(timer.current);
    setLeaving(true);
    timer.current = setTimeout(() => {
      setStep(to);
      setLeaving(false);
    }, LEAVE_MS);
  };

  const open = async () => {
    go({ at: "loading" });
    const got = await openCheck();
    if (!got.ok || got.value.length === 0) return go({ at: "failed" });
    setBands(got.value);
    setPicked(new Set());
    go({ at: "band", index: 0 });
  };

  const band = step.at === "band" ? bands[step.index] : undefined;
  const done = band && said[step.at === "band" ? step.index : -1];

  const submit = async () => {
    if (!band || step.at !== "band" || sending || done) return;
    setSending(true);
    setFailed(false);
    const taps = band.words.map((word) => ({ id: word.id, known: picked.has(word.id) }));
    const got = await sendCheck(taps);
    setSending(false);
    if (!got.ok) return setFailed(true);

    const outcome = got.value.bands.find((each) => each.band === band.band);
    const lines: string[] = [];
    if (outcome) {
      lines.push(outcomeSentence(outcome));
      if (outcome.invented_tapped) lines.push(INVENTED_SENTENCE);
      lines.push(movedSentence(result.estimate, got.value.result.estimate, outcome));
    }
    setSaid((all) => ({ ...all, [step.index]: lines }));
    onResult(got.value.result);
  };

  const onward = () => {
    if (step.at !== "band") return;
    setPicked(new Set());
    go(step.index + 1 < bands.length ? { at: "band", index: step.index + 1 } : { at: "over" });
  };

  const toggle = (id: string) => {
    if (sending || done) return;
    playSound("option.select");
    setPicked((all) => {
      const next = new Set(all);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  };

  const inside = step.at !== "closed";

  return (
    <div className="flex flex-col items-start gap-3">
      <Part show={!inside}>
        <div className="flex flex-col gap-2">
          <Button quiet onClick={() => void open()}>
            Comprobalo vos
          </Button>
        </div>
      </Part>

      <Part show={inside} className="w-full">
        <div
          aria-busy={step.at === "loading"}
          className={cn(
            "flex w-full flex-col gap-3 transition-[opacity,scale] duration-[180ms]",
            EASE,
            leaving && "scale-[0.98] opacity-0",
          )}
        >
          {step.at === "loading" ? (
            <p role="status" className="text-text-secondary text-[14px] leading-5">
              Buscando las palabras…
            </p>
          ) : null}

          {step.at === "failed" ? (
            <div role="alert" className="flex flex-col items-start gap-3">
              <p className="text-text-secondary text-[14px] leading-5">No pudimos traer las palabras.</p>
              <Button quiet onClick={() => void open()}>
                Reintentar
              </Button>
            </div>
          ) : null}

          {band ? (
            <div className={cn(SURFACE, "flex flex-col gap-4 p-[18px]")}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-foreground text-[15px] leading-5 font-medium">
                  Nivel <span className="tabular-nums">{band.band}</span>
                </p>
                <p className={cn(QUIET_TEXT, "text-[13px] leading-4")}>Tocá las que conocés</p>
              </div>
              <div role="group" aria-label={`Palabras de ${band.band}`} className="flex flex-wrap gap-2">
                {band.words.map((word) => {
                  const on = picked.has(word.id);
                  return (
                    <button
                      key={word.id}
                      type="button"
                      lang="en"
                      aria-pressed={on}
                      disabled={sending || Boolean(done)}
                      onClick={() => toggle(word.id)}
                      className={cn(
                        "cursor-pointer rounded-[12px] border px-3 py-2 text-[15px] leading-5 font-medium outline-none",
                        "transition-[background-color,border-color,scale,opacity] duration-150 active:scale-[0.97] disabled:cursor-default",
                        "focus-visible:shadow-[0_0_0_3px_rgb(34_166_214/0.22)]",
                        on
                          ? cn(BLUE_SOFT, BLUE_TEXT, "border-[#22a6d6]/60")
                          : "text-foreground border-border hover:bg-black/[0.03] dark:hover:bg-white/[0.05]",
                      )}
                    >
                      {word.word}
                    </button>
                  );
                })}
              </div>

              {done ? (
                <div role="status" className="flex flex-col gap-1">
                  {done.map((line) => (
                    <p key={line} className="text-foreground text-[14px] leading-[1.4]">
                      {line}
                    </p>
                  ))}
                </div>
              ) : null}
              {failed ? (
                <p role="alert" className="text-text-secondary text-[13px] leading-4">
                  No pudimos guardar esto. Probá de nuevo.
                </p>
              ) : null}

              <div className="flex items-center gap-2">
                {done ? (
                  <Button onClick={onward}>
                    {step.at === "band" && step.index + 1 < bands.length
                      ? `Seguir con ${bands[step.index + 1]!.band}`
                      : "Terminar"}
                  </Button>
                ) : (
                  <Button onClick={() => void submit()} disabled={sending}>
                    Listo
                  </Button>
                )}
                <Button quiet onClick={() => go({ at: "over" })}>
                  Dejar acá
                </Button>
              </div>
            </div>
          ) : null}

          {step.at === "over" ? (
            <div role="status" className="flex flex-col gap-1">
              {Object.keys(said).length === 0 ? (
                <p className="text-text-secondary text-[14px] leading-5">Está bien, lo dejamos acá.</p>
              ) : (
                Object.entries(said).map(([index, lines]) => (
                  <p key={index} className="text-text-secondary text-[14px] leading-5">
                    {lines[0]}
                  </p>
                ))
              )}
            </div>
          ) : null}
        </div>
      </Part>
    </div>
  );
}
