"use server";

import { core } from "@/core";
import { isCoreError } from "@/core/contracts";
import { routing } from "@/lib/i18n/routing";
import { standInAnswers } from "@/lib/onboarding/dev-jump";
import { answersFromPairs, pairsFromAnswers } from "@/lib/onboarding/pairs";
import { QUESTIONS, answered, type Answers } from "@/lib/onboarding/questions";

import { backend, readProfiles, writeProfiles } from "./profiles-store";
import {
  forgetSession,
  knownSession,
  newSession,
  devMode,
  rememberSession,
  setDevMode,
  type DevMode,
} from "./session";

/**
 * Development only: named runs, to go back to a point of the onboarding as
 * many times as wanted. A profile is a name and the run it points at; what
 * the run holds is the service's, read from it each time the list is drawn.
 * Using a profile points this browser's run at it, so everything the page
 * does from then on is kept under that profile.
 *
 * Every action refuses outside a development server, so a production build
 * has nothing to answer even if somebody calls it by hand. Names are checked
 * here and not trusted from the caller.
 */

const NAME = /^[a-z0-9-_]{1,40}$/;

export type ProfileProgress = {
  /** The name typed in the first question, when there is one. */
  typed: string | null;
  answered: number;
  of: number;
  measure: "not_started" | "in_progress" | "done";
};

export type Profile = {
  name: string;
  run: string;
  created: string;
  active: boolean;
  progress: RunProgress;
};

/**
 * Null when the service does not know the run (another database, or one
 * reset); "unreachable" when it could not be asked at all, which says nothing
 * about the run.
 */
export type RunProgress = ProfileProgress | null | "unreachable";

export type Profiles = {
  profiles: Profile[];
  /** The run this browser is on when no profile names it, so it can be given a name. */
  unnamed: { run: string; progress: RunProgress } | null;
};

const development = () =>
  process.env.NODE_ENV === "development" && Boolean(process.env.CORE_URL);

export async function profilesAvailable(): Promise<boolean> {
  return development();
}

export async function listProfiles(): Promise<Profiles | null> {
  if (!development()) return null;
  const current = await knownSession();
  const stored = await readProfiles();
  const profiles = await Promise.all(
    stored.map(async (each) => ({
      ...each,
      active: each.run === current,
      progress: await progressOf(each.run),
    })),
  );
  const progress =
    current && !stored.some((each) => each.run === current)
      ? await progressOf(current)
      : null;
  // A run this service does not know is another service's, left in the
  // browser: here it is no run, so there is nothing to name.
  const unnamed =
    current && progress !== null ? { run: current, progress } : null;
  return { profiles, unnamed };
}

/** A new profile on a new run, which this browser moves to: the onboarding from its first question. */
export async function newProfile(
  name: string,
  locale: string,
): Promise<boolean> {
  const asked = routing.locales.find((each) => each === locale);
  if (!development() || !asked || typeof name !== "string" || !NAME.test(name))
    return false;
  const stored = await readProfiles();
  if (stored.some((each) => each.name === name)) return false;
  const { session_id } = await newSession(asked);
  await setDevMode("real");
  await writeProfiles([
    ...stored,
    { name, run: session_id, created: new Date().toISOString() },
  ]);
  return true;
}

/** The run this browser is on, kept under a name. */
export async function nameCurrent(name: string): Promise<boolean> {
  const current = await knownSession();
  if (
    !development() ||
    !current ||
    typeof name !== "string" ||
    !NAME.test(name)
  )
    return false;
  const stored = await readProfiles();
  if (stored.some((each) => each.name === name || each.run === current))
    return false;
  await writeProfiles([
    ...stored,
    { name, run: current, created: new Date().toISOString() },
  ]);
  return true;
}

/** Choosing a run is leaving the sample screens; a run being only looked at stays so. */
async function leavePreview() {
  if ((await devMode()) === "preview") await setDevMode("real");
}

export async function switchProfile(name: string): Promise<boolean> {
  if (!development() || typeof name !== "string") return false;
  const found = (await readProfiles()).find((each) => each.name === name);
  if (!found) return false;
  await rememberSession(found.run);
  await leavePreview();
  return true;
}

/**
 * The name goes; the run stays in the service, as any run somebody left does.
 * Deleting the profile this browser is on leaves it on no run, so the page
 * opens on the first question as a new visitor would.
 */
export async function deleteProfile(name: string): Promise<boolean> {
  if (!development() || typeof name !== "string") return false;
  const stored = await readProfiles();
  const found = stored.find((each) => each.name === name);
  if (!found) return false;
  await writeProfiles(stored.filter((each) => each.name !== name));
  if (found.run === (await knownSession())) await forgetSession();
  return true;
}

/** This browser on no run at all, as after clearing the site's data. */
export async function leaveRun(): Promise<boolean> {
  if (!development()) return false;
  await forgetSession();
  await leavePreview();
  return true;
}

/**
 * What the development bar draws: which mode the screen is in, and outside
 * the preview, whose run it is and how far it got.
 *
 * The preview draws any screen from sample data and keeps nothing. The real
 * mode is the onboarding as a visitor has it, kept in the service under the
 * run in use; held, that run is opened as it is and nothing done on the page
 * is kept. With no service configured there is only the preview.
 */
