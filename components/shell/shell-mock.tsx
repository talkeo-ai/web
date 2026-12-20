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

import { VoiceMidIcon } from "./icons/generated/voice-mid-icon";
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
import { setSoundsMuted, soundsMuted, subscribeSoundsMuted } from "@/lib/sound";

import {
  keptRun,
  type KeptRun,
} from "@/app/[locale]/(app)/onboarding/measure-actions";
import { devStatus } from "@/app/[locale]/(app)/onboarding/profiles-actions";
import type { DevMode } from "@/app/[locale]/(app)/onboarding/session";
import { DevBar, type Jump, type Stage } from "./dev-bar";
import {
  InterviewChat,
  InterviewProvider,
  InterviewVoice,
  OrbPulse,
} from "./interview";
import { Measure, type MeasureFrom } from "./measure/measure";
import { Questions } from "./questions";
import { Result } from "./result/result";
import { QUESTIONS, answered, type Answers } from "@/lib/onboarding/questions";

import { ArrowUpIcon } from "./icons/generated/arrow-up-icon";
import { BubbleThreeIcon } from "./icons/generated/bubble-three-icon";
import { cn } from "@/lib/utils";

/**
 * The onboarding screen's mockup (#120, round 2): one white panel, the whole
 * window, with the orb at the top of it. Everything in it is placeholder.
 *
 * It arrives through a view transition from the landing (see `globals.css`):
 * the panel and the orb are what that transition moves.
 */

const EASE = "ease-[cubic-bezier(0.2,0.8,0,1)]";

