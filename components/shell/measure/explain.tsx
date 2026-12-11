"use client";

import { ArrowUp, Mic, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
} from "react";

import {
  loudness,
  startDictation,
  type Dictation,
  type DictationEvents,
  type DictationFailure,
} from "@/lib/audio/dictation";
import type { ExplainCard } from "@/lib/measure/source";
import { cn } from "@/lib/utils";

import { BLUE_TEXT, FACE_IN_MS, SURFACE, reducedMotion } from "./look";

/** As long as an explanation of one word gets. The service takes no more. */
const LONGEST = 600;

const ASK_AGAIN = "Decilo de otra forma.";
const NOT_KNOWN = "No sé";
const PLACEHOLDER = "Explicala en español…";
/** The field's own words after the card is pulled right. */
const PLACEHOLDER_ASKED = "Escribí qué significa…";
const ASKED_MS = 3200;

/** The card above asks the bar to show where its meaning goes. */
export type ComposerHandle = { ask: () => void };
const COULD_NOT: Record<DictationFailure, string> = {
  refused: "No tengo permiso para el micrófono. Podés escribirlo.",
  "no microphone": "No encontré un micrófono. Podés escribirlo.",
  unavailable: "No pude escucharte. Podés escribirlo.",
};

/**
 * Where the preview's cards send a dictation: nowhere. The microphone button
 * is there and goes through its states, with a made-up voice, so the screen
 * can be looked at without a service.
 */
export const SAMPLE_DICTATION = "sample:dictation";

const EASE = "ease-[cubic-bezier(0.2,0.8,0,1)]";
const FOCUS_RING = "focus-visible:shadow-[0_0_0_3px_rgb(34_166_214/0.22)]";
/** How many bars the voice is drawn with while listening. */
const BARS = 36;
/** The field's type, shared with the copy that measures it. */
const FIELD_TEXT = "resize-none bg-transparent p-0 text-[16px] leading-6";
/** One line and two. The padding is around the field, so a scrolled line is cut at the edge of the text, never inside the bar. */
const FIELD_MIN = 24;
const FIELD_MAX = 48;

/**
 * The face of a card that asks what a word means: laid out like the card of
 * a bare word, the word in the same place and the question under it, so
 * going from one to the other only changes what is asked. The answer is
 * given under the card, in the composer, never on it.
 */
