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

/** A new person and a new run, remembered by this browser. */
export async function newSession(locale: Locale) {
  const { user_id } = await core().createAnonymousUser();
  const created = await core().createSession({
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

  await rememberSession(created.session_id);

  return created;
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
 * Development only: the preview, where every screen is drawn from sample
 * data and nothing reaches the service. A mark on this browser, so the
 * server's own calls know to answer from the stand-in. A build made for
 * production never reads it.
 */
const PREVIEW_COOKIE = "talkeo_dev_preview";

export async function previewing(): Promise<boolean> {
  if (process.env.NODE_ENV !== "development") return false;
  return (await cookies()).get(PREVIEW_COOKIE)?.value === "1";
}

export async function setPreviewing(on: boolean) {
  if (process.env.NODE_ENV !== "development") return;
  const jar = await cookies();
  if (on)
    jar.set(PREVIEW_COOKIE, "1", {
      sameSite: "lax",
      path: "/",
      maxAge: KEEPS_FOR,
    });
  else jar.delete(PREVIEW_COOKIE);
}