export function ShellMock() {
  // The screen opens on the tapped questions, becomes the interview when the
  // last one is answered, the word cards when Talkeo closes it, and the result
  // when the last card is answered (Joaquin, 19/dic: the cards come after the
  // interview so they can be about what it heard). All sit under the same orb,
  // which never moves. The interview's stage is still called "call".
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
  const [mode, setMode] = useState<Mode>("voice");
  // The call and the mode are two things: the switch changes how a live call
  // is shown, and only hanging up ends it. Hanging up never leaves the shell;
  // it lands in the chat, where the thread says the call ended. The voice
  // screen only exists during a call, so going to it starts one.
  const [inCall, setInCall] = useState(false);
  // Which call this is. The status under the orb is keyed on it, so every
  // call opens on "starting" again. And once one has ended, the thread keeps
  // saying so, including through the calls that come after.
  const [call, setCall] = useState(1);
  const [ended, setEnded] = useState(false);
  const hangUp = () => {
    setInCall(false);
    setEnded(true);
    setMuted(false);
    setMode("chat");
  };
  // Two ways in. From the field's own button the call starts where they are,
  // in the chat. From the switch, going to voice changes the mode and starts
  // one if there is none.
  const startCall = () => {
    if (inCall) return;
    setInCall(true);
    setCall((value) => value + 1);
  };
  const changeMode = (next: Mode) => {
    if (next === "voice") startCall();
    setMode(next);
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
    setMode("voice");
    setMuted(false);
    setEnded(false);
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
      }
      // Every question answered and no card yet is the interview: it opens
      // where the service left it, and hands over at once if it was closed.
      else if (QUESTIONS.every((each) => answered(each, kept.answers)))
        setStage("call");
      else setStage("questions");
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
    setMode("voice");
    setMuted(false);
    setEnded(false);
    setInCall(to.stage === "call");
    if (to.stage === "call") setCall((value) => value + 1);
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

  // The interview is the real one only where things are kept: the preview and
  // the held run show the placeholder call, which talks to nobody.
  const interviewing = stage === "call";
  const live = interviewing && ready && devMode === "real";
  const toCards = useCallback(() => {
    setMode("voice");
    setStage("measure");
  }, []);
  const dark = useSyncExternalStore(
    watchTheme,
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );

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
         <InterviewProvider on={live}>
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
                <QuestionsGlow shown={before && mode === "voice"} />
              </div>
            </div>
          ))}
          <div className="pointer-events-none absolute inset-0 animate-[shell-arrive_380ms_cubic-bezier(0.2,0.8,0,1)_280ms_backwards] *:pointer-events-auto">
            {/* It never opens on zero: the first question already counts as
                being on the way, and every answer moves it. */}
            <Progress
              // The questions and the interview are one step, getting to know
              // them: the questions fill its first half.
              done={asking ? (step === 0 ? 1 : 2) : interviewing ? 2 : 3}
              part={
                asking
                  ? step === 0
                    ? 0
                    : (step - 1) / 12
                  : interviewing
                    ? 0.75
                    : measuring
                      ? cards.answered / cards.of
                      : 1
              }
              percent={
                asking
                  ? 5 + step * 5
                  : interviewing
                    ? 40
                    : measuring
                      ? 45 + Math.round((cards.answered / cards.of) * 30)
                      : 75
              }
            />
            {/* The corner holds one control at a time: the sound while there
                is only a voice to turn off, the voice and chat switch once
                there is a call to show two ways. */}
            <div
              inert={!before}
              className={cn(
                "absolute top-4 right-4 z-10 transition-[opacity,scale] duration-300",
                EASE,
                !before && "scale-90 opacity-0",
              )}
            >
              <SoundToggle />
            </div>
            {/* Opacity alone: a scale here would make this box the one the
                switch is placed against, and it would leave its corner. */}
            <div
              inert={before}
              className={cn(
                "transition-opacity duration-300",
                EASE,
                before && "opacity-0",
              )}
            >
              <ModeSwitch mode={mode} onChange={changeMode} />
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

          {/* Voice and chat are two layers of the same panel, both mounted:
              changing mode fades one out and the other in, each moving a few
              pixels the way it came. */}
          <div
            inert={mode !== "voice"}
            className={cn(
              "absolute inset-0 flex flex-col items-center transition-[opacity,scale] duration-300",
              EASE,
              mode !== "voice" && "pointer-events-none scale-[0.98] opacity-0",
            )}
          >
            {/* In one place on every stage, high: the questions used to hold it
              lower than the cards and the result do, and on a laptop the
              longest list of options then ran under the way on and scrolled
              (Joaquin, 17/dic). The interview keeps it there too: what Talkeo
              says and the card it asks about need the room under it. */}
            {/* On a phone the progress pill reaches under the orb's place, so
              the orb never rises past the pill's foot there. */}
            <div className="relative mt-[clamp(20px,6.5dvh,72px)] shrink-0 max-sm:mt-[clamp(66px,9dvh,84px)]">
              <ViewTransition
                name="talkeo-orb"
                share="shell-orb"
                default="none"
              >
                <OrbPulse className="bg-surface-secondary border-border shadow-raised relative size-14 overflow-hidden rounded-full border">
                  <div className="relative h-full w-full">
                    <OrbWidget />
                  </div>
                </OrbPulse>
              </ViewTransition>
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
                      setInCall(devMode !== "real");
                      setStage("call");
                    }}
                  />
                ) : null}
              </div>

              {/* The cards exist from the moment the interview hands over, and not
              before: opening them fixes what they are about, which is what the
              interview is for. They stay through their own way out. */}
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
                {!(measuring || resulting) || !ready ? null : (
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
                  <Result key={visit} active={resulting && mode === "voice"} />
                ) : null}
              </div>

              <div
                inert={before}
                className={cn(
                  "absolute inset-0 flex flex-col items-center transition-[opacity,scale] delay-150 duration-400",
                  EASE,
                  before &&
                    "pointer-events-none scale-[0.98] opacity-0 delay-0",
                )}
              >
                {live ? (
                  <InterviewVoice
                    shown={mode === "voice"}
                    onWrite={() => setMode("chat")}
                    onDone={toCards}
                  />
                ) : (
                <>
                <div>
                  <Status key={call} />
                </div>

                {/* The call's two controls, at the foot of the panel. Round, 48px,
              with the same soft drop the reference uses. */}
                <div className="mt-auto flex items-center gap-11 pb-6">
                  <button
                    type="button"
                    aria-label={
                      muted ? "Activar micrófono" : "Silenciar micrófono"
                    }
                    aria-pressed={muted}
                    onClick={() => setMuted((value) => !value)}
                    className={cn(
                      "flex size-12 cursor-pointer items-center justify-center rounded-full shadow-[0_5px_5px_-2.5px_rgb(0_0_0/0.03),0_3px_3px_-1.5px_rgb(0_0_0/0.02),0_1px_1px_rgb(0_0_0/0.06)] transition-[background-color,color,scale] duration-200 active:scale-95",
                      muted
                        ? "bg-[#ff8a3e] text-white"
                        : "bg-[#e3e3e3] text-[#5c5c5c] hover:bg-[#d8d8d8] dark:bg-white/10 dark:text-[#dcdcdc] dark:hover:bg-white/15",
                    )}
                  >
                    {/* Both glyphs stay mounted and cross-fade, so the change is
                  never a swap. */}
                    <span className="relative size-5">
                      <MicIcon
                        size={20}
                        className={cn(
                          "absolute inset-0 transition-opacity duration-200",
                          muted && "opacity-0",
                        )}
                      />
                      <MicrophoneOffIcon
                        size={20}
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
                    onClick={hangUp}
                    className="flex size-12 cursor-pointer items-center justify-center rounded-full bg-[#e0241b] text-white shadow-[0_5px_5px_-2.5px_rgb(0_0_0/0.03),0_3px_3px_-1.5px_rgb(0_0_0/0.02),0_1px_1px_rgb(0_0_0/0.06)] transition-[background-color,scale] duration-200 hover:bg-[#c81e16] active:scale-95"
                  >
                    <PhoneIcon size={20} className="rotate-[135deg]" />
                  </button>
                </div>
                </>
                )}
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
            {live ? (
              <InterviewChat
                shown={mode === "chat"}
                onDone={toCards}
                glowColor={dark ? undefined : GLOW_ON_WHITE}
              />
            ) : (
            <ChatMock
              shown={mode === "chat"}
              inCall={inCall}
              muted={muted}
              onMute={() => setMuted((value) => !value)}
              onHangUp={hangUp}
              ended={ended}
              onCall={startCall}
            />
            )}
          </div>
         </InterviewProvider>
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

