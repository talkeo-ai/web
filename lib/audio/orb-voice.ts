/**
 * Talkeo's voice, for the orb at the top to breathe with while it talks.
 *
 * The conversation knows when Talkeo is talking and how to hear it; the orb is
 * drawn by the shell, far from it. This is the one line between them, read
 * each frame, so nothing re-renders as the voice comes and goes.
 */

type Source = () => AnalyserNode | null;

let source: Source | null = null;

export function setOrbVoice(next: Source | null): void {
  source = next;
}

export function orbVoice(): AnalyserNode | null {
  return source?.() ?? null;
}
