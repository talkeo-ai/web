"use client";

import { useLocale } from "next-intl";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import {
  openInterviewSession,
  type OpenedInterview,
} from "@/app/[locale]/(app)/onboarding/actions";
import { MicNotice } from "@/components/onboarding/mic-notice";
import { heardSoFar } from "@/lib/onboarding/conversation";
import { useInterview } from "@/lib/onboarding/use-interview";
import type { Locale } from "@/lib/i18n/routing";

import { MicCard, useMicPermission } from "./mic-card";
import type { ChatLine, ChatView } from "./shell-mock";

/**
 * The conversation stage, wired to the Core: one thread, typed or spoken.
 *
 * Typing talks to the Core over its socket and no room exists. Calling opens
 * the room, which hears them and says the Core's turns; hanging up closes it
 * and the thread carries on in writing (Joaquin, 20/dic: "un mismo hilo, dos
 * modos distintos"). Talkeo opens with its first line, in writing; once it has
 * written it out, the microphone is asked for, from a card over the field.
 */

/** The session in flight, so a remount joins it instead of opening a second. */
const opening = new Map<string, Promise<OpenedInterview>>();

export type CallControl = {
  start: () => void;
  /** Ends the call, or gives up on one still opening. */
  hangUp: () => void;
  toggleMute: () => void;
};

/** What the call's card in the corner draws. */
export type CallState = {
  inCall: boolean;
  /** They asked for a call and nobody can hear them yet. */
  connecting: boolean;
  muted: boolean;
};

export const NO_CALL: CallState = {
  inCall: false,
  connecting: false,
  muted: false,
};

export function Conversation({
  fresh,
  ...props
}: Wired & {
  /** The preview's: a new throwaway conversation each time this mounts. */
  fresh?: boolean;
}) {
  const locale = useLocale() as Locale;
  const [opened, setOpened] = useState<OpenedInterview | null>(null);
  // Kept across the development double mount, so that one still joins.
  const [key] = useState(() => (fresh ? crypto.randomUUID() : locale));
  useEffect(() => {
    let live = true;
    const already = opening.get(key) ?? openInterviewSession(locale);
    opening.set(key, already);
    void already.then((session) => live && setOpened(session));
    return () => {
      live = false;
    };
  }, [key, locale]);
  if (!opened) return props.view({ messages: [], onSend: () => {} });
  return <Live opened={opened} {...props} />;
}

type Wired = {
  /** The stage is on screen. */
  shown: boolean;
  /** Draws the conversation: the same view the preview uses. */
  view: (
    given: Pick<Parameters<typeof ChatView>[0], "messages" | "onSend"> &
      Partial<Parameters<typeof ChatView>[0]>,
  ) => ReactNode;
  /** The call's state, for the controls that live outside the conversation. */
  onCall: (state: CallState, control: CallControl | null) => void;
};

function Live({
  opened,
  shown,
  view,
  onCall,
}: Wired & { opened: OpenedInterview }) {
  // Written, Talkeo makes no sound; it talks in a call (Joaquin, 1/jan, who had
  // asked for the opposite before).
  const run = useInterview(opened, { spokenInWriting: false });
  const { conversation, startCall, hangUp, toggleMic } = run;

  const [dismissed, setDismissed] = useState(false);
  const { inCall, connecting, micMuted } = run;
  useEffect(() => {
    onCall(
      { inCall, connecting, muted: micMuted },
      {
        start: () => void startCall(),
        // Out of a call, or out of one still opening: either way they said no,
        // and the call must not start by itself after that.
        hangUp: () => {
          setDismissed(true);
          hangUp();
        },
        toggleMute: toggleMic,
      },
    );
  }, [onCall, inCall, connecting, micMuted, startCall, hangUp, toggleMic]);
  // Gone, its controls go with it: what is drawn next has its own, or none.
  useEffect(() => () => onCall(NO_CALL, null), [onCall]);

  const heard = heardSoFar(conversation.transcript);
  /** How many of those words the transcription will not revise. */
  const firm = conversation.transcript.settled.split(/\s+/).filter(Boolean).length;
  const messages = useMemo<ChatLine[]>(() => {
    const lines: ChatLine[] = conversation.thread.map((said) => ({
      id: said.id,
      from: said.from,
      text: said.text,
    }));
    if (conversation.turn?.text) {
      lines.splice(conversation.turn.at, 0, {
        id: conversation.turn.id,
        from: "talkeo",
        text: conversation.turn.text,
      });
    }
    // Under the id it will have once it is theirs in the thread: the bubble is
    // the same one before and after, and it used to be swapped for a new one
    // the moment they finished, which read as a blink (Joaquin, 20/dic).
    if (heard) {
      lines.push({
        id: `you-${conversation.thread.length}`,
        from: "you",
        text: heard,
        firm,
      });
    }
    // Said aloud, the line shows how far the voice has got: what is still to
    // be said is lighter, like ChatGPT's voice mode (Joaquin, 20/dic). Only the
    // turn being heard, and only while it is.
    // In a call the room says how far it has played. A turn they cut keeps
    // what was never said lighter, so it reads as not heard.
    for (const line of lines) {
      if (line.from !== "talkeo") continue;
      const cutAt = conversation.cuts[line.id];
      if (cutAt !== undefined) line.spoken = cutAt;
      else if (run.inCall && conversation.heard?.turn === line.id) {
        line.spoken = conversation.heard.words;
      }
    }
    return lines;
  }, [
    conversation.thread,
    conversation.turn,
    conversation.cuts,
    conversation.heard,
    heard,
    firm,
    run.inCall,
  ]);

  // The microphone is asked for once Talkeo's first line has been said
  // through, and never over a call or while it is still talking.
  const permission = useMicPermission();
  const greeted =
    conversation.thread.some((said) => said.from === "talkeo") && run.saidThrough;
  // Once a call has started on this visit the card has done its job: after a
  // hang-up the way back in is the call button, not the card again.
  const [hadCall, setHadCall] = useState(false);
  if (run.inCall && !hadCall) setHadCall(true);
  const asking = shown && greeted && !run.inCall && !dismissed && !hadCall;

  // Allowed before: no card, the call starts by itself once Talkeo has spoken.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!asking || autoStarted.current || permission !== "granted") return;
    autoStarted.current = true;
    void startCall();
  }, [asking, permission, startCall]);

  return view({
    messages,
    onSend: (text) => run.say(text),
    inCall: run.inCall,
    muted: run.micMuted,
    connecting: run.connecting,
    glow: run.glow,
    above: (
      <>
        <MicCard
          // Not over the browser's own prompt, nor while the line opens.
          shown={asking && !connecting && permission !== "granted"}
          permission={permission}
          onAllow={() => void run.startCall()}
          onClose={() => setDismissed(true)}
        />
        {/* What the card does not already say: a missing or busy microphone,
            or a room that did not let them in. */}
        {run.callNotice &&
        !(
          run.callNotice.from === "mic" &&
          (run.callNotice.refusal === "denied" ||
            run.callNotice.refusal === "blocked")
        ) ? (
          <MicNotice notice={run.callNotice} className="mb-2" />
        ) : null}
      </>
    ),
  });
}
