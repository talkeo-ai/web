"use client";

import { useLocale } from "next-intl";
import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  openInterviewSession,
  type OpenedInterview,
} from "@/app/[locale]/(app)/onboarding/actions";
import { MicNotice } from "@/components/onboarding/mic-notice";
import { Surface } from "@/components/onboarding/surface";
import { VoiceGlow } from "@/components/onboarding/voice-glow";
import { Button } from "@/components/ui/button";
import { voice } from "@/lib/audio/voice";
import type { Locale } from "@/lib/i18n/routing";
import { heardSoFar } from "@/lib/onboarding/conversation";
import { composerAction } from "@/lib/onboarding/outbox";
import { useInterview } from "@/lib/onboarding/use-interview";
import { cn } from "@/lib/utils";

import { ArrowUpIcon } from "./icons/generated/arrow-up-icon";
import { MicIcon } from "./icons/generated/mic-icon";
import { MicrophoneOffIcon } from "./icons/generated/microphone-off-icon";
import { PhoneIcon } from "./icons/generated/phone-icon";
import { VoiceMidIcon } from "./icons/generated/voice-mid-icon";

/**
 * The interview, in the shell: the conversation with Talkeo that follows the
 * questions, by voice through the room or typed.
 *
 * The conversation itself is `useInterview`, the one the first onboarding
 * screen was built on. What is here is where it lives in the shell (one run,
 * held above the voice and the chat layers so changing between them is the
 * same conversation) and how each of the two shows it.
 */

type Run = ReturnType<typeof useInterview>;

const Running = createContext<Run | null>(null);

export const useInterviewRun = () => useContext(Running);

/** The call in flight, so React's second run of the effect joins it. */
const opening = new Map<string, Promise<OpenedInterview>>();

/**
 * Holds the run while `on`. What is under it is handed in already made, so a
 * turn being written re-renders the two places that read the run and not the
 * whole shell.
 */
export function InterviewProvider({
  on,
  children,
}: {
  on: boolean;
  children: ReactNode;
}) {
  const [run, setRun] = useState<Run | null>(null);
  return (
    <Running.Provider value={on ? run : null}>
      {on ? <Opener onRun={setRun} /> : null}
      {children}
    </Running.Provider>
  );
}

const Opener = memo(function Opener({
  onRun,
}: {
  onRun: (run: Run | null) => void;
}) {
  const locale = useLocale() as Locale;
  const [opened, setOpened] = useState<OpenedInterview | null>(null);

  useEffect(() => {
    let current = true;
    const already = opening.get(locale) ?? openInterviewSession(locale);
    opening.set(locale, already);
    void already
      .then((session) => {
        if (current) setOpened(session);
      })
      .finally(() => opening.delete(locale));
    return () => {
      current = false;
    };
  }, [locale]);

  return opened ? <Live opened={opened} onRun={onRun} /> : null;
});

function Live({
  opened,
  onRun,
}: {
  opened: OpenedInterview;
  onRun: (run: Run | null) => void;
}) {
  const run = useInterview(opened);
  useEffect(() => onRun(run));
  useEffect(() => () => onRun(null), [onRun]);
  return null;
}

/** How much of the orb's size Talkeo's voice at its loudest adds. */
const PULSE = 0.16;

/**
 * The orb grows a little with Talkeo's voice and settles back when it stops:
 * the room's in a call, the page's own everywhere else. Written on the
 * element each frame, so the voice never renders anything.
 */
