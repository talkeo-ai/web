import "server-only";

import { cookies } from "next/headers";

import { core } from "@/core";
import type { Locale } from "@/lib/i18n/routing";

/**
 * The run this browser is in, as the service knows it.
 *
 * One id for the whole onboarding: the cards are measured under it and the
 * conversation that follows is held under it, so what was measured belongs to
 * the person the conversation meets. It lives in a cookie the page cannot
 * read, and nothing here takes an id from a caller: the id of a run is not
 * something a page should be able to hand over for somebody else's.
 */

/** The run id of a page with no service: the stand-in has no run behind it. */
export const PAGE_RUN = "page";

const SESSION_COOKIE = "talkeo_interview";
/** A run somebody can come back to tomorrow, and not much longer. */
const KEEPS_FOR = 60 * 60 * 24 * 7;

export async function knownSession(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

/**
 * Development only: the preview's conversation, a throwaway person and run of
 * its own, so trying the call never writes on the run in use (Joaquin, 20/dic:
 * the preview "como si fuera real"). Kept for the tab's life, no longer.
 */
const PREVIEW_COOKIE = "talkeo_preview_interview";

export async function previewSession(): Promise<string | null> {
  return (await cookies()).get(PREVIEW_COOKIE)?.value ?? null;
}

export async function newPreviewSession(locale: Locale) {
  const created = await createRun(locale);
  (await cookies()).set(PREVIEW_COOKIE, created.session_id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
  return created;
}

/** A new person and a new run, remembered by this browser. */
export async function newSession(locale: Locale) {
  const created = await createRun(locale);
  await rememberSession(created.session_id);
  return created;
}

async function createRun(locale: Locale) {
  const { user_id } = await core().createAnonymousUser();
  return core().createSession({
    user_id,
    client: {
      surface: "web",
      locale,
      // Text and audio both: the person chooses, and the choice is theirs to
      // change halfway through.
      artefacts: ["text", "audio"],
      // What this client draws of the measurement. Nothing else is asked for.
      supported_instruments: ["lexical_yesno", "meaning_explain"],
    },
  });
}

/** Points this browser at a run: a new one, or one a development profile brought back. */
export async function rememberSession(sessionId: string) {
  (await cookies()).set(SESSION_COOKIE, sessionId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: KEEPS_FOR,
  });
}

/** This browser on no run: the next answer opens a new one, as for somebody who cleared the site's data. */
export async function forgetSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/**
 * Development only: how this browser is being used, as a mark on it, so the
 * server's own calls know what to answer from. A build made for production
 * never reads it.
 *
 * "preview" draws every screen from sample data and nothing reaches the
 * service. "held" opens the run in use as the service has it and keeps
 * nothing that is done from there on: the run is read, never written.
 */
export type DevMode = "real" | "held" | "preview";

const MODE_COOKIE = "talkeo_dev_preview";
const MARKS: Record<string, DevMode> = { "1": "preview", "2": "held" };

export async function devMode(): Promise<DevMode> {
  if (process.env.NODE_ENV !== "development") return "real";
  return MARKS[(await cookies()).get(MODE_COOKIE)?.value ?? ""] ?? "real";
}

export async function previewing(): Promise<boolean> {
  return (await devMode()) === "preview";
}

export async function holding(): Promise<boolean> {
  return (await devMode()) === "held";
}

export async function setDevMode(mode: DevMode) {
  if (process.env.NODE_ENV !== "development") return;
  const jar = await cookies();
  const mark = Object.keys(MARKS).find((each) => MARKS[each] === mode);
  if (mark)
    jar.set(MODE_COOKIE, mark, {
      sameSite: "lax",
      path: "/",
      maxAge: KEEPS_FOR,
    });
  else jar.delete(MODE_COOKIE);
}
