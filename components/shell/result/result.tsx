"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { Button as Cta } from "@/components/ui/button";
import type { LevelCardsResult, MeasureResult } from "@/core/contracts";
import { hush, sayMeasure } from "@/lib/audio/say";
import { LEVEL_NAME, ownCard, spokenLines, type Level } from "@/lib/measure/result";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils";

import { ArrowRightIcon } from "../icons/generated/arrow-right-icon";
import { BLUE_SOFT, BLUE_TEXT, SURFACE } from "../measure/look";
import { takeLevels, takeResult } from "./fetch";
import { Levels, LevelsWaiting } from "./levels";

const EASE = "ease-[cubic-bezier(0.2,0.8,0,1)]";

type Load =
  | { state: "loading" }
  | { state: "ready"; result: MeasureResult; levels: LevelCardsResult | null }
  | { state: "failed" };

/**
 * What the measurement found, once the cards are over: the level, shown as a
 * card per level (`Levels`), and the voice saying it in two short lines
 * (Joaquin, 17/dic). The way on, to the interview, is there from the first
 * moment.
 *
 * The screen is as tall as the space it is given and no taller, so nothing
 * here scrolls on a screen with room for it; only one too short for the card
 * does.
 */
export function Result({ active, onDone }: { active: boolean; onDone: () => void }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [heard, setHeard] = useState<{ result: MeasureResult; share: number | null } | null>(null);
  const started = useRef(false);

  const ask = useCallback(() => {
    setLoad({ state: "loading" });
    void Promise.all([takeResult(), takeLevels()]).then(([got, cards]) => {
      // No cards (a run measured the old way, or they did not come) is still a
      // result: the level alone.
      const levels = cards.ok && cards.value.cards.length > 0 ? cards.value : null;
      // The share the voice says is the one of their own level, as the screen's.
      const own = levels ? ownCard(levels.cards, levels.estimate) : undefined;
      if (got.ok) setHeard((first) => first ?? { result: got.value, share: own?.share ?? null });
      setLoad(got.ok ? { state: "ready", result: got.value, levels } : { state: "failed" });
    });
  }, []);

  useEffect(() => {
    if (!active || started.current) return;
    started.current = true;
    ask();
  }, [active, ask]);

  const result = load.state === "ready" ? load.result : null;
  const levels = load.state === "ready" ? load.levels : null;
  const spoken = useRef(false);
  useEffect(() => {
    if (!active || !heard || spoken.current) return;
    spoken.current = true;
    spokenLines(heard.result, heard.share).forEach((line, order) => void sayMeasure(line, { after: order > 0 }));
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
        className="min-h-0 flex-1 overflow-x-clip overflow-y-auto overscroll-contain [scrollbar-width:none]"
      >
        <div
          aria-busy={load.state === "loading"}
          className={cn(
            "relative mx-auto flex h-full w-full flex-col pt-3 pb-1",
            !levels && result && "max-w-[420px] px-6 pt-5",
          )}
        >
          <Part show={load.state === "loading"} className="absolute inset-x-0 top-3 bottom-1">
            <Waiting />
          </Part>
          <Part show={load.state === "failed"} className="absolute inset-x-6 top-5 mx-auto max-w-[420px]">
            <div role="alert" className="flex flex-col items-center gap-4 pt-10 text-center">
              <p className="text-text-secondary max-w-[260px] text-[15px] leading-[1.4]">
                No pudimos traer tu resultado.
              </p>
              <Button quiet onClick={ask}>
                Reintentar
              </Button>
            </div>
          </Part>
          {levels ? (
            <Enter at={0} className="min-h-0 flex-1">
              <Levels data={levels} />
            </Enter>
          ) : result ? (
            <Found result={result} />
          ) : null}
        </div>
      </div>

      {/* The way on is the screen's one call: the app's own primary button, as
          wide as the card above it, saying what comes and what it is for. */}
      <div className="short:pt-2 shrink-0 px-6 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex w-[min(372px,calc(100vw-56px))] flex-col items-center gap-2.5">
          <p className="text-text-secondary short:hidden text-center text-[13px] leading-4">
            Una charla corta para armar tu primera clase
          </p>
          <Cta type="button" size="lg" onClick={next} className="w-full">
            Empezar la entrevista
            <ArrowRightIcon />
          </Cta>
        </div>
      </div>
    </div>
  );
}

function Found({ result }: { result: MeasureResult }) {
  const level = (result.estimate ?? "A0") as Level;

  return (
    <Enter at={0}>
      <div className={cn(SURFACE, "flex flex-col gap-3 p-[22px]")}>
        <p className="text-text-secondary text-[13px] leading-4 font-medium">Tu nivel</p>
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
      </div>
    </Enter>
  );
}

/** What is set in place as the screen arrives: opacity and scale, a beat after the one before. */
function Enter({
  at,
  className,
  children,
}: {
  at: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={className}
      style={{ animation: `result-in 380ms var(--ease-entrance) ${at}ms backwards` }}
    >
      {children}
    </div>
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

/**
 * The wait for the level, carried on from the end of the cards, where it
 * began: there from the first moment, so the one screen hands it to the other.
 */
function Waiting() {
  return (
    <div className="h-full">
      <LevelsWaiting />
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
