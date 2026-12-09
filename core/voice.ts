import "server-only";

/**
 * One line in Talkeo's voice, from the service that has the voice.
 *
 * Beside the port and not in it: the port is the catalog of what is known
 * about a learner, and this is neither a read nor a write of that. It follows
 * the same switch, though. With no `CORE_URL`, or no secret to present there,
 * there is no voice, and a line with no recorded take in `public/voice` runs
 * silent (the word cards' lines all have one, so they still sound).
 *
 * Null means "no voice here", for any reason: not configured, the service has
 * none, or it failed. A line that is not heard is never an error for whoever
 * is on the screen.
 */
export async function sayLine(
  text: string,
  language: string,
  signal?: AbortSignal,
): Promise<{ audio: ReadableStream<Uint8Array>; sampleRate: number } | null> {
  const baseUrl = process.env.CORE_URL;
  // The service says a line only for a surface's server, and this is how it
  // knows one: a secret the two share, which never reaches a browser.
  const secret = process.env.CORE_SURFACE_SECRET;
  if (!baseUrl || !secret) return null;

  try {
    const response = await fetch(new URL("/v1/voice/say", baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", "x-surface-secret": secret },
      body: JSON.stringify({ text, language }),
      cache: "no-store",
      signal,
    });
    const sampleRate = Number(response.headers.get("x-sample-rate"));
    // Raw 16-bit samples is what the player downstream takes. Anything else
    // would be played as noise, so it is no voice at all.
    const raw = response.headers.get("content-type")?.startsWith("audio/pcm") ?? false;
    if (!response.ok || !response.body || !raw || !Number.isFinite(sampleRate) || sampleRate <= 0) {
      return null;
    }
    return { audio: response.body, sampleRate };
  } catch {
    return null;
  }
}