export function Explain({ card }: { card: ExplainCard }) {
  return (
    <div className={cn(SURFACE, "@container relative flex h-full flex-col overflow-hidden")}>
      {/* Swiped left for "No sé": the faint red of a no; pulled right, the
          screen's blue. As strong as the hand is sure. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[#e0241b]/[0.07] will-change-[opacity]"
        style={{ opacity: "var(--to-no, 0)" }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[#22a6d6]/[0.08] will-change-[opacity]"
        style={{ opacity: "var(--to-yes, 0)" }}
      />
      <div
        className="relative flex flex-1 flex-col p-[22px]"
        style={{ animation: `card-focus ${FACE_IN_MS}ms var(--ease-entrance) 40ms backwards` }}
      >
        {/* The height of the tags row of a bare word, so the word sits where it sat. */}
        <div aria-hidden className="h-[24px]" />
        <div className="mt-[18%]">
          <p
            lang="en"
            className="font-heading text-foreground leading-[1.02] font-medium tracking-[-0.035em]"
            style={{ fontSize: `min(46px, calc((100cqw - 44px) / ${card.word.length * 0.54}))` }}
          >
            {card.word}
          </p>
          {/* The same word again says so in the place of the question: both are
              always here and cross-fade, so neither pops. */}
          <div className="mt-6 grid text-[16px] leading-snug">
            <p
              aria-hidden={card.askAgain === true}
              className={cn(
                "text-text-secondary col-start-1 row-start-1 transition-[opacity,scale] duration-200",
                card.askAgain && "scale-[0.98] opacity-0",
              )}
            >
              ¿Qué significa?
            </p>
            <p
              aria-hidden={card.askAgain !== true}
              className={cn(
                BLUE_TEXT,
                "col-start-1 row-start-1 transition-[opacity,scale] duration-200",
                !card.askAgain && "scale-[0.98] opacity-0",
              )}
            >
              {ASK_AGAIN}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Where the meaning of the card on top is typed or said, under the card, in
 * the place the round answers of a bare word have. One bar, and its right
 * end is what can be done now: "No sé" while it is empty, send once there
 * is something to send. Pressing the microphone turns the whole bar into the
 * recording: close, the time, the voice as it comes, and send. Closing keeps
 * what was heard in the field.
 *
 * While listening the words are not shown as they come (a line rewriting
 * itself under somebody talking pulls their eyes away from what they are
 * saying). They land in the field when the microphone stops, where they can
 * be fixed before sending. Sending while it is still on waits for the last
 * words instead of cutting them.
 *
 * Nothing says whether the explanation was right.
 */
export function ExplainComposer({
  card,
  live,
  dictation,
  onSend,
  onSkip,
  onDraft,
  onTouch,
  onListen,
  ref,
}: {
  ref?: Ref<ComposerHandle>;
  card: ExplainCard | null;
  /** There is a card to answer. Off, it was answered or the next is on its way. */
  live: boolean;
  /** Where a dictation is sent, or null where there is nowhere: typing only. */
  dictation: string | null;
  onSend: (text: string, via: "typed" | "spoken") => void;
  /** "No sé". */
  onSkip: () => void;
  /** Whether the field is empty, or being listened into: the card may be swiped away only then. */
  onDraft?: (empty: boolean) => void;
  /** The person is doing something with the card, whether or not it ends up sent. */
  onTouch: () => void;
  /** The microphone is about to open: whatever is being said aloud stops. */
  onListen: () => void;
}) {
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  /** The microphone was stopped and the last words are still on their way. */
  const [settling, setSettling] = useState(false);
  const [failure, setFailure] = useState<DictationFailure | null>(null);
  const [sent, setSent] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const bar = useRef<HTMLDivElement>(null);
  /** Pointed at: the empty field says, in the screen's blue, what goes in it. */
  const [asked, setAsked] = useState(false);
  const askedFor = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(askedFor.current), []);
  // The card was pulled right, as if it were known: the bar shakes once, the
  // way a field that wants something does on a phone, and takes the keyboard.
  useImperativeHandle(ref, () => ({
    ask: () => {
      if (sent || !live || listening) return;
      // Called from the hand letting go of the card: a phone raises its
      // keyboard only for a focus given in a gesture.
      field.current?.focus({ preventScroll: true });
      setAsked(true);
      clearTimeout(askedFor.current);
      askedFor.current = setTimeout(() => setAsked(false), ASKED_MS);
      if (reducedMotion()) return;
      bar.current?.animate(
        { translate: ["0", "-7px", "6px", "-4px", "3px", "-1px", "0"] },
        { duration: 420, easing: "ease-out" },
      );
    },
  }));
  /** Whether what is in the field is as it was heard, or was typed or touched since. */
  const spoken = useRef(false);
  const hearing = useRef<Dictation | null>(null);
  /** Send was pressed while still listening: it goes as soon as the last words land. */
  const sendWhenHeard = useRef(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const mirror = useRef<HTMLTextAreaElement>(null);
  const wave = useRef<HTMLDivElement>(null);
  const [fieldHeight, setFieldHeight] = useState(FIELD_MIN);

  // One line to two, and past two it scrolls inside: the bar never grows
  // more than a line, so nothing above it moves.
  useLayoutEffect(() => {
    const needed = mirror.current?.scrollHeight ?? FIELD_MIN;
    setFieldHeight(Math.min(FIELD_MAX, Math.max(FIELD_MIN, needed)));
  }, [text]);

  const send = useCallback(
    (what: string) => {
      const said = what.trim().slice(0, LONGEST);
      if (!said || sent) return;
      setSent(true);
      field.current?.blur();
      onSend(said, spoken.current ? "spoken" : "typed");
    },
    [onSend, sent],
  );

  // A microphone left open behind a card that left is the worst thing this
  // screen could do.
  useEffect(() => {
    if (live) return;
    hearing.current?.cancel();
    hearing.current = null;
  }, [live]);
  useEffect(
    () => () => {
      hearing.current?.cancel();
      hearing.current = null;
    },
    [],
  );

  // With a keyboard at hand the field is ready to type in as the card
  // settles. Not on a touch screen, where focusing it would raise the
  // keyboard over a card the person may want to speak to, unless the service
  // offered typing because speaking was not being read.
  const typingFirst = card?.offerTyping === true;
  useEffect(() => {
    if (!live || !(typingFirst || window.matchMedia("(pointer: fine)").matches)) return;
    const focus = setTimeout(() => field.current?.focus({ preventScroll: true }), FACE_IN_MS);
    return () => clearTimeout(focus);
  }, [live, typingFirst]);

  // The voice, as bars that scroll in from the right: written straight to
  // the bars on every frame, nothing else is drawn again for it.
  useEffect(() => {
    if (!listening) return;
    let frame = 0;
    let last = 0;
    const levels: number[] = Array.from({ length: BARS }, () => 0);
    const started = performance.now();
    const draw = (now: number) => {
      // An open microphone is somebody answering, however quiet they are.
      onTouch();
      if (now - last > 70) {
        last = now;
        levels.shift();
        levels.push(hearing.current?.level() ?? 0);
        const bars = wave.current?.children;
        if (bars) {
          for (let i = 0; i < bars.length; i++) {
            (bars[i] as HTMLElement).style.scale = `1 ${Math.max(0.12, Math.min(1, levels[i]! * 1.6))}`;
          }
        }
        setSeconds(Math.floor((now - started) / 1000));
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    const bars = wave.current;
    return () => {
      cancelAnimationFrame(frame);
      for (const bar of Array.from(bars?.children ?? [])) (bar as HTMLElement).style.scale = "1 0.12";
    };
  }, [listening, onTouch]);

  const listen = () => {
    if (!dictation || sent || listening || !live) return;
    onListen();
    onTouch();
    setFailure(null);
    setSeconds(0);
    setListening(true);
    const before = text.trim();
    const events: DictationEvents = {
      onHeard: () => onTouch(),
      onEnd: (heard, why) => {
        hearing.current = null;
        setListening(false);
        setSettling(false);
        const all = [before, heard].filter(Boolean).join(" ");
        if (heard) {
          spoken.current = before === "";
          setText(all);
        }
        // Said only when nothing was heard: a dictation that gave its words
        // and then dropped is a dictation that worked.
        if (why && !heard) setFailure(why);
        if (sendWhenHeard.current) {
          sendWhenHeard.current = false;
          send(all);
        } else if (window.matchMedia("(pointer: fine)").matches) {
          field.current?.focus({ preventScroll: true });
        }
      },
    };
    // Asked for here, in the press, with nothing awaited before it: a
    // browser only shows the microphone prompt to a gesture.
    const started =
      dictation === SAMPLE_DICTATION
        ? Promise.resolve(sampleDictation(events))
        : startDictation(dictation, events);
    void started.then((open) => {
      hearing.current = open;
    });
  };
  const stopListening = () => {
    setSettling(true);
    hearing.current?.stop();
  };

  const submit = () => {
    if (listening) {
      sendWhenHeard.current = true;
      stopListening();
      return;
    }
    send(text);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    } else if (event.key === "Escape") {
      event.currentTarget.blur();
    }
  };

  const has = text.trim() !== "";
  const empty = !has && !listening;
  useEffect(() => onDraft?.(empty), [empty, onDraft]);
  const off = sent || !live;

  return (
    // The room of the bar at two lines and the line under it, taken from the
    // start: the bar grows into it and the card above never changes size.
    // Set off from the card by more than the round answers are, so it reads as
    // its own piece, and wider than the card by 32px a side (Joaquin, 10/dic):
    // the field has room, and the step is clear enough to read as meant.
    <div className="flex h-[134px] w-full max-w-[384px] flex-col items-center pt-8">
      <div
        ref={bar}
        data-slot="explain-field"
        data-listening={listening ? "true" : "false"}
        onKeyDown={(event) => listening && event.key === "Escape" && stopListening()}
        className={cn(
          // The card's own corners: a bar that grows to two lines stays the
          // same shape instead of turning from a pill into a lozenge.
          // A white bar on a white page has to be told apart by its edge: a
          // firmer hairline than the card's, and a close, defined shadow
          // instead of a wide soft one, so it reads as a thing to use.
          "bg-card border-border-strong relative w-full rounded-[20px] border",
          "shadow-[0_1px_2px_rgb(0_0_0/0.06),0_4px_14px_-4px_rgb(0_0_0/0.10)]",
          "dark:shadow-[0_1px_3px_rgb(0_0_0/0.4),0_6px_18px_-6px_rgb(0_0_0/0.6)]",
          "transition-[border-color,box-shadow] duration-200",
          !listening &&
            cn(
              "hover:border-foreground/20",
              // In use: a darker edge and a faint ring, the way a focused
              // field looks in a system form.
              "focus-within:border-foreground/30 focus-within:shadow-[0_0_0_3px_rgb(0_0_0/0.05),0_4px_14px_-4px_rgb(0_0_0/0.10)]",
              "dark:focus-within:shadow-[0_0_0_3px_rgb(255_255_255/0.08),0_6px_18px_-6px_rgb(0_0_0/0.6)]",
            ),
        )}
      >
        {/* Typing: the field, the microphone, and the end of the bar. */}
        <div
          inert={listening}
          className={cn(
            "flex items-end gap-1.5 py-[6px] pr-[6px] pl-4 transition-[opacity,scale] duration-200",
            EASE,
            listening && "scale-[0.98] opacity-0",
          )}
        >
          <div className="relative min-w-0 flex-1 py-[7px]">
            {/* The same text, out of sight, to know the height it takes: the
                field is given that height, so it can ease into it. */}
            <textarea
              ref={mirror}
              aria-hidden
              tabIndex={-1}
              readOnly
              rows={1}
              value={text}
              className={cn(
                FIELD_TEXT,
                "pointer-events-none invisible absolute inset-x-0 top-0 h-0 overflow-hidden",
              )}
            />
            <textarea
              ref={field}
              rows={1}
              value={text}
              maxLength={LONGEST}
              disabled={off}
              onChange={(event) => {
                spoken.current = false;
                setText(event.target.value);
                onTouch();
              }}
              onKeyDown={onKeyDown}
              aria-label={card ? `Qué significa ${card.word}` : "Qué significa"}
              placeholder={asked ? PLACEHOLDER_ASKED : PLACEHOLDER}
              enterKeyHint="send"
              autoCapitalize="sentences"
              autoComplete="off"
              style={{ height: fieldHeight }}
              className={cn(
                FIELD_TEXT,
                "text-foreground block w-full outline-none select-text placeholder:transition-colors placeholder:duration-300",
                asked ? "placeholder:text-[#0f6f96] dark:placeholder:text-[#7fd3f0]" : "placeholder:text-text-tertiary",
                "overflow-y-auto overscroll-contain [scrollbar-width:thin]",
                "transition-[height] duration-200",
                EASE,
              )}
            />
          </div>
          {dictation && (
            <IconButton
              label="Decirlo"
              disabled={off}
              onClick={listen}
              className="text-text-secondary hover:text-foreground hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
            >
              <Mic aria-hidden className="size-[18px]" strokeWidth={2} />
            </IconButton>
          )}
          {/* The end of the bar is what can be done now: pass while it is
              empty, send once there is something. One button that changes
              its width, so the two never sit side by side. */}
          <button
            type="button"
            disabled={off}
            onClick={has ? submit : onSkip}
            aria-label={has ? "Enviar" : NOT_KNOWN}
            data-slot={has ? "explain-send" : "explain-skip"}
            className={cn(
              "relative flex h-[38px] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full outline-none",
              "transition-[width,background-color,color,scale] duration-300 active:scale-[0.96] disabled:cursor-default",
              EASE,
              FOCUS_RING,
              has
                ? "bg-foreground text-background w-[38px] hover:opacity-90"
                : // The soft red of "No la conozco" on the cards before: on this
                  // screen that colour already says no.
                  "w-[62px] text-[#dc2b21] bg-[#e0241b]/[0.12] hover:bg-[#e0241b]/[0.18] dark:text-[#ff7a70] dark:bg-[#e0241b]/[0.22] dark:hover:bg-[#e0241b]/[0.3]",
            )}
            // As the card is dragged left the button grows and fills, the way
            // "No la conozco" does under a bare word (`--no` comes from the row).
            style={has ? undefined : { scale: "calc(1 + var(--no, 0) * 0.12)" }}
          >
            <span
              aria-hidden
              className={cn(
                "absolute text-[13px] font-medium whitespace-nowrap transition-[opacity,scale] duration-200",
                has && "scale-75 opacity-0",
              )}
            >
              {NOT_KNOWN}
            </span>
            {!has && (
              <span
                aria-hidden
                className="absolute inset-0 flex items-center justify-center rounded-full bg-[#e0241b] text-[13px] font-medium whitespace-nowrap text-white transition-opacity duration-[var(--answers-ease,150ms)]"
                style={{ opacity: "var(--no, 0)" }}
              >
                {NOT_KNOWN}
              </span>
            )}
            <ArrowUp
              aria-hidden
              className={cn(
                "absolute size-[18px] transition-[opacity,scale] duration-200",
                !has && "scale-50 opacity-0",
              )}
              strokeWidth={2.4}
            />
          </button>
        </div>

        {/* Listening: the same bar, turned into the recording. */}
        <div
          inert={!listening}
          className={cn(
            "absolute inset-0 flex items-center gap-2 px-[7px] transition-[opacity,scale] duration-200",
            EASE,
            !listening && "pointer-events-none scale-[0.98] opacity-0",
          )}
        >
          {/* Closes the microphone and keeps what was heard in the field,
              where it can be fixed or erased: there is no separate stop. */}
          <IconButton
            label="Dejar de escuchar"
            disabled={settling}
            onClick={stopListening}
            className="text-text-secondary hover:text-foreground hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
          >
            <X aria-hidden className="size-[18px]" strokeWidth={2} />
          </IconButton>
          <span className="flex shrink-0 items-center gap-1.5 text-[13px] font-medium tabular-nums">
            <span
              aria-hidden
              className="size-[6px] animate-pulse rounded-full bg-[#e0241b]"
            />
            <span className="text-text-secondary">
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
            </span>
          </span>
          <div
            ref={wave}
            aria-hidden
            className="flex h-6 min-w-0 flex-1 items-center justify-between gap-[2px]"
          >
            {Array.from({ length: BARS }, (_, i) => (
              <span
                key={i}
                className="bg-foreground/70 h-full w-[2px] shrink-0 rounded-full transition-[scale] duration-75"
                style={{ scale: "1 0.12" }}
              />
            ))}
          </div>
          <IconButton
            label="Enviar"
            disabled={settling}
            onClick={submit}
            className="bg-foreground text-background hover:opacity-90"
          >
            <ArrowUp aria-hidden className="size-[18px]" strokeWidth={2.4} />
          </IconButton>
        </div>
      </div>

      {/* Under the bar only what could not be done. Always here, so it has a
          way in and a way out. */}
      <div className="mt-2.5 grid min-h-4 text-center text-[12px] leading-4">
        <p
          role="status"
          className={cn(
            BLUE_TEXT,
            "col-start-1 row-start-1 transition-[opacity,scale] duration-200",
            failure === null && "scale-[0.98] opacity-0",
          )}
        >
          {failure ? COULD_NOT[failure] : ""}
        </p>
      </div>
    </div>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  className,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "flex size-[38px] shrink-0 cursor-pointer items-center justify-center rounded-full outline-none",
        "transition-[background-color,color,scale,opacity] duration-200 active:scale-[0.94] disabled:cursor-default disabled:opacity-50",
        FOCUS_RING,
        className,
      )}
    >
      {children}
    </button>
  );
}

/** A made-up voice for the preview: a level that moves like speech, and a sentence. */
function sampleDictation(events: DictationEvents): Dictation {
  let over = false;
  let stream: MediaStream | null = null;
  let context: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  const samples = new Float32Array(1024);
  const release = () => {
    stream?.getTracks().forEach((track) => track.stop());
    void context?.close().catch(() => {});
    stream = null;
    context = null;
    analyser = null;
  };
  const end = (text: string, failure?: DictationFailure) => {
    if (over) return;
    over = true;
    release();
    setTimeout(() => events.onEnd(text, failure), 350);
  };
  // The real microphone, so the voice drawn is the person's own: only the
  // words are made up, because hearing them takes the service.
  void navigator.mediaDevices
    .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
    .then((open) => {
      if (over) return open.getTracks().forEach((track) => track.stop());
      stream = open;
      context = new AudioContext();
      analyser = context.createAnalyser();
      analyser.fftSize = samples.length;
      context.createMediaStreamSource(open).connect(analyser);
    })
    .catch((error: unknown) => {
      const name = error instanceof Error ? error.name : "";
      end("", name === "NotAllowedError" || name === "SecurityError" ? "refused" : "no microphone");
    });
  const tick = setInterval(() => !over && events.onHeard({ settled: "", guess: "" }), 500);
  return {
    stop: () => {
      clearInterval(tick);
      end("Pedir algo prestado, que te lo den por un tiempo y después lo devolvés.");
    },
    cancel: () => {
      clearInterval(tick);
      over = true;
      release();
    },
    level: () => {
      if (!analyser) return 0;
      analyser.getFloatTimeDomainData(samples);
      return loudness(samples);
    },
  };
}
