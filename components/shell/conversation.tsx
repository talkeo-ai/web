"use client";

import { useLocale } from "next-intl";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import {
  openInterviewSession,
  type OpenedInterview,
} from "@/app/[locale]/(app)/onboarding/actions";
import { MicNotice } from "@/components/onboarding/mic-notice";
import { subscribeVoiceMuted, voiceMuted } from "@/lib/audio/voice-muted";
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
 * modos distintos"). Talkeo opens with its first line, said aloud; once it has
 * been said, the microphone is asked for, from a card over the field.
 */

/** The session in flight, so a remount joins it instead of opening a second. */
const opening = new Map<string, Promise<OpenedInterview>>();

export type CallControl = { start: () => void; hangUp: () => void };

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
  onCall: (inCall: boolean, control: CallControl) => void;
};

function Live({
  opened,
  shown,
  view,
  onCall,
}: Wired & { opened: OpenedInterview }) {
  const run = useInterview(opened);
  const { conversation, startCall, hangUp } = run;

  // The voice switch in the corner is the one for the whole onboarding; the
  // conversation follows it.
  const off = useSyncExternalStore(subscribeVoiceMuted, voiceMuted, () => false);
  useEffect(() => {
    if (off === run.voiceOn) run.toggleVoice();
  }, [off, run]);

  const inCall = run.inCall;
  useEffect(() => {
    onCall(inCall, { start: () => void startCall(), hangUp });
  }, [onCall, inCall, startCall, hangUp]);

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
      } else if (line.id === run.aloud && !run.playback.done) {
        line.spoken = run.playback.spokenWords;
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
    run.aloud,
    run.inCall,
    run.playback,
  ]);

  // The microphone is asked for once Talkeo's first line has been said
  // through, and never over a call or while it is still talking.
  const permission = useMicPermission();
  const greeted =
    conversation.thread.some((said) => said.from === "talkeo") && run.saidThrough;
  const [dismissed, setDismissed] = useState(false);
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
    onMute: run.toggleMic,
    connecting: run.connecting,
    // Out of a call, or out of one still opening: either way they said no, and
    // the call must not start by itself after that.
    onHangUp: () => {
      setDismissed(true);
      run.hangUp();
    },
    glow: run.glow,
    above: (
      <>
        <MicCard
          shown={asking && permission !== "granted"}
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
