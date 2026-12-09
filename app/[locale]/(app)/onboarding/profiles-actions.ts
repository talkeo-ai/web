"use server";

import { execFile } from "node:child_process";

import { core } from "@/core";

import { knownSession, rememberSession } from "./session";

/**
 * Development only: named copies of the service's database, to go back to a
 * point of the onboarding as many times as wanted. The copying is done by a
 * script that lives outside this repo; this file only runs it and points the
 * browser's run back at the one the copy was taken on.
 *
 * Every action refuses unless this is a development server with the script
 * configured, so a production build has nothing to run even if somebody
 * calls it by hand. Names and ids are checked here and not trusted from the
 * caller, and the script is run without a shell.
 */

const NAME = /^[a-z0-9-_]{1,40}$/;
const RUN = /^[A-Za-z0-9_-]{1,80}$/;
const SCRIPT_MS = 60_000;

export type Profile = { name: string; when: string; run: string };
export type ProfileOutcome = { ok: true } | { ok: false };
export type LoadOutcome = { ok: true; stage: "result" | "measure" } | { ok: false };

function script(): string | null {
  if (process.env.NODE_ENV !== "development") return null;
  return process.env.ONBOARDING_PROFILES_SCRIPT || null;
}

function run(path: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile("bash", [path, ...args], { timeout: SCRIPT_MS }, (error, stdout, stderr) => {
      if (error) reject(new Error(stderr.trim() || error.message));
      else resolve(stdout);
    });
  });
}

/** Whether the profile buttons have anything to run: the page hides them when not. */
export async function profilesAvailable(): Promise<boolean> {
  return script() !== null;
}

export async function listProfiles(): Promise<Profile[] | null> {
  const path = script();
  if (!path) return null;
  try {
    const out = await run(path, ["list"]);
    return out
      .split("\n")
      .filter(Boolean)
      .flatMap((line) => {
        const [name, when = "", id = ""] = line.split("\t");
        return NAME.test(name) ? [{ name, when, run: id }] : [];
      });
  } catch (error) {
    console.error("the profiles did not list:", error instanceof Error ? error.message : error);
    return null;
  }
}

/** A copy of the database as it is, kept with the run this browser is on. */
export async function saveProfile(name: string): Promise<ProfileOutcome> {
  const path = script();
  const session = await knownSession();
  if (!path || !session || typeof name !== "string" || !NAME.test(name) || !RUN.test(session)) {
    return { ok: false };
  }
  try {
    await run(path, ["save", name, session]);
    return { ok: true };
  } catch (error) {
    console.error("the profile was not saved:", error instanceof Error ? error.message : error);
    return { ok: false };
  }
}

/**
 * The database back to a copy, and this browser back to its run. Where the
 * cards of that run are over the page goes to the result; where they are not,
 * it goes on with that same run and does not open another.
 */
export async function loadProfile(name: string): Promise<LoadOutcome> {
  const path = script();
  if (!path || typeof name !== "string" || !NAME.test(name)) return { ok: false };
  try {
    const out = await run(path, ["load", name]);
    const last = out.trim().split("\n").pop() ?? "";
    const id = last.startsWith("run=") ? last.slice(4) : "";
    if (!RUN.test(id)) return { ok: false };
    await rememberSession(id);
    const next = await core().getNextItem({ session_id: id });
    return { ok: true, stage: next.item ? "measure" : "result" };
  } catch (error) {
    console.error("the profile did not load:", error instanceof Error ? error.message : error);
    return { ok: false };
  }
}
