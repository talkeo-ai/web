import { sayLine } from "@/core/voice";
import { cleanAnswers, lineFor } from "@/lib/onboarding/questions";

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
  let body: { step?: unknown; answers?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return new Response(null, { status: 400 });
  }

  const line =
    typeof body.step === "number" ? lineFor(body.step, cleanAnswers(body.answers)) : null;
  if (line === null) return new Response(null, { status: 400 });

  const spoken = await sayLine(line, "es", request.signal);
  if (!spoken) return new Response(null, { status: 204 });

  return new Response(spoken.audio, {
    headers: {
      "content-type": "audio/pcm",
      "x-sample-rate": String(spoken.sampleRate),
      "cache-control": "no-store",
    },
  });
}
