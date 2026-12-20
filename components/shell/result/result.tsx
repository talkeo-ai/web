"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { Button as Cta } from "@/components/ui/button";
import type { LevelCardsResult, MeasureResult } from "@/core/contracts";
import { hush, sayMeasure, speaking } from "@/lib/audio/say";
import { ownCard, spokenLines } from "@/lib/measure/result";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils";

import { ArrowRightIcon } from "../icons/generated/arrow-right-icon";
import { peekBoth, takeBoth, takeLevels, takeResult, type Both } from "./fetch";
import { Levels, LevelsWaiting } from "./levels";

const EASE = "ease-[cubic-bezier(0.2,0.8,0,1)]";
/** How long they are still, with nothing being said, before the voice says the way on. */
const INVITE_AFTER_MS = 3_000;

type Load =
  | { state: "loading" }
  | { state: "ready"; result: MeasureResult; levels: LevelCardsResult }
  | { state: "failed" };

/**
 * What the measurement found, once the cards are over: the level, shown as a
 * card per level (`Levels`), and the voice saying it in two short lines
 * (Joaquin, 17/dic). It is the last screen there is for now: the interview
 * moved in front of the cards (19/dic) and what follows the result, signing
 * up, is not built. With no `onDone` there is no way on and none is offered.
 *
 * The screen is as tall as the space it is given and no taller, so nothing
 * here scrolls on a screen with room for it; only one too short for the card
 * does.
 */
export function Result({ active, onDone }: { active: boolean; onDone?: () => void }) {
  // The cards hand over once the result has come, so it opens with its level
  // and has no waiting of its own to show and take away. Looked at and not
  // taken here: this runs more than once.
  const [load, setLoad] = useState<Load>(() => {
    const here = peekBoth();
    return here ? read(here) : { state: "loading" };
  });
  const [heard, setHeard] = useState<{ result: MeasureResult; share: number | null } | null>(() =>
    load.state === "ready" ? said(load) : null,
  );
  // Opened on what had come: nothing to ask for, and it is taken so the next
  // visit asks again.
  const started = useRef(load.state !== "loading");
  useEffect(() => void takeBoth(), []);

  const ask = useCallback(() => {
    setLoad({ state: "loading" });
    void Promise.all([takeResult(), takeLevels()]).then(([result, levels]) => {
      const next = read({ result, levels });
      if (next.state === "ready") setHeard((first) => first ?? said(next));
      setLoad(next);
    });
  }, []);

  useEffect(() => {
    if (!active || started.current) return;
    started.current = true;
    ask();
  }, [active, ask]);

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

  // The way on is said once, when the level has been said and they have been
  // still for a while: somebody going through the cards is not talked over,
  // and somebody who stopped is told what comes next.
  useEffect(() => {
    if (!active || !heard || !onDone) return;
    let still = performance.now();
    const moved = () => void (still = performance.now());
    const events = ["pointerdown", "keydown", "wheel", "touchmove"] as const;
    for (const event of events) window.addEventListener(event, moved, { passive: true });
    const watch = setInterval(() => {
      if (speaking()) still = performance.now();
      if (performance.now() - still < INVITE_AFTER_MS) return;
      clearInterval(watch);
      void sayMeasure("invite", { after: true });
    }, 400);
    return () => {
      clearInterval(watch);
      for (const event of events) window.removeEventListener(event, moved);
    };
  }, [active, heard, onDone]);

  const next = () => {
    hush("measure");
    playSound("question.next");
    onDone?.();
  };

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      <div
        data-slot="result-scroll"
        className="min-h-0 flex-1 overflow-x-clip overflow-y-auto overscroll-contain [scrollbar-width:none]"
      >
        <div
          aria-busy={load.state === "loading"}
          className="relative mx-auto flex h-full w-full flex-col pt-3 pb-1"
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
          ) : null}
        </div>
      </div>

      {/* The way on is the screen's one call: the app's own primary button, as
          wide as the card above it, saying what comes. Nothing beside it: a
          line saying what the interview is for was one more thing to read. */}
      <div className="short:pt-2 shrink-0 px-6 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {onDone ? (
          <div className="mx-auto flex w-[min(372px,calc(100vw-56px))] flex-col items-center">
            {/* Alive only once there is a level to go on from (`globals.css`). */}
            <div className="result-cta w-full" data-alive={load.state === "ready"}>
              <Cta type="button" size="lg" onClick={next} className="w-full overflow-hidden">
                <span aria-hidden className="result-cta-sheen" />
                <span className="relative">Continuar</span>
                <ArrowRightIcon className="result-cta-arrow" />
              </Cta>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/**
 * What came, as what the screen shows. The cards are the result: a run with
 * none (they did not come, or it was measured before there were any) has
 * nothing to show, and says so. There is no other screen for a level
 * (Joaquin, 17/dic).
 */
function read({ result, levels }: Both): Load {
  if (!result.ok || !levels.ok || levels.value.cards.length === 0) return { state: "failed" };
  return { state: "ready", result: result.value, levels: levels.value };
}

/** What the voice says of it. The share is the one of their own level, as the screen's. */
function said(ready: Extract<Load, { state: "ready" }>) {
  const own = ownCard(ready.levels.cards, ready.levels.estimate);
  return { result: ready.result, share: own?.share ?? null };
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