export type DevStatus = {
  /** Whether there is a service to be real against. */
  service: boolean;
  mode: DevMode;
  /** Which service the real mode is kept in, as a host: profiles are per service. */
  backend: string;
  /** The profile in use; null for a run with no name, or no run yet. */
  profile: string | null;
  hasRun: boolean;
  progress: RunProgress;
};

export async function devStatus(): Promise<DevStatus | null> {
  if (process.env.NODE_ENV !== "development") return null;
  if (!process.env.CORE_URL) {
    return {
      service: false,
      mode: "preview",
      backend: "",
      profile: null,
      hasRun: false,
      progress: null,
    };
  }
  const run = await knownSession();
  const profile = run
    ? ((await readProfiles()).find((each) => each.run === run)?.name ?? null)
    : null;
  const progress = run ? await progressOf(run) : null;
  return {
    service: true,
    mode: await devMode(),
    backend: backend().replace(/^https?:\/\//, ""),
    profile,
    // A run this service does not know is one of another service's, left in
    // the browser: here it is nobody's, and the next answer opens a new one.
    hasRun: run !== null && progress !== null,
    progress,
  };
}

export async function setMode(mode: DevMode): Promise<boolean> {
  if (!development()) return false;
  await setDevMode(mode === "preview" || mode === "held" ? mode : "real");
  return true;
}

/** More cards than any run has: the loop that answers them stops here whatever the service says. */
const MOST_CARDS = 120;

/**
 * The run in use taken forward without anybody playing it, so a stage that
 * comes later can be tried for real. The questions still unanswered get
 * stand-ins; with `upTo` "measure" the cards are answered too, against the
 * service: two words claimed for each one not, and every meaning passed as
 * not known, which costs no judging. The level that comes out is whatever
 * the service makes of those answers.
 */
export async function completeRun(
  upTo: "questions" | "measure",
  locale: string,
): Promise<boolean> {
  const asked = routing.locales.find((each) => each === locale);
  if (!development() || !asked || (await devMode()) !== "real") return false;
  try {
    const run = (await knownSession()) ?? (await newSession(asked)).session_id;
    const state = await core()
      .getOnboardingState({ session_id: run })
      .catch(() => null);
    if (state?.measure === "done") return true;
    const held = answersFromPairs(state?.answers ?? []);
    if (QUESTIONS.some((question) => !answered(question, held))) {
      await core().submitOnboardingAnswers({
        session_id: run,
        answers: pairsFromAnswers(standInAnswers(held)),
      });
    }
    if (upTo === "questions") return true;

    for (let played = 0; played < MOST_CARDS; played += 1) {
      const { item } = await core().getNextItem({ session_id: run });
      if (!item) return true;
      await core().submitResponse({
        session_id: run,
        item_id: item.item_id,
        response:
          item.instrument === "lexical_yesno"
            ? { answer: played % 3 === 2 ? "no" : "yes", latency_ms: 900 }
            : { explanation: null, via: "typed", latency_ms: 900 },
      });
    }
    return false;
  } catch (error) {
    console.error(
      "the run was not completed:",
      error instanceof Error ? error.message : error,
    );
    return false;
  }
}

export type ProfileDetails = {
  run: string;
  answers: Answers;
  measure: "not_started" | "in_progress" | "done";
  /** Only once the cards are over. */
  result: {
    estimate: string | null;
    floor: string | null;
    ceiling: string | null;
    cards: number;
    selfRating: string | null;
  } | null;
};

/**
 * Everything a run holds, for the profile's own page in the dialog: each
 * answer, and the level once there is one. `name` null is the run in use
 * that no profile names.
 */
export async function profileDetails(
  name: string | null,
): Promise<ProfileDetails | null> {
  if (!development()) return null;
  const run =
    name === null
      ? await knownSession()
      : (await readProfiles()).find((each) => each.name === name)?.run;
  if (!run) return null;
  try {
    const state = await core().getOnboardingState({ session_id: run });
    const result =
      state.measure === "done"
        ? await core()
            .getMeasureResult({ session_id: run })
            .then((found) => ({
              estimate: found.estimate ?? null,
              floor: found.floor ?? null,
              ceiling: found.ceiling ?? null,
              cards: found.cards,
              selfRating: found.self_rating ?? null,
            }))
            .catch(() => null)
        : null;
    return {
      run,
      answers: answersFromPairs(state.answers),
      measure: state.measure,
      result,
    };
  } catch (error) {
    console.error(
      "a profile could not be read:",
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}

async function progressOf(run: string): Promise<RunProgress> {
  try {
    const state = await core().getOnboardingState({ session_id: run });
    const asked = new Set(state.answers.map((pair) => pair.question_id));
    const typed =
      state.answers.find((pair) => pair.question_id === "q1")?.answer_id ??
      null;
    return {
      typed,
      answered: QUESTIONS.filter((_, index) => asked.has(`q${index + 1}`))
        .length,
      of: QUESTIONS.length,
      measure: state.measure,
    };
  } catch (error) {
    if (isCoreError(error) && error.code === "BAD_ID") return null;
    console.error(
      "a profile's run could not be read:",
      error instanceof Error ? error.message : error,
    );
    return "unreachable";
  }
}
