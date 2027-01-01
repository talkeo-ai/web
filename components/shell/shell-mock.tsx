"use client";

import {
  ViewTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";

import { PlusIcon } from "./icons/generated/plus-icon";
import { MicIcon } from "./icons/generated/mic-icon";
import { MicrophoneOffIcon } from "./icons/generated/microphone-off-icon";
import { PhoneIcon } from "./icons/generated/phone-icon";

import { OrbWidget } from "@/components/landing/orb-widget";
import { VoiceGlow } from "@/components/onboarding/voice-glow";
import { hush } from "@/lib/audio/say";
import { voice } from "@/lib/audio/voice";
import { followKeyboard } from "@/lib/keyboard";
import { composerAction } from "@/lib/onboarding/outbox";
import { cardsNearEnd, questionsAt } from "@/lib/onboarding/dev-jump";
import type { Progress as Asked } from "@/lib/onboarding/progress";
import {
  setVoiceMuted,
  subscribeVoiceMuted,
  voiceMuted,
} from "@/lib/audio/voice-muted";

import {
  keptRun,
  type KeptRun,
} from "@/app/[locale]/(app)/onboarding/measure-actions";
import { devStatus } from "@/app/[locale]/(app)/onboarding/profiles-actions";
import type { DevMode } from "@/app/[locale]/(app)/onboarding/session";
import { Conversation, type CallControl } from "./conversation";
import { DevBar, type Jump, type Stage } from "./dev-bar";
import { Measure, type MeasureFrom } from "./measure/measure";
import { Questions } from "./questions";
import { Result } from "./result/result";
import {
  QUESTIONS,
  answered,
  cleanName,
  type Answers,
} from "@/lib/onboarding/questions";

import { ArrowRightIcon } from "./icons/generated/arrow-right-icon";
import { ArrowUpIcon } from "./icons/generated/arrow-up-icon";
import { CrossIcon } from "./icons/generated/cross-icon";
import { orbVoice, setOrbVoice } from "@/lib/audio/orb-voice";
import { cn } from "@/lib/utils";

/**
 * The onboarding screen's mockup (#120, round 2): one white panel, the whole
 * window, with the orb at the top of it. Everything in it is placeholder.
 *
 * It arrives through a view transition from the landing (see `globals.css`):
 * the panel and the orb are what that transition moves.
 */

const EASE = "ease-[cubic-bezier(0.2,0.8,0,1)]";

/**
 * Frosted glass, the way iOS draws what floats over content: a nearly solid
 * fill that blurs what passes behind it, a border that reads on white, a
 * bright hairline on top and a soft drop under it. Mostly see-through it
 * lost its edge on the white panel (Joaquin, 20/dic).
 */
const GLASS =
  "bg-white/85 backdrop-blur-xl backdrop-saturate-150 border border-black/[0.09] shadow-[inset_0_1px_0_rgb(255_255_255/0.9),0_8px_24px_-10px_rgb(0_0_0/0.18),0_1px_2px_rgb(0_0_0/0.06)] dark:bg-[#262626]/85 dark:border-white/[0.12] dark:shadow-[inset_0_1px_0_rgb(255_255_255/0.08),0_8px_24px_-10px_rgb(0_0_0/0.6)]";

export function ShellMock() {
  // The screen opens on the tapped questions, becomes the call when the last
  // one is answered, the word cards when the call is hung up, and the result
  // when the last card is. All of them sit under the same orb.
  const [stage, setStage] = useState<Stage>("questions");
  // Counted up by every jump made with the development switch, so the stage
  // jumped to starts over instead of showing how it was left.
  const [visit, setVisit] = useState(0);
  const [step, setStep] = useState(0);
  const [cards, setCards] = useState({ answered: 0, of: 1 });
  const onCards = useCallback(
    (answered: number, of: number) => setCards({ answered, of }),
    [],
  );
  const asking = stage === "questions";
  const measuring = stage === "measure";
  const resulting = stage === "result";
  // Before the call there is only a voice to turn off, and its glow.
  const before = stage !== "call";
  const [muted, setMuted] = useState(false);
  // One way to show the call stage, the conversation with Talkeo: a call goes
  // on inside it, and the stages around it are the voice screen under the orb.
  const mode: Mode = stage === "call" ? "chat" : "voice";
  const [inCall, setInCall] = useState(false);
  // The real conversation's call, reached from the controls in the corner. In
  // the preview there is none and the call is only drawn.
  const call = useRef<CallControl | null>(null);
  const onCall = useCallback((live: boolean, control: CallControl) => {
    call.current = control;
    setInCall(live);
  }, []);
  // Hanging up ends the call and the conversation carries on in writing, on
  // the same thread. Skipping is what leaves for the cards.
  const hangUp = () => {
    call.current?.hangUp();
    setInCall(false);
    setMuted(false);
  };
  const skip = () => {
    hangUp();
    setStage("measure");
  };
  // The conversation opens in writing: Talkeo says its first line, and the
  // call starts once they turn the microphone on.
  const toCall = () => setStage("call");
  // From the button itself: the microphone's prompt has to answer a press.
  const startCall = () => {
    if (call.current) call.current.start();
    else setInCall(true);
  };

  const [cardsFrom, setCardsFrom] = useState<MeasureFrom>();
  // What the questions got, held for the run the cards open: the service has
  // it once the run exists.
  const [questions, setQuestions] = useState<Answers>();
  const measureFrom = useMemo(
    () => ({ ...cardsFrom, questions }),
    [cardsFrom, questions],
  );
  // Where the questions open, and whether that is already what the run holds.
  // Left undefined, they open on what the device remembers.
  const [questionsFrom, setQuestionsFrom] = useState<Asked | null>();
  const [questionsKept, setQuestionsKept] = useState(false);
  // Nothing under the orb is drawn until the run has said where it was left,
  // so a person coming back is never shown the first question on the way to
  // their result.
  const [ready, setReady] = useState(false);

  const drawFrom = useCallback((kept: KeptRun | null) => {
    hush();
    setVisit((value) => value + 1);
    setMuted(false);
    setInCall(false);
    setCardsFrom(undefined);
    if (!kept) {
      setQuestionsFrom(undefined);
      setQuestionsKept(false);
      setQuestions(undefined);
      setStage("questions");
    } else {
      setQuestions(kept.answers);
      // Whatever the stage, the questions under it hold what the run holds,
      // so they have nothing of their own to save over it.
      setQuestionsFrom(resumeAt(kept.answers));
      setQuestionsKept(true);
      if (kept.measure === "done") setStage("result");
      else if (kept.measure === "in_progress") {
        setCardsFrom({});
        setStage("measure");
      } else setStage("questions");
    }
    setReady(true);
  }, []);
  const resume = useCallback(() => void readKept().then(drawFrom), [drawFrom]);

  // Development only: the preview, where the screens are drawn from sample
  // data, and the held run, drawn from the service and never written. Nothing
  // is kept in either. A production build never leaves "real".
  const [devMode, setDevMode] = useState<DevMode>("real");

  /** A jump made from the development bar, which has already asked what it had to. */
  const jump = useCallback(async (to: Jump) => {
    // Only the real places read the run: where it left the stage, and what
    // the cards that start over are given.
    const real = to.at === "run" || to.at === "start";
    const kept = real && to.stage !== "call" ? await readKept() : null;
    hush();
    if (to.stage === "questions") {
      if (to.at === "run") {
        setQuestionsFrom(kept ? resumeAt(kept.answers) : undefined);
        setQuestionsKept(kept !== null);
      } else {
        // Over again opens on nothing, and what is answered from there on
        // replaces what the run held. The preview's places open on stand-ins.
        setQuestionsFrom(
          to.at === "start" ? null : questionsAt(SAMPLE_STEP[to.at]),
        );
        setQuestionsKept(true);
      }
    } else if (kept) {
      // The questions stay mounted under every stage: they hold what the run
      // holds, so they have nothing of their own to save over it.
      setQuestionsFrom(resumeAt(kept.answers));
      setQuestionsKept(true);
    }
    if (kept) setQuestions(kept.answers);
    setCardsFrom(
      to.stage !== "measure"
        ? undefined
        : to.at === "run"
          ? {}
          : to.at === "start"
            ? { fresh: true }
            : to.at === "end"
              ? { answers: cardsNearEnd() }
              : to.at === "word"
                ? { local: true }
                : { sample: to.at },
    );
    setVisit((value) => value + 1);
    setStage(to.stage);
    setMuted(false);
    call.current?.hangUp();
    setInCall(false);
    setReady(true);
  }, []);

  const changeDevMode = useCallback(
    (to: DevMode) => {
      setDevMode(to);
      if (to === "preview") void jump({ stage: "questions", at: "name" });
      else resume();
    },
    [jump, resume],
  );

  useEffect(() => {
    let current = true;
    void Promise.all([
      DEVELOPMENT ? devStatus().catch(() => null) : null,
      readKept(),
    ]).then(([status, kept]) => {
      if (!current) return;
      // With a service and the preview on, the screen opens on the preview;
      // with no service the page already keeps nothing, as it always did.
      if (status?.service) setDevMode(status.mode);
      if (status?.service && status.mode === "preview") {
        void jump({ stage: "questions", at: "name" });
      } else drawFrom(kept);
    });
    return () => {
      current = false;
    };
  }, [drawFrom, jump]);

  const shell = useRef<HTMLDivElement>(null);
  useEffect(() => followKeyboard(shell.current!), []);

  return (
    <div
      ref={shell}
      data-slot="shell"
      // An app's screen, not a page of text: nothing on it is selected by a
      // long press or a drag, and a tap leaves no grey flash. What is typed
      // or was written by somebody says so itself (`select-text`).
      className="relative flex h-dvh overflow-hidden select-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] text-[13px] leading-5 [--foreground:#303030] [--text-secondary:#616161] dark:[--foreground:#e3e3e3] dark:[--text-secondary:#a6a6a6]"
    >
      <ViewTransition enter="shell-panel" default="none">
        {/* Clipped, not hidden: a hidden box can still be scrolled by a focus
            or a scroll-into-view, and the glows reach past its sides, so one
            of those slid the whole panel sideways. A clipped one cannot be
            scrolled at all. */}
        <main className="bg-background relative min-w-0 flex-1 overflow-clip">
          {/* The screen is set after the orb, not before it: the orb takes
              460ms from the landing, and each piece comes into focus behind
              it, the line under the orb first, then the top row, then the
              call's controls. `backwards` and not `both`, so nothing of the
              animation (its filter, its translate) is left on the element
              once it has arrived. The wrapper is the panel's own box, so
              what is placed against the panel inside it stays where it was. */}
          {/* The voice shows in the two lower corners, behind everything else
              on the screen: one glow each, half the panel wide, laid across
              its corner at a slant so the light comes in from the side and
              from below at once. Each anchor has the middle of its top edge
              on the corner and turns about that point, and its height is how
              far out of the screen the light sits: about half of it is cut
              by the corner. Set by eye, not worked out (Joaquin, 2/dic). */}
          {[false, true].map((mirrored) => (
            // The right one is the left one seen in a mirror, not a second
            // one turned the other way: turned, the same end of the voice was
            // up the side on the left and along the foot on the right.
            <div
              key={String(mirrored)}
              data-rides-keyboard
              className={cn(
                "pointer-events-none absolute inset-0",
                mirrored && "-scale-x-100",
              )}
            >
              <div className="absolute top-full -left-[40%] aspect-[10/1] w-4/5 origin-top rotate-[40deg]">
                <TalkeoCornerGlow />
              </div>
            </div>
          ))}
          <div className="pointer-events-none absolute inset-0 animate-[shell-arrive_380ms_cubic-bezier(0.2,0.8,0,1)_280ms_backwards] *:pointer-events-auto">
            {/* It never opens on zero: the first question already counts as
                being on the way, and every answer moves it. */}
            <Progress
              compact={!before}
              done={asking ? (step === 0 ? 1 : 2) : stage === "call" ? 2 : 3}
              part={
                asking
                  ? step === 0
                    ? 0
                    : (step - 1) / 6
                  : stage === "call"
                    ? 1
                    : measuring
                      ? cards.answered / cards.of
                      : 1
              }
              percent={
                asking
                  ? 5 + step * 5
                  : stage === "call"
                    ? 38
                    : measuring
                      ? 40 + Math.round((cards.answered / cards.of) * 30)
                      : 70
              }
            />
            {/* The top right: the voice on every stage, and in the
                conversation, to its right, skip (which opens the cards the
                way hanging up does) and the call button when no call is on.
                What only the conversation has folds its width away, so the
                voice keeps the corner before it. All 42px, the progress
                pill's height, so the row reads as one line. */}
            <div className="absolute top-4 right-4 z-10 flex items-center">
              <SoundToggle glass={!before} />
              <div
                inert={before}
                className={cn(
                  "grid transition-[grid-template-columns,opacity,scale] duration-300",
                  EASE,
                  before ? "grid-cols-[0fr] scale-90 opacity-0" : "grid-cols-[1fr]",
                )}
              >
                <div className="flex min-w-0 items-center pl-2">
                  <button
                    type="button"
                    onClick={skip}
                    className={`text-foreground flex h-[42px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full pr-3.5 pl-4 text-[14px] font-[500] transition-[scale] duration-200 active:scale-95 ${GLASS}`}
                  >
                    Saltar
                    <ArrowRightIcon size={16} />
                  </button>
                </div>
              </div>
            </div>
            {DEVELOPMENT ? (
              // In line with the progress pill above it. The framework's own
              // badge is sent to the other corner in `next.config.ts`.
              <div className="absolute bottom-4 left-4 z-30">
                <DevBar
                  stage={stage}
                  mode={devMode}
                  onMode={changeDevMode}
                  onJump={(to) => void jump(to)}
                  onResume={resume}
                />
              </div>
            ) : null}
          </div>

          {/* The orb and the stages under it. The orb stays on every stage: in
              the conversation it rises to the top and wears Talkeo's name,
              and the conversation is the layer over this one. */}
          <div
            inert={mode !== "voice"}
            className={cn(
              "absolute inset-0 flex flex-col items-center",
              mode !== "voice" && "pointer-events-none",
            )}
          >
            {/* In one place on every stage, high: the questions used to hold it
              lower than the cards and the result do, and on a laptop the
              longest list of options then ran under the way on and scrolled
              (Joaquin, 17/dic). */}
            <div
              className={cn(
                "relative flex shrink-0 flex-col items-center transition-[margin-top] duration-500",
                EASE,
                // On a phone the progress pill reaches under the orb's place,
                // so the orb never rises past the pill's foot there.
                before
                  ? "mt-[clamp(20px,6.5dvh,72px)] max-sm:mt-[clamp(66px,9dvh,84px)]"
                  : // Its top on the line of the progress pill and the call
                    // button, the same 16px from the edge on every size.
                    "mt-4",
              )}
            >
              <ViewTransition
                name="talkeo-orb"
                share="shell-orb"
                default="none"
              >
                <div className="relative z-10">
                  <OrbBreath>
                    <div className="bg-surface-secondary border-border shadow-raised size-14 overflow-hidden rounded-full border">
                      <div className="relative h-full w-full">
                        <OrbWidget />
                      </div>
                    </div>
                  </OrbBreath>
                </div>
              </ViewTransition>
              {/* Who the conversation is with, over the orb's foot. Placed off
                  the flow so the stages before it keep the orb where it was. */}
              <p
                aria-hidden={before}
                className={cn(
                  `text-foreground absolute top-full left-1/2 -mt-0.5 -translate-x-1/2 rounded-full px-4 py-1 text-[15px] font-semibold whitespace-nowrap transition-[opacity,scale] duration-300 ${GLASS}`,
                  EASE,
                  before && "scale-90 opacity-0",
                )}
              >
                Talkeo
              </p>
            </div>

            {/* What is under the orb: the questions first, then the call. Two
              layers of the same space, both mounted, so one gives way to the
              other without the orb noticing. */}
            <div className="relative min-h-0 w-full flex-1">
              <div
                inert={!asking}
                className={cn(
                  "absolute inset-0 flex animate-[shell-arrive_380ms_cubic-bezier(0.2,0.8,0,1)_220ms_backwards] flex-col items-center transition-[opacity,scale] duration-300",
                  EASE,
                  !asking && "pointer-events-none scale-[0.98] opacity-0",
                )}
              >
                {ready ? (
                  <Questions
                    key={visit}
                    from={questionsFrom}
                    kept={questionsKept}
                    preview={devMode !== "real"}
                    active={asking && mode === "voice"}
                    onStep={setStep}
                    onDone={(answers) => {
                      setQuestions(answers);
                      toCall();
                    }}
                  />
                ) : null}
              </div>

              {/* The cards exist from the moment the questions hand over, so the
              first word is timed from when it is seen, and they stay through
              their own way out. */}
              <div
                inert={!measuring}
                className={cn(
                  "absolute inset-0 flex flex-col items-center transition-[opacity,scale] duration-300",
                  EASE,
                  measuring
                    ? "delay-150"
                    : "pointer-events-none scale-[0.98] opacity-0",
                )}
              >
                {asking || stage === "call" || !ready ? null : (
                  <Measure
                    key={visit}
                    from={measureFrom}
                    active={measuring && mode === "voice"}
                    onProgress={onCards}
                    onDone={() => setStage("result")}
                  />
                )}
              </div>

              {/* What the cards found. It exists from the moment they end and
              stays through its own way out. */}
              <div
                inert={!resulting}
                className={cn(
                  "absolute inset-0 flex flex-col items-center transition-[opacity,scale] duration-300",
                  EASE,
                  resulting
                    ? "delay-150"
                    : "pointer-events-none scale-[0.98] opacity-0",
                )}
              >
                {resulting ? (
                  <Result
                    key={visit}
                    active={resulting && mode === "voice"}
                    onDone={() => {}}
                  />
                ) : null}
              </div>
            </div>
          </div>

          <div
            inert={mode !== "chat"}
            className={cn(
              "absolute inset-0 flex flex-col items-center px-6 transition-[opacity,translate] duration-300",
              EASE,
              mode !== "chat" && "pointer-events-none translate-y-2 opacity-0",
            )}
          >
            {/* The Core's conversation, mounted only on its stage, so nobody
                gets a session or a socket before they reach it. The preview
                has it too, on a throwaway run; only the held run, which is
                never written, draws the view with nobody answering. */}
            {devMode !== "held" ? (
              stage === "call" ? (
                <Conversation
                  key={devMode === "preview" ? visit : "real"}
                  fresh={devMode === "preview"}
                  shown={mode === "chat"}
                  onCall={onCall}
                  view={(given) => (
                    <ChatView
                      shown={mode === "chat"}
                      inCall={inCall}
                      muted={muted}
                      onMute={() => setMuted((value) => !value)}
                      onHangUp={hangUp}
                      onStartCall={startCall}
                      {...given}
                    />
                  )}
                />
              ) : null
            ) : (
              <ChatMock
                name={cleanName(questions?.name)}
                shown={mode === "chat"}
                inCall={inCall}
                muted={muted}
                onMute={() => setMuted((value) => !value)}
                onHangUp={hangUp}
                onStartCall={startCall}
              />
            )}
          </div>
        </main>
      </ViewTransition>
    </div>
  );
}

/** How long a reload waits on the run before drawing what the device remembers. */
const RESUME_MS = 1500;

function readKept(): Promise<KeptRun | null> {
  return Promise.race([
    keptRun().catch(() => null),
    new Promise<null>((wait) => setTimeout(() => wait(null), RESUME_MS)),
  ]);
}

type Mode = "voice" | "chat";

/** A build made for production drops what hangs from this, code and all. */
const DEVELOPMENT = process.env.NODE_ENV === "development";

/** The question each of the preview's places opens on. */
const SAMPLE_STEP = {
  name: 0,
  one: 1,
  many: 2,
  end: QUESTIONS.length - 1,
} as const;

/** The questions opened on what the run holds, at the first one still unanswered. */
function resumeAt(answers: Answers): Asked {
  const reached = QUESTIONS.findIndex(
    (question) => !answered(question, answers),
  );
  return { step: reached === -1 ? QUESTIONS.length - 1 : reached, answers };
}

/**
 * The glow's blue on a white panel: deeper and fully saturated, `#0a84ff`-ish.
 * The onboarding's own blue is a light one picked against near-black and all
 * but disappears here (Joaquin, 20/nov: "no se ve casi nada").
 */
const GLOW_ON_WHITE: [number, number, number, number] = [
  // The orb's own cyan taken deeper (`#22a6d6`), not a generic blue; and an
  // alpha past 1, which the shader multiplies in, so each lobe is denser.
  34 / 255,
  166 / 255,
  214 / 255,
  1.6,
];
/** Their glow on the dark panel: the blue the glow was chosen in, on near-black. */
const GLOW_ON_DARK: [number, number, number, number] = [
  94 / 255,
  176 / 255,
  237 / 255,
  1,
];

/**
 * The orb, a touch bigger while Talkeo's voice is loud and back as it goes
 * quiet. Set each frame on the element, outside React, through a slow
 * follower so it swells with phrases instead of twitching with syllables.
 */
function OrbBreath({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    let level = 0;
    let bins: Uint8Array<ArrayBuffer> | null = null;
    const tick = () => {
      const meter = talkeoVoice();
      let heard = 0;
      if (meter) {
        if (bins?.length !== meter.fftSize) bins = new Uint8Array(meter.fftSize);
        meter.getByteTimeDomainData(bins);
        let sum = 0;
        for (const sample of bins) sum += ((sample - 128) / 128) ** 2;
        heard = Math.min(1, Math.sqrt(sum / bins.length) * 4);
      }
      level += (heard - level) * (heard > level ? 0.18 : 0.08);
      if (box.current) box.current.style.scale = String(1 + level * 0.12);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div ref={box} className="will-change-[scale]">
      {children}
    </div>
  );
}

function watchTheme(changed: () => void) {
  const observer = new MutationObserver(changed);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
}

/**
 * Their microphone as a meter, while `on`. Mockup only: it opens the mic to
 * drive the glow and sends the audio nowhere. The stream and its context are
 * closed as soon as `on` goes false, so the browser's mic indicator goes too.
 */
function useMicMeter(on: boolean) {
  const [meter, setMeter] = useState<AnalyserNode | null>(null);

  useEffect(() => {
    if (!on) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let context: AudioContext | null = null;

    void navigator.mediaDevices
      ?.getUserMedia({ audio: true })
      .then((opened) => {
        if (cancelled) {
          opened.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = opened;
        context = new AudioContext();
        const analyser = context.createAnalyser();
        context.createMediaStreamSource(opened).connect(analyser);
        setMeter(analyser);
      })
      // Denied or no device: the glow simply stays down.
      .catch(() => {});

    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
      void context?.close();
      setMeter(null);
    };
  }, [on]);

  return meter;
}

/** Talkeo's first message in the preview, which has no Core to open it. */
function opening(name: string) {
  return `Hola${name ? `, ${name}` : ""}. Contame un poco de vos, así tu primera clase es tuya. ¿A qué te dedicás?`;
}

/** The preview's conversation: an opening line, and what they type, answered by nobody. */
function ChatMock({
  name,
  ...rest
}: Omit<Parameters<typeof ChatView>[0], "messages" | "onSend"> & {
  /** Their name from the questions, or empty. */
  name: string;
}) {
  const [sent, setSent] = useState<string[]>([]);
  return (
    <ChatView
      {...rest}
      messages={[
        { id: "opening", from: "talkeo", text: opening(name) },
        ...sent.map((text, index) => ({
          id: `you-${index}`,
          from: "you" as const,
          text,
        })),
      ]}
      onSend={(text) => setSent((messages) => [...messages, text])}
    />
  );
}

/** One line of the thread as the conversation shows it. */
export type ChatLine = {
  id: string;
  from: "talkeo" | "you";
  text: string;
  /** Still being said or heard: drawn fainter until it settles. */
  pending?: boolean;
  /** Being said aloud: how many of its words the voice has reached. */
  spoken?: number;
  /** Being heard as they say it: how many of its words will not change. */
  firm?: number;
};

/**
 * What they are saying, as it is heard: the words the transcription may still
 * revise a little lighter. No per-word fade: the transcription rewrites the
 * word being said several times a second ("Ple", "Please"), and each rewrite
 * faded in again, which read as a flicker (Joaquin, 20/dic).
 */
function HeardSoFar({ text, firm }: { text: string; firm: number }) {
  const words = text.split(/\s+/).filter(Boolean);
  const settled = words.slice(0, firm).join(" ");
  const guess = words.slice(firm).join(" ");
  return (
    <>
      {settled}
      {settled && guess ? " " : null}
      {guess ? <span className="opacity-75">{guess}</span> : null}
    </>
  );
}

/** The words already said at full strength, the rest lighter, easing over as the voice reaches them. */
function SpokenSoFar({ text, spoken }: { text: string; spoken: number }) {
  let word = -1;
  return text.split(/(\s+)/).map((piece, index) => {
    if (/^\s*$/.test(piece)) return piece;
    word += 1;
    return (
      <span
        key={index}
        className={cn(
          "transition-opacity duration-300 ease-out",
          word >= spoken && "opacity-35",
        )}
      >
        {piece}
      </span>
    );
  });
}

/**
 * The conversation with Talkeo: the thread and the field at the foot, under
 * the orb that wears Talkeo's name. A call goes on inside it. The column is
 * the width of a comfortable line, centred.
 */
export function ChatView({
  shown,
  messages,
  onSend,
  inCall,
  connecting = false,
  muted,
  onMute,
  onHangUp,
  onStartCall,
  glow,
  above,
}: {
  /** The conversation is the stage on screen. */
  shown: boolean;
  messages: readonly ChatLine[];
  onSend: (text: string) => void;
  /** A call is live: it shows as the glow and the field's call controls. */
  inCall: boolean;
  /** They asked for a call and nobody can hear them yet. */
  connecting?: boolean;
  muted: boolean;
  onMute: () => void;
  /** Ends the call, or gives up on one still opening. */
  onHangUp: () => void;
  onStartCall: () => void;
  /** Who is talking and how to hear them. Without it, their own microphone. */
  glow?: Omit<Parameters<typeof VoiceGlow>[0], "talkeoColor">;
  /** What sits over the field: the way to turn the microphone on. */
  above?: ReactNode;
}) {
  const live = shown && inCall;
  const [text, setText] = useState("");
  const action = composerAction({ text, inCall: inCall || connecting });
  // What the empty field says: when to wait, and when they can talk.
  const hint = connecting
    ? "Conectando…"
    : inCall && !muted
      ? "Te escucho…"
      : "Escribile a Talkeo";
  // The newest line in view as it arrives or grows, unless they scrolled up to
  // read something: then the thread stays where they put it until they come
  // back down.
  const following = useRef(true);
  const send = () => {
    const words = text.trim();
    if (!words) return;
    // What they just sent is what they look at.
    following.current = true;
    onSend(words);
    setText("");
  };
  const mic = useMicMeter(live && !muted && !glow);
  const thread = useRef<HTMLDivElement>(null);
  const last = messages.at(-1);
  useEffect(() => {
    const box = thread.current;
    if (box && following.current) {
      box.scrollTo({ top: box.scrollHeight, behavior: "smooth" });
    }
  }, [messages.length, last?.text]);
  // Read through a ref-free closure each frame, the way the glow expects
  // Talkeo's meter: for now the mic is drawn in Talkeo's blue, because their
  // own silver does not show on a white panel.
  const micAsVoice = () => mic;
  // In a call the room's sound is only ever Talkeo's, and it plays on after
  // the turn has landed, when `talking` is already over: the orb follows it
  // whole. Out of one, only while a turn is being said aloud.
  const talkeoAloud =
    inCall || Boolean(glow?.shown && glow.talking && glow.talkingAloud);
  const talkeoMeter = glow?.talkeoMeter;
  useEffect(() => {
    setOrbVoice(talkeoAloud && talkeoMeter ? talkeoMeter : null);
    return () => setOrbVoice(null);
  }, [talkeoAloud, talkeoMeter]);
  // The theme is a class the bootstrap script writes on <html>, so it is read
  // from there and followed if it changes; the server renders as light.
  const dark = useSyncExternalStore(
    watchTheme,
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );

  return (
    // The top clears the orb and the name pill under it.
    // `min-h-0` keeps it to the screen: without it the column grew with the
    // thread and took the field down past the bottom (Joaquin, 20/dic).
    <div className="flex min-h-0 w-full max-w-[720px] flex-1 flex-col pt-[118px] pb-4">
      {/* The thread, Talkeo on the left and them on the right. A little
          narrower and a point bigger than a plain chat, so a message reads at
          a glance; 340px and 17px went too far (Joaquin, 20/dic). */}
      <div
        ref={thread}
        onScroll={(event) => {
          const box = event.currentTarget;
          following.current =
            box.scrollHeight - box.scrollTop - box.clientHeight < 80;
        }}
        className="scroll-quiet flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pb-4"
      >
        {messages.map((line) => (
          <p
            key={line.id}
            className={cn(
              "max-w-[min(78%,430px)] animate-[message-in_320ms_var(--ease-entrance)_both] rounded-[22px] px-4 py-2.5 text-[16px] leading-[1.5] whitespace-pre-wrap select-text transition-opacity duration-200",
              line.from === "talkeo"
                ? "text-foreground self-start bg-[#ececee] dark:bg-white/[0.09]"
                : "self-end bg-[#3d9df2] text-white",
              line.pending && "opacity-60",
            )}
          >
            {line.firm !== undefined ? (
              <HeardSoFar text={line.text} firm={line.firm} />
            ) : line.spoken === undefined ? (
              line.text
            ) : (
              <SpokenSoFar text={line.text} spoken={line.spoken} />
            )}
          </p>
        ))}
      </div>

      {/* The glow the onboarding already had rises from behind the field with
          whoever is talking, and the field's own row carries mute and hang
          up. In the preview it is fed their microphone, so it can be seen
          moving. */}
      <div className="relative" data-rides-keyboard>
        {above}
        {/* Only theirs, in blue: while Talkeo talks the glow goes down and
            the orb breathes instead (Joaquin, 20/dic). */}
        <VoiceGlow
          {...(glow
            ? { ...glow, shown: glow.shown && !glow.talking }
            : {
                shown: live,
                talking: mic !== null,
                talkingAloud: mic !== null,
                micMeter: null,
                talkeoMeter: micAsVoice,
              })}
          talkeoColor={dark ? undefined : GLOW_ON_WHITE}
          themColor={dark ? GLOW_ON_DARK : GLOW_ON_WHITE}
        />
        {/* One pill, one row: attach, the words, and the place at the end that
            holds dictation, send, or the call's two controls. */}
        <div
          className={`relative z-10 flex items-end gap-1 rounded-[28px] p-1.5 transition-[border-color,box-shadow] duration-200 focus-within:border-[#22a6d6]/50 ${GLASS}`}
        >
          <div className="text-text-secondary">
            <ComposerButton label="Adjuntar">
              <PlusIcon />
            </ComposerButton>
          </div>
          <textarea
            rows={1}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") return event.currentTarget.blur();
              if (event.key !== "Enter" || event.shiftKey) return;
              event.preventDefault();
              send();
            }}
            placeholder={hint}
            className="text-foreground placeholder:text-text-secondary field-sizing-content max-h-40 min-h-9 flex-1 resize-none bg-transparent py-[7px] text-[15px] leading-[22px] outline-none select-text max-sm:text-[16px]"
          />
          <div className="text-text-secondary flex items-center">
            {/* The end of the row holds the call's controls while there is a
                call and dictation when there is not. Both are mounted in the
                same cell and cross-fade. */}
            <div className="grid">
                <div
                  inert={!inCall}
                  className={cn(
                    "col-start-1 row-start-1 flex items-center gap-1 transition-[opacity,scale] duration-250",
                    !inCall && "scale-90 opacity-0",
                  )}
                >
                  <button
                    type="button"
                    aria-label={
                      muted ? "Activar micrófono" : "Silenciar micrófono"
                    }
                    aria-pressed={muted}
                    onClick={onMute}
                    className={cn(
                      "flex size-9 cursor-pointer items-center justify-center rounded-full transition-[background-color,color,scale] duration-200 active:scale-95",
                      muted
                        ? "bg-[#ff8a3e] text-white"
                        : "bg-black/[0.05] text-[#5c5c5c] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:text-[#dcdcdc] dark:hover:bg-white/[0.12]",
                    )}
                  >
                    <span className="relative size-[18px]">
                      <MicIcon
                        className={cn(
                          "absolute inset-0 transition-opacity duration-200",
                          muted && "opacity-0",
                        )}
                      />
                      <MicrophoneOffIcon
                        className={cn(
                          "absolute inset-0 transition-opacity duration-200",
                          !muted && "opacity-0",
                        )}
                      />
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label="Cortar"
                    onClick={onHangUp}
                    inert={action === "send"}
                    className={cn(
                      "flex size-9 cursor-pointer items-center justify-center rounded-full bg-[#e0241b] text-white transition-[background-color,scale,opacity] duration-200 hover:bg-[#c81e16] active:scale-95",
                      action === "send" && "scale-75 opacity-0",
                    )}
                  >
                    <PhoneIcon className="rotate-[135deg]" />
                  </button>
                </div>
                <div
                  inert={inCall || connecting}
                  className={cn(
                    "col-start-1 row-start-1 flex items-center gap-1 transition-[opacity,scale] duration-250",
                    (inCall || connecting) && "scale-90 opacity-0",
                  )}
                >
                  <ComposerButton label="Dictar">
                    <MicIcon />
                  </ComposerButton>
                  {/* The call starts from the field, like ChatGPT's voice
                      mode, not from the top corner (Joaquin, 20/dic). */}
                  <button
                    type="button"
                    aria-label="Llamar a Talkeo"
                    title="Llamar"
                    onClick={onStartCall}
                    inert={action === "send"}
                    className={cn(
                      "bg-foreground text-background flex size-9 cursor-pointer items-center justify-center rounded-full transition-[opacity,scale] duration-200 hover:opacity-90 active:scale-95",
                      action === "send" && "scale-75 opacity-0",
                    )}
                  >
                    <PhoneIcon size={18} />
                  </button>
                </div>
                {/* While the line opens, the call button's place turns and
                    gives up on it (Joaquin, 1/jan). The second click of a
                    double click on call lands here and is not a no. */}
                <button
                  type="button"
                  aria-label="Cancelar la llamada"
                  title="Cancelar"
                  onClick={(event) => {
                    if (event.detail < 2) onHangUp();
                  }}
                  inert={!connecting || action === "send"}
                  className={cn(
                    "text-foreground relative col-start-1 row-start-1 flex size-9 cursor-pointer items-center justify-center justify-self-end rounded-full bg-black/[0.05] transition-[opacity,scale,background-color] duration-200 hover:bg-black/[0.08] active:scale-95 dark:bg-white/[0.08] dark:hover:bg-white/[0.12]",
                    (!connecting || action === "send") && "scale-75 opacity-0",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "absolute inset-0 rounded-full border-2 border-transparent border-t-[#22a6d6]",
                      connecting && "animate-spin",
                    )}
                  />
                  <CrossIcon size={16} />
                </button>
                {/* The last place is one slot. With words in the field it is
                send, whatever the call is doing; empty, it is hang up in a
                call and the call button out of one. */}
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

function ComposerButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="hover:text-foreground flex size-9 cursor-pointer items-center justify-center rounded-full transition-colors duration-150 hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
    >
      {children}
    </button>
  );
}

