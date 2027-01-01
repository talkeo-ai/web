"use server";

import { after } from "next/server";

import { core } from "@/core";
import {
  isCoreError,
  type InterviewCard,
  type TalkeoTurn,
} from "@/core/contracts";
import type { Locale } from "@/lib/i18n/routing";

import {
  knownSession,
  newPreviewSession,
  newSession,
  previewing,
  previewSession,
} from "./session";

/**
 * Opening the conversation, or picking it back up.
 *
 * A Server Action rather than a Route Handler because it is a mutation the
 * screen drives, and because it has to set a cookie — which a Server Component
 * cannot do. The cookie is the only thing that makes leaving and coming back
 * land in the same conversation instead of starting a second one.
 *
 * What comes back is the service's side of resuming: where the interview is,
 * which cards are up, and what it last said. The thread itself does not — the
 * port is explicit that the transcript never leaves the service, so what a
 * screen redraws it from is its own cache.
 */

export type OpenedInterview = {
  sessionId: string;
  stage: number;
  stagesTotal: number;
  cards: InterviewCard[];
  closed: boolean;
  name: string;
  lastTurn: TalkeoTurn | null;
};

export async function openInterviewSession(
  locale: Locale,
): Promise<OpenedInterview> {
  // The preview opens a new throwaway conversation on every visit to the
  // call, and leaves the run in use as it was.
  if (await previewing()) {
    const { session_id, flow } = await newPreviewSession(locale);
    return opened(session_id, flow.display_name);
  }

  const known = await knownSession();

  if (known) {
    const resumed = await resume(known);
    // A session the service has never heard of is one from another deployment,
    // or one whose database was reset. Starting a new one beats showing an
    // error about an id nobody typed.
    if (resumed) {
      after(() => wakeRoom(known));
      return resumed;
    }
  }

  const { session_id, flow } = await newSession(locale);
  return opened(session_id, flow.display_name);
}

/**
 * Wakes the voice room while they read the first line, so the first call does
 * not wait for it: it sleeps when nobody is calling.
 *
 * ⚠ Once, and never on a timer. One request keeps the room up for a few
 * minutes, and a page left open would keep paying for it all day.
 */
async function wakeRoom(sessionId: string): Promise<void> {
  try {
    const { room_url } = await core().startCall({ session_id: sessionId });
    await fetch(`${room_url}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(WAKE_CAP_MS),
    });
  } catch {
    // No room, or one that is down: the call itself is what says so.
  }
}

const WAKE_CAP_MS = 5000;

function opened(sessionId: string, name?: string | null): OpenedInterview {
  after(() => wakeRoom(sessionId));
  return {
    sessionId,
    stage: 1,
    stagesTotal: 0,
    cards: [],
    closed: false,
    name: name ?? "",
    lastTurn: null,
  };
}

export type StartedCall =
  | { ok: true; token: string; roomUrl: string }
  | { ok: false; reason: "unavailable" | "no session" };

/**
 * A way into the voice room for the conversation this browser is in.
 *
 * The session comes from the cookie and not from the caller, like everything
 * else here: the id of a conversation is not something a page should be able to
 * hand over for somebody else's.
 *
 * Failure is a value and not a throw, because it is an ordinary outcome — a
 * deployment without a room, or a service that is down — and a Server Action
 * that throws reaches the screen as a stripped error with nothing to branch on.
 */
export async function startCall(): Promise<StartedCall> {
  const sessionId = (await previewing())
    ? await previewSession()
    : await knownSession();
  if (!sessionId) return { ok: false, reason: "no session" };

  try {
    const { token, room_url } = await core().startCall({
      session_id: sessionId,
    });
    return { ok: true, token, roomUrl: room_url };
  } catch (error) {
    // A service that declined and one that could not be reached look the same
    // from the screen: either way there is no call to make.
    if (isCoreError(error) || error instanceof Error) {
      // The screen only says "not available"; the server log says why, or a
      // deploy missing its room setting looks exactly like a room that is down.
      console.error("start_call failed:", error.message);
      return { ok: false, reason: "unavailable" };
    }
    throw error;
  }
}

async function resume(sessionId: string): Promise<OpenedInterview | null> {
  try {
    const { state, flow } = await core().getInterviewState({
      session_id: sessionId,
    });
    return {
      sessionId,
      stage: state.stage,
      stagesTotal: state.stages_total,
      cards: state.cards,
      closed: state.closed,
      name: flow.display_name ?? "",
      lastTurn: state.last_turn ?? null,
    };
  } catch (error) {
    if (isCoreError(error)) return null;
    throw error;
  }
}