/**
 * The one control at the top right: voice or chat. Two segments and a thumb
 * that slides under the chosen one. Settings are left out on purpose — one
 * decision in the corner, not a toolbar.
 */
function ModeSwitch({
  mode,
  onChange,
}: {
  mode: Mode;
  onChange: (mode: Mode) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Modo"
      className="absolute top-4 right-4 z-10 flex rounded-full bg-black/[0.05] p-[3px] dark:bg-white/[0.08]"
    >
      <span
        aria-hidden
        className={cn(
          "bg-background absolute top-[3px] left-[3px] h-9 w-11 rounded-full shadow-[0_1px_2px_rgb(0_0_0/0.12),0_0_0_0.5px_rgb(0_0_0/0.06)] transition-[translate] duration-300 dark:bg-white/15",
          EASE,
          mode === "chat" && "translate-x-11",
        )}
      />
      {(
        [
          ["voice", "Voz", VoiceMidIcon],
          ["chat", "Chat", BubbleThreeIcon],
        ] as const
      ).map(([value, label, Icon]) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={mode === value}
          aria-label={label}
          title={label}
          onClick={() => onChange(value)}
          className={cn(
            "relative flex h-9 w-11 cursor-pointer items-center justify-center rounded-full transition-colors duration-200",
            mode === value
              ? "text-foreground"
              : "text-text-secondary hover:text-foreground",
          )}
        >
          <Icon />
        </button>
      ))}
    </div>
  );
}

/**
 * Chat mode, as a placeholder: one card for the call that came before, and the
 * field at the foot. The column is the width of a comfortable line, centred.
 */
