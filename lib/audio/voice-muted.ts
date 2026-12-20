"use client";

import { setSoundsMuted } from "@/lib/sound";

/**
 * Whether the visitor turned Talkeo's voice off. Only the voice: the app's own
 * sounds (a card thrown, the dial) play either way (Joaquin, 20/dic).
 * Remembered on this device.
 *
 * It used to be one switch for everything, kept under the sounds' key. A
 * device that had that switch off keeps the voice off and gets the sounds
 * back, since nothing turns them off any more.
 */

const KEY = "talkeo:voice-muted";
const OLD_KEY = "talkeo:sounds-muted";

let muted: boolean | null = null;
const listeners = new Set<() => void>();

export function voiceMuted(): boolean {
  if (muted === null) {
    try {
      const before = localStorage.getItem(OLD_KEY) === "1";
      if (before) {
        localStorage.removeItem(OLD_KEY);
        localStorage.setItem(KEY, "1");
        setSoundsMuted(false);
      }
      muted = localStorage.getItem(KEY) === "1";
    } catch {
      muted = false;
    }
  }
  return muted;
}

export function setVoiceMuted(next: boolean): void {
  muted = next;
  try {
    if (next) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    // Kept for the visit only.
  }
  for (const listener of listeners) listener();
}

/** For `useSyncExternalStore`, so a control can show the setting. */
export function subscribeVoiceMuted(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