export function OrbPulse({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const run = useInterviewRun();
  const meter = useRef<() => AnalyserNode | null>(() => null);
  useEffect(() => {
    meter.current = run ? run.glow.talkeoMeter : () => voice().meter();
  });
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let level = 0;
    let samples = new Uint8Array(0);
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const node = meter.current();
      let loud = 0;
      if (node) {
        if (samples.length !== node.fftSize) {
          samples = new Uint8Array(node.fftSize);
        }
        node.getByteTimeDomainData(samples);
        let sum = 0;
        for (const sample of samples) sum += ((sample - 128) / 128) ** 2;
        loud = Math.min(1, Math.sqrt(sum / samples.length) * 4.5);
      }
      // Up fast, down slow: it swells on a word and breathes out after it.
      level += (loud - level) * (loud > level ? 0.3 : 0.1);
      if (box.current) {
        box.current.style.scale =
          level < 0.005 ? "" : String(1 + level * PULSE);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div ref={box} className={className}>
      {children}
    </div>
  );
}

const CONTROL =
  "flex size-12 cursor-pointer items-center justify-center rounded-full shadow-[0_5px_5px_-2.5px_rgb(0_0_0/0.03),0_3px_3px_-1.5px_rgb(0_0_0/0.02),0_1px_1px_rgb(0_0_0/0.06)] transition-[background-color,color,scale] duration-200 active:scale-95";

/** The last thing Talkeo said, or what it is saying now. */
function saying(run: Run): string {
  const { turn, thread } = run.conversation;
  if (turn) return turn.text;
  for (let index = thread.length - 1; index >= 0; index--) {
    if (thread[index]!.from === "talkeo") return thread[index]!.text;
  }
  return "";
}

/** Once the last turn has been said, the interview is over and the cards come. */
function useClosing(run: Run | null, onDone: () => void) {
  const closed = Boolean(run?.conversation.closed && run.saidThrough);
  const leave = useRef(() => {});
  useEffect(() => {
    leave.current = () => {
      run?.hangUp();
      onDone();
    };
  });
  useEffect(() => {
    if (!closed) return;
    // A beat after its last word, so the goodbye is not cut by the next screen.
    const wait = setTimeout(() => leave.current(), 900);
    return () => clearTimeout(wait);
  }, [closed]);
}

/**
 * The interview by voice, under the orb: what Talkeo is saying, what it heard,
 * the card it is asking about, and the call's two controls. Before the call
 * there is one thing to do, start talking, and the way to write instead.
 */
export function InterviewVoice({
  shown,
  onWrite,
  onDone,
}: {
  shown: boolean;
  onWrite: () => void;
  onDone: () => void;
}) {
  const run = useInterviewRun();
  useClosing(shown ? run : null, onDone);

  if (!run) {
    return (
      <p className="shell-status mt-6 text-[14px] leading-5 font-[450]">
        Preparando la charla
      </p>
    );
  }

  const words = saying(run);
  const heard = heardSoFar(run.conversation.transcript);
  const card = run.surfaceReady ? run.surface : null;

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col items-center">
      <div className="scroll-quiet flex min-h-0 w-full flex-1 flex-col items-center overflow-y-auto overscroll-contain px-6">
        <p
          aria-live="polite"
          className="text-foreground mt-6 max-w-[400px] text-center text-[17px] leading-[1.45] font-[550] text-balance select-text"
        >
          {words || (
            <span className="shell-status text-[14px] font-[450]">
              Conectando
            </span>
          )}
        </p>
        <p
          className={cn(
            "text-text-secondary mt-3 min-h-5 max-w-[360px] text-center text-[14px] leading-5 transition-opacity duration-200",
            !heard && "opacity-0",
          )}
        >
          {heard}
        </p>
        {card ? (
          <div
            key={`${card.kind}:${card.card ?? ""}`}
            className="mt-4 w-full max-w-[400px] animate-[shell-arrive_340ms_cubic-bezier(0.2,0.8,0,1)_backwards] pb-2"
          >
            <Surface
              surface={card}
              pending={run.outbox.pending.some(
                (edit) => edit.card === card.card,
              )}
              onAnswer={run.answerSurface}
            />
          </div>
        ) : null}
        {run.callNotice ? (
          <MicNotice notice={run.callNotice} className="mt-4 max-w-[400px]" />
        ) : null}
      </div>

      {/* One cell for both: the way in before the call, its controls during. */}
      <div className="grid shrink-0 place-items-center px-6 pt-4 pb-6">
        <div
          inert={run.inCall}
          className={cn(
            "col-start-1 row-start-1 flex w-[min(372px,calc(100vw-56px))] flex-col items-center gap-2 transition-[opacity,scale] duration-250",
            run.inCall && "scale-95 opacity-0",
          )}
        >
          <Button
            type="button"
            size="lg"
            disabled={run.callElsewhere}
            onClick={run.startCall}
            className="w-full"
          >
            <MicIcon size={18} />
            <span>Hablar con Talkeo</span>
          </Button>
          <button
            type="button"
            onClick={onWrite}
            className="text-text-secondary hover:text-foreground h-9 cursor-pointer px-3 text-[14px] font-[550] transition-colors duration-200"
          >
            Prefiero escribir
          </button>
        </div>
        <div
          inert={!run.inCall}
          className={cn(
            "col-start-1 row-start-1 flex items-center gap-11 transition-[opacity,scale] duration-250",
            !run.inCall && "scale-95 opacity-0",
          )}
        >
          <button
            type="button"
            aria-label={
              run.micMuted ? "Activar micrófono" : "Silenciar micrófono"
            }
            aria-pressed={run.micMuted}
            onClick={run.toggleMic}
            className={cn(
              CONTROL,
              run.micMuted
                ? "bg-[#ff8a3e] text-white"
                : "bg-[#e3e3e3] text-[#5c5c5c] hover:bg-[#d8d8d8] dark:bg-white/10 dark:text-[#dcdcdc] dark:hover:bg-white/15",
            )}
          >
            <span className="relative size-5">
              <MicIcon
                size={20}
                className={cn(
                  "absolute inset-0 transition-opacity duration-200",
                  run.micMuted && "opacity-0",
                )}
              />
              <MicrophoneOffIcon
                size={20}
                className={cn(
                  "absolute inset-0 transition-opacity duration-200",
                  !run.micMuted && "opacity-0",
                )}
              />
            </span>
          </button>
          <button
            type="button"
            aria-label="Cortar"
            onClick={run.hangUp}
            className={cn(
              CONTROL,
              "bg-[#e0241b] text-white hover:bg-[#c81e16]",
            )}
          >
            <PhoneIcon size={20} className="rotate-[135deg]" />
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * The same interview, written: the thread, the card being asked about, and the
 * field. A call can go on under it; the field's row carries its controls.
 */
export function InterviewChat({
  shown,
  onDone,
  glowColor,
}: {
  shown: boolean;
  onDone: () => void;
  glowColor?: [number, number, number, number];
}) {
  const run = useInterviewRun();
  useClosing(shown ? run : null, onDone);
  const [text, setText] = useState("");
  const foot = useRef<HTMLDivElement>(null);
  const said = run?.conversation.thread.length ?? 0;
  const live = run?.conversation.turn?.text ?? "";
  useEffect(() => {
    foot.current?.scrollIntoView({ block: "end" });
  }, [said, live]);

  const send = useCallback(() => {
    const words = text.trim();
    if (!words || !run || run.conversation.answering) return;
    run.say(words);
    setText("");
  }, [run, text]);

  if (!run) return null;
  const { conversation } = run;
  const action = composerAction({ text, inCall: run.inCall });
  const card = run.surfaceReady ? run.surface : null;

  return (
    <div className="flex w-full max-w-[640px] flex-1 flex-col pt-20 pb-4">
      <div className="scroll-quiet flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pb-4">
        {conversation.thread.map((entry) => (
          <p
            key={entry.id}
            className={cn(
              "text-foreground max-w-[80%] animate-[message-in_320ms_var(--ease-entrance)_both] text-[14px] leading-[1.5] whitespace-pre-wrap select-text",
              entry.from === "you"
                ? "bg-surface-secondary self-end rounded-2xl rounded-br-md px-3.5 py-2"
                : "self-start py-1",
            )}
          >
            {entry.text}
          </p>
        ))}
        {live ? (
          <p className="text-foreground max-w-[80%] self-start py-1 text-[14px] leading-[1.5] whitespace-pre-wrap select-text">
            {live}
          </p>
        ) : null}
        {card ? (
          <div
            key={`${card.kind}:${card.card ?? ""}`}
            className="w-full max-w-[400px] animate-[shell-arrive_340ms_cubic-bezier(0.2,0.8,0,1)_backwards]"
          >
            <Surface
              surface={card}
              pending={run.outbox.pending.some(
                (edit) => edit.card === card.card,
              )}
              onAnswer={run.answerSurface}
            />
          </div>
        ) : null}
        <div ref={foot} />
      </div>

      {run.callNotice ? (
        <MicNotice notice={run.callNotice} className="mb-2" />
      ) : null}
      <div className="relative" data-rides-keyboard>
        <VoiceGlow {...run.glow} shown={shown && run.glow.shown} talkeoColor={glowColor} />
        <div className="border-border bg-background hover:border-border-strong relative z-10 flex flex-col gap-2 rounded-2xl border p-2 pt-3 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.12),0_1px_2px_rgb(0_0_0/0.04)] transition-[border-color,box-shadow] duration-200 focus-within:border-[#22a6d6]/70 focus-within:shadow-[0_0_0_3px_rgb(34_166_214/0.16)] dark:focus-within:shadow-[0_0_0_3px_rgb(34_166_214/0.24)]">
          <textarea
            rows={2}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") return event.currentTarget.blur();
              if (event.key !== "Enter" || event.shiftKey) return;
              event.preventDefault();
              send();
            }}
            placeholder="Escribile a Talkeo"
            className="text-foreground placeholder:text-text-secondary field-sizing-content max-h-40 min-h-[42px] w-full resize-none bg-transparent px-2 text-[14px] leading-[1.5] outline-none select-text max-sm:text-[16px]"
          />
          <div className="flex items-center justify-between">
            <span className="flex size-9 items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="" className="size-7 rounded-full" />
            </span>
            <div className="ml-1 grid">
              <div
                inert={!run.inCall || action === "send"}
                className={cn(
                  "col-start-1 row-start-1 flex items-center gap-1 transition-[opacity,scale] duration-250",
                  (!run.inCall || action === "send") && "scale-90 opacity-0",
                )}
              >
                <button
                  type="button"
                  aria-label={
                    run.micMuted ? "Activar micrófono" : "Silenciar micrófono"
                  }
                  aria-pressed={run.micMuted}
                  onClick={run.toggleMic}
                  className={cn(
                    "flex size-9 cursor-pointer items-center justify-center rounded-full transition-[background-color,color,scale] duration-200 active:scale-95",
                    run.micMuted
                      ? "bg-[#ff8a3e] text-white"
                      : "bg-black/[0.05] text-[#5c5c5c] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:text-[#dcdcdc] dark:hover:bg-white/[0.12]",
                  )}
                >
                  {run.micMuted ? <MicrophoneOffIcon /> : <MicIcon />}
                </button>
                <button
                  type="button"
                  aria-label="Cortar"
                  onClick={run.hangUp}
                  className="flex size-9 cursor-pointer items-center justify-center rounded-full bg-[#e0241b] text-white transition-[background-color,scale] duration-200 hover:bg-[#c81e16] active:scale-95"
                >
                  <PhoneIcon className="rotate-[135deg]" />
                </button>
              </div>
              <button
                type="button"
                aria-label="Llamar"
                title="Llamar"
                disabled={run.callElsewhere}
                onClick={run.startCall}
                inert={run.inCall || action === "send"}
                className={cn(
                  "bg-foreground text-background col-start-1 row-start-1 flex size-9 cursor-pointer items-center justify-center justify-self-end rounded-full transition-[opacity,scale] duration-200 hover:opacity-90 active:scale-95",
                  (run.inCall || action === "send") && "scale-75 opacity-0",
                )}
              >
                <VoiceMidIcon />
              </button>
              <button
                type="button"
                aria-label="Enviar"
                title="Enviar"
                onClick={send}
                inert={action !== "send"}
                className={cn(
                  "bg-foreground text-background col-start-1 row-start-1 flex size-9 cursor-pointer items-center justify-center justify-self-end rounded-full transition-[opacity,scale] duration-200 hover:opacity-90 active:scale-95",
                  action !== "send" && "scale-75 opacity-0",
                )}
              >
                <ArrowUpIcon />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
