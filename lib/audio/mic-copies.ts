import { COPIES } from "./pack-copies";

/**
 * Puts a worker on the microphone's way out, so each packet can carry copies of
 * the ones before it (`pack-copies.ts`).
 *
 * ⚠ **Only offered once the worker has answered.** Every packet goes through it
 * from then on, and one that never loaded would be a call where nobody hears
 * them. A browser without this, or a worker that is late, calls as before.
 */

/** The browser has this long to start the worker, while the room is asked for. */
export const READY_CAP_MS = 400;

export type MicCopies = {
  /**
   * On the microphone's side of the line. What comes back is what to tell the
   * room, or undefined when there is nothing to offer.
   *
   * ⚠ Before the offer is made. Put on after it, Chrome takes the worker, says
   * nothing, and sends every packet around it.
   */
  attach(sender: RTCRtpSender): number | undefined;
  /** What the room answered. Anything but what was offered leaves it all as it is. */
  agreed(copies: unknown): boolean;
  close(): void;
};

const NONE: MicCopies = {
  attach: () => undefined,
  agreed: () => false,
  close: () => {},
};

/** Called when the microphone opens, so it is ready by the time the room answers. */
export async function prepareCopies(): Promise<MicCopies> {
  if (typeof RTCRtpScriptTransform === "undefined") return NONE;
  let started: Worker | undefined;
  try {
    started = new Worker(new URL("./mic-copies.worker.ts", import.meta.url), {
      type: "module",
    });
    await ready(started);
  } catch {
    started?.terminate();
    return NONE;
  }
  const worker = started;
  let attached = false;
  return {
    attach: (sender) => {
      try {
        sender.transform = new RTCRtpScriptTransform(worker);
        attached = true;
        return COPIES;
      } catch {
        return undefined;
      }
    },
    // Before the line connects, so the first packet that leaves is already packed.
    agreed: (copies) => {
      if (!attached || copies !== COPIES) return false;
      worker.postMessage("pack");
      return true;
    },
    close: () => worker.terminate(),
  };
}

function ready(worker: Worker): Promise<void> {
  return new Promise((resolve, reject) => {
    const cap = setTimeout(() => reject(new Error("late")), READY_CAP_MS);
    worker.addEventListener("message", () => {
      clearTimeout(cap);
      resolve();
    });
    worker.addEventListener("error", () => {
      clearTimeout(cap);
      reject(new Error("did not load"));
    });
  });
}
