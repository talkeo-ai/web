import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { sayLine } from "@/core/voice";
import { measureLine } from "@/lib/measure/lines";
import { cleanAnswers, lineFor, personal } from "@/lib/onboarding/questions";

/**
 * A voice line of the onboarding: one of the tapped questions', or one of the
 * few said around the word cards.
 *
 * The browser says which question and what was answered so far, or names a
 * line of the cards by its key; the line is composed here, from the same
 * tables the screen draws from. So the
 * only words a visitor can put into the voice through this route are their
 * own name, cleaned to letters and cut short.
 *
 * ⚠ Nothing here knows who is asking or how often. The lines with a name are
 * made for each request, so this route can be made to spend. Who may ask and
 * how much belongs to the allowance that every paid thing here will share,
 * not to a counter of this route's own.
 *
 * 204 when there is no voice to give. The screen does not wait on this.
 */
export async function POST(request: Request): Promise<Response> {
  let body: { step?: unknown; answers?: unknown; again?: unknown; measure?: unknown };
  try {
    const sent: unknown = await request.json();
    // `null` is JSON too, and has no fields to read.
    if (typeof sent !== "object" || sent === null) return new Response(null, { status: 400 });
    body = sent;
  } catch {
    return new Response(null, { status: 400 });
  }

  // Either a line of the word cards, named by its key, or a question's.
  const answers = cleanAnswers(body.answers);
  const again = body.again === true;
  const step = typeof body.step === "number" ? body.step : null;
  const line =
    body.measure !== undefined
      ? measureLine(body.measure)
      : step !== null
        ? lineFor(step, answers, again)
        : null;
  if (line === null) return new Response(null, { status: 400 });

  if (step !== null && body.measure === undefined && personal(step, answers, again)) {
    const spoken = await sayLine(line, "es", request.signal);
    return spoken ? heard(spoken.audio, spoken.sampleRate) : new Response(null, { status: 204 });
  }

  const take = TAKES[line];
  if (take && !kept.has(line)) {
    const whole = chosen(take);
    keep(line, whole);
    // A take that cannot be had is forgotten by then, and the line is made.
    await whole;
  }

  const made = kept.get(line);
  if (made) {
    const whole = await made;
    return whole ? heard(whole.audio, whole.sampleRate) : new Response(null, { status: 204 });
  }

  // Whoever asks first hears it as it is made, and what they hear is kept on
  // the side for everybody after them. The place is taken before the voice is
  // asked, so somebody a moment behind waits for this one instead of making
  // a second.
  const whole = Promise.withResolvers<Kept | null>();
  keep(line, whole.promise);
  const spoken = await sayLine(line, "es");
  if (!spoken) {
    whole.resolve(null);
    return new Response(null, { status: 204 });
  }
  const [theirs, ours] = spoken.audio.tee();
  new Response(ours)
    .arrayBuffer()
    .then((audio) =>
      whole.resolve(audio.byteLength > 0 ? { audio, sampleRate: spoken.sampleRate } : null),
    )
    .catch(() => whole.resolve(null));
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
 * Every fixed line of the word cards plays a chosen take. The voice does not
 * say a sentence the same way twice, and the left line came out wrong often
 * enough that the take Joaquin approved by ear became the one everybody hears
 * (4/dic); since 8/dic every line of the list does the same, so nobody hears
 * a bad take of a line that is the same for everybody. The left one is his
 * pick; the others were kept from three takes each, transcribed back: the one
 * heard with the right words, else any, then the middle length. The check
 * ignores accents, so it cannot tell "conocés" from "conoces", and on
 * "explain" every take was heard as "Puedes" (the transcriber may be the one
 * saying it); those are for an ear, not for the check. A take is swapped by
 * replacing its file. Keyed by the words: a line that is reworded goes back to
 * being made until it gets a take of its own.
 */
const take = (file: string) => ({ file, sampleRate: 24_000 });
const TAKES: Record<string, { file: string; sampleRate: number }> = {
  "Y a la izquierda si no la conocés.": take("measure-left.pcm"),
  "¡Perfecto! Ahora midamos tu nivel.": take("measure-intro.pcm"),
  "Deslizá a la derecha si conocés la palabra.": take("measure-right.pcm"),
  "Si dudás, tocá el del medio.": take("measure-doubt.pcm"),
  "Ante la duda, el del medio.": take("measure-sounds.pcm"),
  "No hay apuro.": take("measure-time.pcm"),
  // One take each, kept as first made (10/dic), for an ear to approve or replace.
  "Ahora escribí qué significa cada palabra.": take("measure-explain.pcm"),
  "Escribí qué significa.": take("measure-tell.pcm"),
  "Escribí qué quiere decir esta palabra.": take("measure-tell_2.pcm"),
  "Escribí con tus palabras qué significa.": take("measure-tell_3.pcm"),
  "Ahora, de las que dijiste que conocés, escribí qué significan.": take("measure-verify.pcm"),
  "Decilo de otra forma.": take("measure-again.pcm"),
  "Si preferís, escribilo.": take("measure-type.pcm"),
  "Seguimos cuando quieras.": take("measure-here.pcm"),
  "Acá estoy.": take("measure-waiting.pcm"),
  "No pasa nada si no las conocés.": take("measure-unknown.pcm"),
  // One take each, kept as first made (17/dic), for an ear to approve or replace.
  "Recién estás empezando.": take("measure-level_A0.pcm"),
  "Tu nivel es principiante.": take("measure-level_A1.pcm"),
  "Tu nivel es básico.": take("measure-level_A2.pcm"),
  "Tu nivel es intermedio.": take("measure-level_B1.pcm"),
  "Tu nivel es intermedio alto.": take("measure-level_B2.pcm"),
  "Tu nivel es avanzado.": take("measure-level_C1.pcm"),
  "Tu nivel es muy avanzado.": take("measure-level_C2.pcm"),
  "Conocés cerca del 10% de las palabras de ese nivel.": take("measure-share_10.pcm"),
  "Conocés cerca del 20% de las palabras de ese nivel.": take("measure-share_20.pcm"),
  "Conocés cerca del 30% de las palabras de ese nivel.": take("measure-share_30.pcm"),
  "Conocés cerca del 40% de las palabras de ese nivel.": take("measure-share_40.pcm"),
  "Conocés cerca de la mitad de las palabras de ese nivel.": take("measure-share_50.pcm"),
  "Conocés cerca del 60% de las palabras de ese nivel.": take("measure-share_60.pcm"),
  "Conocés cerca del 70% de las palabras de ese nivel.": take("measure-share_70.pcm"),
  "Conocés cerca del 80% de las palabras de ese nivel.": take("measure-share_80.pcm"),
  "Conocés cerca del 90% de las palabras de ese nivel.": take("measure-share_90.pcm"),
  "Lo que vi está un poco más arriba de lo que dijiste.": take("measure-above.pcm"),
  "Lo que vi coincide con lo que dijiste.": take("measure-same.pcm"),
  "Lo que vi está un poco más abajo de lo que dijiste.": take("measure-below.pcm"),
  "Esto es vocabulario. Cómo hablás y cómo entendés lo vemos en la charla y en las clases.":
    take("measure-scope.pcm"),
  "Si querés, comprobalo.": take("measure-check.pcm"),
  // Joaquin's pick by ear, the third of three (17/dic).
  "¿Seguimos con una entrevista para conocernos mejor? Tocá el botón cuando quieras.":
    take("measure-invite.pcm"),
  "Vas por la mitad.": take("measure-half.pcm"),
  "Ya casi terminamos.": take("measure-almost.pcm"),
  "Listo, ya tengo tu nivel.": take("measure-done.pcm"),
};

/**
 * Read from this server's own files and never asked for over the network:
 * where a request says it came from is not something to follow.
 * Null when the file cannot be had, and the line is then made as any other.
 */
async function chosen(take: { file: string; sampleRate: number }): Promise<Kept | null> {
  try {
    const bytes = await readFile(join(process.cwd(), "public", "voice", take.file));
    const audio = new Uint8Array(bytes).buffer;
    return audio.byteLength > 0 ? { audio, sampleRate: take.sampleRate } : null;
  } catch {
    return null;
  }
}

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

function keep(text: string, whole: Promise<Kept | null>): void {
  kept.set(text, whole);
  void whole.then((made) => {
    if (!made && kept.get(text) === whole) kept.delete(text);
  });
}