/**
 * How much of the onboarding is behind them, at the top left, on the switch's
 * own centre line. Placeholder numbers.
 *
 * The switch's twin on the other corner: the same grey pill, the same height
 * and inset, holding a ring, the stage's name and a figure. Where it settled
 * after three tries (Joaquin, 20/nov): segments read as a form wizard, a
 * raised white disc with a climbing number drew more eye than the call, and a
 * bare 14px pie drew none. This is the middle one, with only what refines it
 * without making it louder.
 */
function Progress({
  done,
  part,
  percent,
  compact = false,
}: {
  /**
   * On a phone the closed pill keeps only the ring and the figure, so the
   * orb at the top of the conversation fits beside it.
   */
  compact?: boolean;
  /** Which step is in progress, counted from one. */
  done: number;
  /** How far through that step, 0 to 1. */
  part: number;
  /** How far through the whole onboarding. */
  percent: number;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLSpanElement>(null);
  // The pill's own width, measured: a width can only be animated between two
  // numbers, and "as wide as its words" is not one.
  const [closedWidth, setClosedWidth] = useState<number>();
  useEffect(() => {
    const element = head.current;
    if (!element) return;
    const sizes = new ResizeObserver(() => setClosedWidth(element.offsetWidth));
    sizes.observe(element);
    return () => sizes.disconnect();
  }, []);

  // Open, a press anywhere else or Escape closes it.
  useEffect(() => {
    if (!open) return;
    const onPress = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPress);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPress);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    // One object that grows: the pill is the card's own header, so opening it
    // is the pill getting taller and wider in place, with its corner radius
    // unchanged (21px is the whole pill closed and a soft card open). The
    // grey lifts to a raised white surface as it does, and the steps arrive
    // one after another once there is room for them.
    <div
      ref={box}
      style={{ width: open ? OPEN_WIDTH : closedWidth }}
      className={cn(
        // One colour, closed and open: the pill's grey, solid so nothing
        // shows through once it covers part of the panel. It turned white
        // on opening and read as a different object (Joaquin, 20/nov). Open,
        // only a soft shadow says it now sits above the panel.
        "absolute top-4 left-4 z-20 overflow-hidden rounded-[21px] bg-(--card) transition-[width,box-shadow] duration-400 [--card:#f2f2f2] dark:[--card:#262626]",
        EASE,
        open
          ? "shadow-[0_18px_44px_-12px_rgb(0_0_0/0.26),0_3px_8px_rgb(0_0_0/0.07),0_0_0_1px_rgb(0_0_0/0.08)] dark:shadow-[0_18px_44px_-12px_rgb(0_0_0/0.6),0_3px_8px_rgb(0_0_0/0.3),0_0_0_1px_rgb(255_255_255/0.1)]"
          : "shadow-[0_0_0_0_rgb(0_0_0/0),0_0_0_0_rgb(0_0_0/0),0_0_0_0_rgb(0_0_0/0)]",
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-label={`Progreso: ${percent}%`}
        onClick={() => setOpen((value) => !value)}
        // As wide as the card, so the whole header answers once it is open; the
        // words inside are what the closed width is measured from.
        className="peer relative z-10 block h-[42px] w-full cursor-pointer text-left outline-none"
      >
        <span
          ref={head}
          className="flex h-full w-max items-center gap-2.5 pr-4 pl-3"
        >
          <svg viewBox="0 0 20 20" className="size-5 -rotate-90" aria-hidden>
            <defs>
              <linearGradient id="shell-ring-ink" x1="0" y1="0" x2="1" y2="1">
                {/* Deeper at both ends than the orb's own pair: at this size the
                light end washed out against the grey and the ring read as
                see-through (Joaquin, 20/nov). */}
                <stop offset="0" stopColor="#0f7fb8" />
                <stop offset="1" stopColor="#22a6d6" />
              </linearGradient>
            </defs>
            <circle
              cx="10"
              cy="10"
              r={RING_R}
              fill="none"
              strokeWidth="3"
              className="stroke-black/[0.14] dark:stroke-white/20"
            />
            <circle
              cx="10"
              cy="10"
              r={RING_R}
              fill="none"
              strokeWidth="3"
              strokeLinecap="round"
              stroke="url(#shell-ring-ink)"
              strokeDasharray={RING_LENGTH}
              // Drawn in from empty when the shell arrives. After that the
              // animation rests on its last frame, which reads `--ring-to`; the
              // property is registered as a number (`globals.css`), so a new
              // value is travelled to rather than jumped to.
              style={
                {
                  "--ring-from": RING_LENGTH,
                  "--ring-to": RING_LENGTH * (1 - percent / 100),
                } as CSSProperties
              }
              className="animate-[shell-ring_900ms_cubic-bezier(0.2,0.8,0,1)_500ms_both] transition-[--ring-to] duration-500 ease-[cubic-bezier(0.2,0.8,0,1)]"
            />
          </svg>
          <span
            className={cn(
              "text-foreground text-[13px] font-[500] tracking-[-0.005em]",
              compact && "max-sm:hidden",
            )}
          >
            {STEPS[done - 1]![0]}
          </span>
          <span
            className={cn(
              "bg-text-secondary/40 size-[3px] rounded-full",
              compact && "max-sm:hidden",
            )}
            aria-hidden
          />
          <span className="text-text-secondary text-[13px] tabular-nums">
            {percent}%
          </span>
        </span>
      </button>
      {/* The header is the one part that answers to the pointer: it darkens
          under it, closed and open, and that is what sets it apart from the
          steps. They share the card's one grey; a lighter surface for the
          steps outweighed the header above it (Joaquin, 20/nov). */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-1 top-1 h-[34px] rounded-[17px] bg-black/[0.03] opacity-0 transition-opacity duration-200 peer-hover:opacity-100 peer-focus-visible:opacity-100 dark:bg-white/[0.05]"
      />

      {/* The steps. The row's height opens with the card; each line then
          comes in a beat after the one above it, and they all leave together. */}
      <div
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows] duration-400",
          EASE,
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden">
          {/* A plain list: the marks alone say what is done, where they are
              and what is left. A line joining them, and a highlighted row,
              were both tried and both read as unpolished (Joaquin, 20/nov). */}
          <ol className="relative pb-2">
            {/* A name and a line about it for every step: with the name alone
                it was less clear what each one asks (Joaquin, 20/nov). The
                mark sits on the name's line, not in the middle of the pair.
                No line joins the marks: each one says its own state, the way
                a task list does (Joaquin, 4/dic). */}
            {STEPS.map(([step, note], index) => {
              const state =
                index < done - 1 ? "done" : index === done - 1 ? "now" : "next";
              return (
                <li
                  key={step}
                  style={{
                    height: ROW,
                    transitionDelay: open ? `${90 + index * 45}ms` : "0ms",
                  }}
                  className={cn(
                    "relative flex items-start gap-2.5 pr-4 pl-3 whitespace-nowrap transition-[opacity,translate] duration-300",
                    open ? "opacity-100" : "-translate-y-1 opacity-0",
                  )}
                >
                  <span style={{ paddingTop: MARK_TOP }} className="shrink-0">
                    <StepMark state={state} part={part} />
                  </span>
                  <span
                    style={{ paddingTop: MARK_TOP }}
                    className="flex min-w-0 flex-1 flex-col"
                  >
                    <span
                      className={cn(
                        "text-[13px] leading-5",
                        state === "now"
                          ? "text-foreground font-[500]"
                          : state === "done"
                            ? "text-text-secondary/80 line-through decoration-current/50"
                            : "text-text-secondary",
                      )}
                    >
                      {step}
                    </span>
                    <span
                      className={cn(
                        "text-[12px] leading-4",
                        state === "now"
                          ? "text-text-secondary"
                          : "text-text-secondary/60",
                      )}
                    >
                      {note}
                    </span>
                  </span>
                  {/* How far through the step in progress, as a figure: the
                      same thing its ring is filled to. */}
                  {state === "now" ? (
                    <span
                      style={{ paddingTop: MARK_TOP }}
                      className="text-text-secondary shrink-0 text-[12px] leading-5 tabular-nums"
                    >
                      {Math.round(part * 100)}%
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}

/**
 * The sound, on or off, for the whole app: it is the same setting the tapped
 * sounds read, so one press quiets the voice and the taps together.
 */
/**
 * Talkeo's voice on or off, on every stage: it is heard in the conversation
 * whether or not a call is on. Only the voice; the app's sounds stay.
 */
function SoundToggle({ glass }: { glass: boolean }) {
  const off = useSyncExternalStore(subscribeVoiceMuted, voiceMuted, () => false);

  return (
    <button
      type="button"
      aria-pressed={off}
      aria-label={off ? "Activar la voz" : "Silenciar la voz"}
      title={off ? "Activar la voz" : "Silenciar la voz"}
      onClick={() => {
        if (!off) hush();
        setVoiceMuted(!off);
      }}
      className={cn(
        "flex size-[42px] cursor-pointer items-center justify-center rounded-full transition-[color,background-color,scale,box-shadow] duration-200 active:scale-95",
        glass
          ? `text-foreground ${GLASS}`
          : "text-text-secondary hover:text-foreground border border-transparent bg-black/[0.05] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:hover:bg-white/[0.12]",
      )}
    >
      <svg viewBox="0 0 18 18" className="size-[18px]" fill="none" aria-hidden>
        <path
          d="M8.5 3.4 5.4 6.2H3.2a.7.7 0 0 0-.7.7v4.2c0 .4.3.7.7.7h2.2l3.1 2.8c.4.4 1 .1 1-.5V3.9c0-.6-.6-.9-1-.5Z"
          fill="currentColor"
        />
        {/* The waves and the cross share the place and cross-fade. */}
        <g
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          className={cn("transition-opacity duration-200", off && "opacity-0")}
        >
          <path d="M12.2 6.9a3 3 0 0 1 0 4.2" />
          <path d="M14 5a5.6 5.6 0 0 1 0 8" />
        </g>
        <g
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          className={cn("transition-opacity duration-200", !off && "opacity-0")}
        >
          <path d="m12.4 7 3.6 4" />
          <path d="m16 7-3.6 4" />
        </g>
      </svg>
    </button>
  );
}

/**
 * Talkeo's voice in a lower corner, on every stage: the questions' lines, the
 * cards', and the conversation's, typed or in a call (Joaquin, 20/dic). It
 * follows the voice and nothing else, so with nothing being said there is
 * nothing to see. Theirs is the glow behind the field.
 */
function TalkeoCornerGlow() {
  const dark = useSyncExternalStore(
    watchTheme,
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );
  return (
    <VoiceGlow
      shown
      talking
      talkingAloud
      micMeter={null}
      talkeoMeter={talkeoVoice}
      talkeoColor={dark ? undefined : CORNER_GLOW_ON_WHITE}
      shape="corner"
    />
  );
}

/**
 * Whatever of Talkeo is sounding: the conversation's voice when it has one
 * (its own player, or the room in a call), the stages' lines otherwise.
 */
const talkeoVoice = () => orbVoice() ?? voice().meter();

/**
 * The same blue, thinner. In a corner the light is seen at its thickest, where
 * behind a field that part is hidden, and at the field's density it was a
 * block of flat colour with no gradient left in it.
 */
const CORNER_GLOW_ON_WHITE: [number, number, number, number] = [
  GLOW_ON_WHITE[0],
  GLOW_ON_WHITE[1],
  GLOW_ON_WHITE[2],
  1,
];

/** Placeholder steps; the second is the one in progress. */
const STEPS = [
  ["Tu nombre", "Cómo te llamamos"],
  ["Conociéndote", "Para qué querés el inglés"],
  ["Midiendo tu nivel", "Palabras que conocés y que no"],
  ["Tu primera clase", "Armada con lo que contaste"],
  ["Guardá tu progreso", "Con tu mail"],
] as const;

const OPEN_WIDTH = 300;
/** A step's row: its name, the line under it and the air before the next. */
const ROW = 50;
/** From a row's top to its mark's 20px box, which is also the name's line. */
const MARK_TOP = 4;

/**
 * A step's mark, in the header ring's own 20px box so the column lines up
 * under it, and in a task list's terms: a ring with a tick when done, a ring
 * filled as far as the step has got when it is the one in progress, a dashed
 * ring when it is still ahead. It does not spin: a spinner says "wait", and
 * this says how much of the step is behind them (Joaquin, 4/dic). The one in
 * progress is the header ring's blue; the rest are grey.
 */
function StepMark({
  state,
  part,
}: {
  state: "done" | "now" | "next";
  part: number;
}) {
  const round = 2 * Math.PI * 7.25;
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="relative size-5 shrink-0"
      aria-hidden
    >
      {state === "done" ? (
        <g className="stroke-[#8a8a8a] dark:stroke-[#8f8f8f]">
          <circle cx="10" cy="10" r="7.25" />
          <path d="m6.9 10.2 2.1 2.1 4.1-4.4" />
        </g>
      ) : state === "now" ? (
        <>
          <circle
            cx="10"
            cy="10"
            r="7.25"
            className="stroke-black/[0.1] dark:stroke-white/[0.16]"
          />
          <circle
            cx="10"
            cy="10"
            r="7.25"
            stroke="#22a6d6"
            strokeWidth="2"
            // Never quite empty: a step that has just begun still shows as begun.
            strokeDasharray={`${round * Math.max(part, 0.06)} ${round}`}
            className="origin-center -rotate-90 transition-[stroke-dasharray] duration-500 ease-[cubic-bezier(0.2,0.8,0,1)] [transform-box:fill-box]"
          />
        </>
      ) : (
        <circle
          cx="10"
          cy="10"
          r="7.25"
          strokeDasharray="2.2 3.5"
          className="stroke-[#b5b5b5] dark:stroke-[#666]"
        />
      )}
    </svg>
  );
}

const RING_R = 7.5;
const RING_LENGTH = 2 * Math.PI * RING_R;

