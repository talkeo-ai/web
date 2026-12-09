import "server-only";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * Where the development profiles are written: one file in the project,
 * ignored by git, so they last across restarts of the server and across
 * clearing the browser's data, and never reach a build.
 */

const FILE = join(process.cwd(), ".dev", "profiles.json");
const RUN = /^[A-Za-z0-9_-]{1,80}$/;

export type StoredProfile = { name: string; run: string; created: string };

export async function readProfiles(): Promise<StoredProfile[]> {
  try {
    const raw: unknown = JSON.parse(await readFile(FILE, "utf8"));
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((each: unknown) => {
      const { name, run, created } = (each ?? {}) as Record<string, unknown>;
      return typeof name === "string" &&
        typeof run === "string" &&
        RUN.test(run)
        ? [{ name, run, created: typeof created === "string" ? created : "" }]
        : [];
    });
  } catch {
    return [];
  }
}

export async function writeProfiles(profiles: StoredProfile[]): Promise<void> {
  await mkdir(join(process.cwd(), ".dev"), { recursive: true });
  await writeFile(FILE, `${JSON.stringify(profiles, null, 2)}\n`);
}

/**
 * The profile on `from` follows the run that replaced it. Starting the cards
 * over makes a new run with the same answers, and the profile is the person,
 * not the run, so it moves with them. Development only; anywhere else this
 * does nothing.
 */
export async function moveProfileRun(from: string, to: string): Promise<void> {
  if (process.env.NODE_ENV !== "development" || !RUN.test(to)) return;
  const stored = await readProfiles();
  if (!stored.some((each) => each.run === from)) return;
  await writeProfiles(
    stored.map((each) => (each.run === from ? { ...each, run: to } : each)),
  );
}
