import "server-only";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * Where the development profiles are written: one file in the project,
 * ignored by git, so they last across restarts of the server and across
 * clearing the browser's data, and never reach a build.
 *
 * A profile is a run, and a run lives in one service's database. So each
 * profile says which service it was made against, and only the ones of the
 * service this server talks to are read or written here: pointing the page
 * at another service shows that one's profiles and leaves the rest alone.
 */

const FILE = join(process.cwd(), ".dev", "profiles.json");
const RUN = /^[A-Za-z0-9_-]{1,80}$/;

export type StoredProfile = { name: string; run: string; created: string };
type Kept = StoredProfile & { backend: string };

/** The service this server talks to, as profiles name it. */
export function backend(): string {
  const url = process.env.CORE_URL ?? "";
  try {
    return new URL(url).origin;
  } catch {
    return url;
  }
}

async function readAll(): Promise<Kept[]> {
  try {
    const raw: unknown = JSON.parse(await readFile(FILE, "utf8"));
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((each: unknown) => {
      const {
        name,
        run,
        created,
        backend: from,
      } = (each ?? {}) as Record<string, unknown>;
      return typeof name === "string" &&
        typeof run === "string" &&
        RUN.test(run)
        ? [
            {
              name,
              run,
              created: typeof created === "string" ? created : "",
              // Written before profiles said where they live: they were all
              // made against the one service there was, which is this one.
              backend: typeof from === "string" ? from : backend(),
            },
          ]
        : [];
    });
  } catch {
    return [];
  }
}

/** The profiles of the service this server talks to. */
export async function readProfiles(): Promise<StoredProfile[]> {
  const here = backend();
  return (await readAll())
    .filter((each) => each.backend === here)
    .map(({ name, run, created }) => ({ name, run, created }));
}

/** Replaces the profiles of this service; those of any other stay as they are. */
export async function writeProfiles(profiles: StoredProfile[]): Promise<void> {
  const here = backend();
  const elsewhere = (await readAll()).filter((each) => each.backend !== here);
  await mkdir(join(process.cwd(), ".dev"), { recursive: true });
  await writeFile(
    FILE,
    `${JSON.stringify([...elsewhere, ...profiles.map((each) => ({ ...each, backend: here }))], null, 2)}\n`,
  );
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
