"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import type { MeasureResult } from "@/core/contracts";
import { hush, sayMeasure } from "@/lib/audio/say";
import { LEVEL_NAME, spokenLines, type Level } from "@/lib/measure/result";
import { playSound } from "@/lib/sound";
import { cn } from "@/lib/utils";

import { BLUE_SOFT, BLUE_TEXT, SURFACE } from "../measure/look";
import { Bar, useSlow } from "../measure/shimmer";
import { takeResult } from "./fetch";

const EASE = "ease-[cubic-bezier(0.2,0.8,0,1)]";

type Load = { state: "loading" } | { state: "ready"; result: MeasureResult } | { state: "failed" };

/**
 * What the measurement found, once the cards are over: the level, and the
 * voice saying it in one line (Joaquin, 17/dic). "Seguir" is there from the
 * first moment.
 */
export function Result({ active, onDone }: { active: boolean; onDone: () => void }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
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
          {result ? <Found result={result} /> : null}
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