function ChatMock({
  shown,
  inCall,
  ended,
  muted,
  onMute,
  onHangUp,
  onCall,
}: {
  /** Chat is the mode on screen. */
  shown: boolean;
  /** A call is live. In chat it shows as the glow and the field's call row. */
  inCall: boolean;
  /** A call has ended at some point: the thread says so from then on. */
  ended: boolean;
  muted: boolean;
  onMute: () => void;
  onHangUp: () => void;
  onCall: () => void;
}) {
  const live = shown && inCall;
  const [text, setText] = useState("");
  const [sent, setSent] = useState<string[]>([]);
  const action = composerAction({ text, inCall });
  const send = () => {
    const words = text.trim();
    if (!words) return;
    setSent((messages) => [...messages, words]);
    setText("");
  };
  const mic = useMicMeter(live && !muted);
  // Read through a ref-free closure each frame, the way the glow expects
  // Talkeo's meter: for now the mic is drawn in Talkeo's blue, because their
  // own silver does not show on a white panel.
  const micAsVoice = () => mic;
  // The theme is a class the bootstrap script writes on <html>, so it is read
  // from there and followed if it changes; the server renders as light.
  const dark = useSyncExternalStore(
    watchTheme,
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );

  return (
    <div className="flex w-full max-w-[640px] flex-1 flex-col pt-20 pb-4">
      <p className="text-text-secondary text-center text-[12px]">18:29</p>

      {/* What hanging up leaves in the thread. Always mounted: it opens by
          growing its own row and fading in, so the cut arrives as a line
          being written and not as a box popping in. */}
      <div
        inert={!ended}
        className={cn(
          "mt-4 grid transition-[grid-template-rows,opacity] duration-400",
          EASE,
          ended ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="overflow-hidden">
          <div className="bg-surface-secondary flex flex-col gap-2 rounded-2xl p-4">
            <p className="flex items-center gap-2 text-[13px]">
              <VoiceMidIcon size={16} className="text-text-secondary" />
              <span className="text-foreground font-semibold">
                Llamada finalizada
              </span>
              <span className="text-text-secondary">3:27</span>
            </p>
            <p className="text-foreground text-[14px] leading-[1.55] select-text">
              Hablamos de tu trabajo y de las reuniones en inglés que tenés cada
              semana. Tu primera clase va a empezar por ahí.
            </p>
          </div>
        </div>
      </div>

      {/* What they sent, in order. Nothing answers yet. */}
      <div className="scroll-quiet mt-4 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pb-4">
        {sent.map((message, index) => (
          <p
            key={index}
            className="bg-surface-secondary text-foreground max-w-[80%] animate-[message-in_320ms_var(--ease-entrance)_both] self-end select-text rounded-2xl rounded-br-md px-3.5 py-2 text-[14px] leading-[1.5] whitespace-pre-wrap"
          >
            {message}
          </p>
        ))}
      </div>

      {/* The call goes on in chat, so the orb's place is taken by the glow the
          onboarding already had: it rises from behind the field with whoever
          is talking, and the field's own row carries mute and hang up. Fed
          their microphone here, so it can be seen moving. */}
      <div className="relative" data-rides-keyboard>
        <VoiceGlow
          shown={live}
          talking={mic !== null}
          talkingAloud={mic !== null}
          micMeter={null}
          talkeoMeter={micAsVoice}
          talkeoColor={dark ? undefined : GLOW_ON_WHITE}
        />
        <div className="border-border bg-background hover:border-border-strong focus-within:border-[#22a6d6]/70 relative z-10 flex flex-col gap-2 rounded-2xl border p-2 pt-3 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.12),0_1px_2px_rgb(0_0_0/0.04)] transition-[border-color,box-shadow] duration-200 focus-within:shadow-[0_0_0_3px_rgb(34_166_214/0.16)] dark:focus-within:shadow-[0_0_0_3px_rgb(34_166_214/0.24)]">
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
          {/* One row of 36px circles on an 8px inset: the logo, attach, and the
            call's two controls at the size of everything else in the row. */}
          <div className="flex items-center justify-between">
            <span className="flex size-9 items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="" className="size-7 rounded-full" />
            </span>
            <div className="text-text-secondary flex items-center gap-1">
              <ComposerButton label="Adjuntar">
                <PlusIcon />
              </ComposerButton>
              {/* The row's last two places hold the call's controls while there
                is a call and the way to start one when there is not. Both
                pairs are mounted in the same cell and cross-fade. */}
              <div className="ml-1 grid">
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
                  inert={inCall}
                  className={cn(
                    "col-start-1 row-start-1 flex items-center gap-1 transition-[opacity,scale] duration-250",
                    inCall && "scale-90 opacity-0",
                  )}
                >
                  <ComposerButton label="Dictar">
                    <MicIcon />
                  </ComposerButton>
                  <button
                    type="button"
                    aria-label="Llamar"
                    title="Llamar"
                    onClick={onCall}
                    inert={action === "send"}
                    className={cn(
                      "bg-foreground text-background flex size-9 cursor-pointer items-center justify-center rounded-full transition-[opacity,scale] duration-200 hover:opacity-90 active:scale-95",
                      action === "send" && "scale-75 opacity-0",
                    )}
                  >
                    <VoiceMidIcon />
                  </button>
                </div>
                {/* The same rule the onboarding's field had (`composerAction`): the
                last place is one slot. With words in the field it is send,
                whatever the call is doing; empty, it is hang up in a call and
                call out of one. Send sits over that place and the other two
                give way to it. */}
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
}: {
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
          <span className="text-foreground text-[13px] font-[500] tracking-[-0.005em]">
            {STEPS[done - 1]![0]}
          </span>
          <span
            className="bg-text-secondary/40 size-[3px] rounded-full"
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
function SoundToggle() {
  const off = useSyncExternalStore(
    subscribeSoundsMuted,
    soundsMuted,
    () => false,
  );

  return (
    <button
      type="button"
      aria-pressed={off}
      aria-label={off ? "Activar el sonido" : "Silenciar el sonido"}
      title={off ? "Activar el sonido" : "Silenciar el sonido"}
      onClick={() => {
        if (!off) hush();
        setSoundsMuted(!off);
      }}
      className="text-text-secondary hover:text-foreground flex size-[42px] cursor-pointer items-center justify-center rounded-full bg-black/[0.05] transition-[color,background-color,scale] duration-200 hover:bg-black/[0.08] active:scale-95 dark:bg-white/[0.08] dark:hover:bg-white/[0.12]"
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
 * Talkeo's voice at the foot of the questions: the same glow the call has in
 * chat, rising from behind the way on. It follows the voice and nothing else,
 * so with nothing being said there is nothing to see.
 */
function QuestionsGlow({ shown }: { shown: boolean }) {
  const dark = useSyncExternalStore(
    watchTheme,
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );
  // The glow draws a stand-in movement when it is told somebody is talking
  // and has no meter to read. Here that would be a voice nobody hears, so it
  // waits for the meter, which exists from the first gesture on.
  const [heard, setHeard] = useState(false);
  useEffect(() => {
    if (heard) return;
    const look = setInterval(() => {
      if (voice().meter()) setHeard(true);
    }, 250);
    return () => clearInterval(look);
  }, [heard]);

  return (
    <VoiceGlow
      shown={shown && heard}
      talking
      talkingAloud
      micMeter={null}
      talkeoMeter={talkeoVoice}
      talkeoColor={dark ? undefined : CORNER_GLOW_ON_WHITE}
      shape="corner"
    />
  );
}

const talkeoVoice = () => voice().meter();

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

/** The first is said once, as the call opens; the rest take turns after it. */
const STATES = [
  "Iniciando llamada",
  "Conociéndote",
  "Preparando tu clase",
] as const;

/**
 * What Talkeo is doing, said under the orb. Placeholder states on a timer; the
 * line fades out, changes, and fades back in, and a slow sheen runs across it
 * while it stands. Mounted anew for each call, so each one opens on "starting".
 */
function Status() {
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(true);

  useEffect(() => {
    let swap: ReturnType<typeof setTimeout>;
    const tick = setInterval(() => {
      setShown(false);
      swap = setTimeout(() => {
        // Never back to the first: a call starts once.
        setIndex((value) => (value % (STATES.length - 1)) + 1);
        setShown(true);
      }, 260);
    }, 3200);
    return () => {
      clearInterval(tick);
      clearTimeout(swap);
    };
  }, []);

  return (
    <p
      aria-live="polite"
      className={cn(
        "shell-status mt-6 text-[14px] leading-5 font-[450] transition-[opacity,translate] duration-250",
        shown ? "opacity-100" : "translate-y-0.5 opacity-0",
      )}
    >
      {STATES[index]}
    </p>
  );
}
