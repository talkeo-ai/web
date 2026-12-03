import { sayLine } from "@/core/voice";
import { cleanAnswers, lineFor, personal } from "@/lib/onboarding/questions";

/**
 * The voice line of one of the onboarding's tapped questions.
 *
 * The browser says which question and what was answered so far; the line is
 * composed here, from the same table the screen draws its titles from. So the
 * only words a visitor can put into the voice are their own name.
 *
 * 204 when there is no voice to give. The screen does not wait on this.
 */
export async function POST(request: Request): Promise<Response> {
  let body: { step?: unknown; answers?: unknown; again?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return new Response(null, { status: 400 });
  }

  const answers = cleanAnswers(body.answers);
  const again = body.again === true;
  const line = typeof body.step === "number" ? lineFor(body.step, answers, again) : null;
  if (line === null || typeof body.step !== "number") {
    return new Response(null, { status: 400 });
  }

  if (personal(body.step, answers, again)) {
    const spoken = await sayLine(line, "es", request.signal);
    return spoken ? heard(spoken.audio, spoken.sampleRate) : new Response(null, { status: 204 });
  }

  const made = kept.get(line);
  if (made) {
    const whole = await made;
    return whole ? heard(whole.audio, whole.sampleRate) : new Response(null, { status: 204 });
  }

  // Whoever asks first hears it as it is made, and what they hear is kept on
  // the side for everybody after them.
  const spoken = await sayLine(line, "es");
  if (!spoken) return new Response(null, { status: 204 });
  const [theirs, ours] = spoken.audio.tee();
  keep(line, ours, spoken.sampleRate);
  return heard(theirs, spoken.sampleRate);
}

function heard(audio: BodyInit, sampleRate: number): Response {
  return new Response(audio, {
    headers: {
      "content-type": "audio/pcm",
      "x-sample-rate": String(sampleRate),
      "cache-control": "no-store",
    },
  });
}

type Kept = { audio: ArrayBuffer; sampleRate: number };

/**
 * The lines that are the same for everybody, made once and kept for as long
 * as this server runs. They are a short closed list (a greeting, and one line
 * per way an answer can be taken), so what is kept is bounded by the table and
 * not by how many people come.
 *
 * Kept as the promise, so somebody asking while a line is still being made
 * waits for that one instead of making another. Not tied to the request that
 * asked first: that visitor leaving must not cost the line to the one behind
 * them. A line that could not be made whole is forgotten, and asked for again
 * the next time.
 */
const kept = new Map<string, Promise<Kept | null>>();

function keep(text: string, audio: ReadableStream<Uint8Array>, sampleRate: number): void {
  const whole = new Response(audio)
    .arrayBuffer()
    .then((bytes) => (bytes.byteLength > 0 ? { audio: bytes, sampleRate } : null))
    .catch(() => null);
  kept.set(text, whole);
  void whole.then((made) => {
    if (!made) kept.delete(text);
  });
}
