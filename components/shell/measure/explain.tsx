"use client";

import { ArrowUp, Mic, Square } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";

import {
  startDictation,
  textOf,
  type Dictation,
  type DictationFailure,
} from "@/lib/audio/dictation";
import type { ExplainCard } from "@/lib/measure/source";
import { cn } from "@/lib/utils";

import { BLUE_TEXT, FACE_IN_MS, QUIET_TEXT, SURFACE } from "./look";

/** As long as an explanation of one word gets. The service takes no more. */
const LONGEST = 600;

const HINT = "En español está bien.";
const HINT_TYPING = "Escribilo con tus palabras. En español está bien.";
const ASK_AGAIN = "Decilo de otra forma.";
const COULD_NOT: Record<DictationFailure, string> = {
  refused: "No tengo permiso para el micrófono. Podés escribirlo.",
  "no microphone": "No encontré un micrófono. Podés escribirlo.",
  unavailable: "No pude escucharte. Podés escribirlo.",
};

/**
 * The face of a card that asks what a word means, in the person's own words:
 * the word, and under it one field that is typed in or spoken into, and sent.
 *
 * Speaking fills the same field typing does, as it is heard, so what is sent
 * is always what is on screen: somebody can say it, see that a word came out
 * wrong, and fix it before sending. The microphone goes off by itself when
 * they stop talking, and sending while it is still on waits for the last
 * words instead of cutting them.
 *
 * Nothing says whether the explanation was right.
 */
export function Explain({
  card,
  live,
  dictation,
  onSend,
  onTouch,
  onListen,
}: {
  card: ExplainCard;
  /** The one being played. Off, it was answered and is on its way out. */
  live: boolean;
  /** Where a dictation is sent, or null where there is nowhere: typing only. */
  dictation: string | null;
  onSend: (text: string, via: "typed" | "spoken") => void;
  /** The person is doing something with the card, whether or not it ends up sent. */
  onTouch: () => void;
  /** The microphone is about to open: whatever is being said aloud stops. */
  onListen: () => void;
}) {
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [failure, setFailure] = useState<DictationFailure | null>(null);
  const [sent, setSent] = useState(false);
  /** Whether what is in the field is as it was heard, or was typed or touched since. */
  const spoken = useRef(false);
  /** What was in the field before the last dictation, and whether the field is
   * still exactly what that dictation left. Saying it again replaces what was
   * said, instead of stacking a second take after the first. */
  const beforeHeard = useRef("");
  const asHeard = useRef(false);
  const hearing = useRef<Dictation | null>(null);
  /** Send was pressed while still listening: it goes as soon as the last words land. */
  const sendWhenHeard = useRef(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const meter = useRef<HTMLSpanElement>(null);

  const send = useCallback(
    (what: string) => {
      const said = what.trim().slice(0, LONGEST);
      if (!said || sent) return;
      setSent(true);
      // The keyboard goes down with the answer, so it is already gone when
      // the next card takes this one's place and nothing below it moves.
      field.current?.blur();
      onSend(said, spoken.current ? "spoken" : "typed");
    },
    [onSend, sent],
  );

  // A card that is no longer the one being played stops listening, and so
  // does one that goes away: a microphone left open behind a card that left
  // is the worst thing this screen could do.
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
  const typingFirst = card.offerTyping === true;
  useEffect(() => {
    if (!live || !(typingFirst || window.matchMedia("(pointer: fine)").matches)) return;
    const focus = setTimeout(() => field.current?.focus({ preventScroll: true }), FACE_IN_MS);
    return () => clearTimeout(focus);
  }, [live, typingFirst]);

  // How loud the microphone is, drawn straight onto the ring around its
  // button: it changes on every frame and nothing else needs to be drawn
  // again for it.
  useEffect(() => {
    if (!listening) return;
    let frame = 0;
    const draw = () => {
      // An open microphone is somebody answering, however quiet they are:
      // nothing should speak up over it because the card looks idle.
      onTouch();
      meter.current?.style.setProperty("--level", String(hearing.current?.level() ?? 0));
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    const ring = meter.current;
    return () => {
      cancelAnimationFrame(frame);
      ring?.style.setProperty("--level", "0");
    };
  }, [listening, onTouch]);

  const listen = () => {
    if (!dictation || sent || listening) return;
    onListen();
    onTouch();
    setFailure(null);
    setListening(true);
    const before = asHeard.current ? beforeHeard.current : text.trim();
    beforeHeard.current = before;
    // Asked for here, in the press, with nothing awaited before it: a
    // browser only shows the microphone prompt to a gesture.
    void startDictation(dictation, {
      onHeard: (heard) => {
        onTouch();
        spoken.current = before === "";
        asHeard.current = true;
        setText([before, textOf(heard)].filter(Boolean).join(" "));
      },
      onEnd: (heard, why) => {
        hearing.current = null;
        setListening(false);
        const all = [before, heard].filter(Boolean).join(" ");
        if (heard) {
          spoken.current = before === "";
          asHeard.current = true;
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
    }).then((started) => {
      hearing.current = started;
    });
  };
  const stopListening = () => hearing.current?.stop();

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
  const off = sent || !live;

  return (
    <div className={cn(SURFACE, "@container relative flex h-full flex-col overflow-hidden")}>
      <div
        className="relative flex min-h-0 flex-1 flex-col p-[18px] @[260px]:p-[22px]"
        style={{ animation: `card-focus ${FACE_IN_MS}ms var(--ease-entrance) 40ms backwards` }}
      >
        {/* The same word again says so in the place of the question: both are
            always here and cross-fade, so neither pops. */}
        <div className="grid text-[13px] leading-4 font-medium">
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
        <p
          lang="en"
          className="font-heading text-foreground mt-2 leading-[1.05] font-medium tracking-[-0.03em]"
          style={{ fontSize: `min(40px, calc((100cqw - 44px) / ${card.word.length * 0.54}))` }}
        >
          {card.word}
        </p>

        <div className="mt-auto pt-3">
          <div
            data-slot="explain-field"
            data-listening={listening ? "true" : "false"}
            className={cn(
              "flex flex-col rounded-[16px] border px-3 pt-2.5 pb-2",
              "transition-[border-color,background-color,box-shadow] duration-200",
              listening
                ? "border-[#22a6d6]/70 bg-[#22a6d6]/[0.05] shadow-[0_0_0_3px_rgb(34_166_214/0.14)]"
                : "border-border bg-surface-secondary focus-within:border-border-strong",
            )}
          >
            <textarea
              ref={field}
              rows={2}
              value={text}
              maxLength={LONGEST}
              readOnly={listening}
              disabled={off}
              onChange={(event) => {
                spoken.current = false;
                asHeard.current = false;
                setText(event.target.value);
                onTouch();
              }}
              onKeyDown={onKeyDown}
              aria-label={`Qué significa ${card.word}`}
              placeholder={listening ? "Te escucho…" : "Decilo o escribilo con tus palabras"}
              enterKeyHint="send"
              autoCapitalize="sentences"
              autoComplete="off"
              className={cn(
                "text-foreground placeholder:text-text-tertiary w-full resize-none bg-transparent",
                "field-sizing-content max-h-[96px] min-h-[48px] text-[16px] leading-6 outline-none select-text",
              )}
            />
            <div className="mt-1 flex items-center justify-end gap-2">
              {dictation && (
                <button
                  type="button"
                  disabled={off}
                  onClick={listening ? stopListening : listen}
                  aria-pressed={listening}
                  aria-label={listening ? "Dejar de escuchar" : "Decirlo"}
                  data-slot="explain-mic"
                  className={cn(
                    "relative flex size-9 cursor-pointer items-center justify-center rounded-full outline-none",
                    "transition-[background-color,color,scale] duration-200 active:scale-[0.94]",
                    "focus-visible:shadow-[0_0_0_3px_rgb(34_166_214/0.22)] disabled:cursor-default",
                    listening
                      ? "bg-[#22a6d6] text-white"
                      : "text-foreground bg-black/[0.06] hover:bg-black/[0.1] dark:bg-white/[0.1] dark:hover:bg-white/[0.16]",
                  )}
                >
                  {/* How loud they are, as a ring that swells with the voice. */}
                  <span
                    ref={meter}
                    aria-hidden
                    className={cn(
                      "pointer-events-none absolute inset-0 rounded-full bg-[#22a6d6]/25",
                      "transition-[opacity,scale] duration-100 ease-out",
                      listening ? "opacity-100" : "opacity-0",
                    )}
                    style={{ scale: "calc(1 + var(--level, 0) * 0.7)" }}
                  />
                  {/* Both icons are always here and trade places, so the
                      change has a way in and a way out. */}
                  <Mic
                    aria-hidden
                    className={cn(
                      "absolute size-[18px] transition-[opacity,scale] duration-200",
                      listening && "scale-50 opacity-0",
                    )}
                    strokeWidth={2.2}
                  />
                  <Square
                    aria-hidden
                    className={cn(
                      "absolute size-[13px] fill-current transition-[opacity,scale] duration-200",
                      !listening && "scale-50 opacity-0",
                    )}
                    strokeWidth={0}
                  />
                </button>
              )}
              <button
                type="button"
                disabled={off || !has}
                onClick={submit}
                aria-label="Enviar"
                data-slot="explain-send"
                className={cn(
                  "flex size-9 cursor-pointer items-center justify-center rounded-full outline-none",
                  "transition-[background-color,color,scale,opacity] duration-200 active:scale-[0.94]",
                  "focus-visible:shadow-[0_0_0_3px_rgb(34_166_214/0.22)] disabled:cursor-default",
                  has
                    ? "bg-foreground text-background hover:opacity-90"
                    : "text-text-tertiary bg-black/[0.04] dark:bg-white/[0.06]",
                )}
              >
                <ArrowUp aria-hidden className="size-[18px]" strokeWidth={2.4} />
              </button>
            </div>
          </div>

          {/* One line under the field: what can be done, or what could not.
              Both are always here and cross-fade, so neither pops. */}
          <div className="mt-2 grid text-[12px] leading-4">
            <p
              aria-hidden={failure !== null}
              className={cn(
                QUIET_TEXT,
                "col-start-1 row-start-1 transition-[opacity,scale] duration-200",
                failure !== null && "scale-[0.98] opacity-0",
              )}
            >
              {typingFirst ? HINT_TYPING : HINT}
            </p>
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
      </div>
    </div>
  );
}
