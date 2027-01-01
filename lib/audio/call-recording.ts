/**
 * The browser's half of a recorded call.
 *
 * The room records what reaches it. It cannot know what was on the screen, what
 * came out of Talkeo's side, or what somebody said before the line was up. This
 * keeps those three, from the moment the microphone opens.
 *
 * ⚠ **Whether a call is recorded is the room's decision and never this file's.**
 * Everything stays in memory until the room answers the offer. An answer with a
 * key in it means the call is being recorded, and the pieces go to the room with
 * that key. An answer without one means it is not, and what was gathered is
 * dropped without leaving the device. There is no switch here to forget.
 *
 * ⚠ **The call never waits for this.** No caller does, and whatever fails in it
 * is swallowed: a recording lost is better than a call lost. It is not free: the
 * page is copied once and the sound encoded, also when the room turns out not to
 * be recording, because what comes before its answer is part of what is kept.
 */

import { watchNetwork } from "./call-network";

/** Small enough for one to leave with a page that is closing (`LEAVING_CAP`). */
export const PIECE_MS = 2000;
/** What a browser lets a closing page send, all requests together, with room to spare. */
export const LEAVING_CAP = 60_000;
/** Both voices. It shares the line with the call, and a line that is losing has little. */
const SOUND_BITRATE = 48_000;
const RETRY_AFTER_MS = [500, 2000];
/** A request left hanging by a change of network would hold back all the others. A line
 * that is only slow is not one: 16 kbps is enough for any piece to get there. */
export const capOf = (bytes: number) => 10_000 + Math.ceil(bytes / 2);
/** How many times a piece of the screen can run out of time. What happened and the sound
 * have no such limit: they are small, so if they do not fit nothing else would either. */
const LATE_TIMES = 3;
/** After the call, until just before the room stops taking pieces. */
const LATEST_MS = 25_000;
const SOUND_TYPES = [
  ["audio/webm;codecs=opus", "webm"],
  ["audio/mp4", "mp4"],
] as const;

export type CallRecording = {
  /** Talkeo's side, when it arrives. */
  hear(talkeo: MediaStream): void;
  /** The line, as soon as there is one: what the network does is kept while it is up. */
  watch(connection: RTCPeerConnection): void;
  /** The speaker key: what is not played is not recorded as played. */
  silence(on: boolean): void;
  /** Something that happened, on this browser's clock. */
  note(what: string, more?: Record<string, unknown>): void;
  /** The room's answer: where to send it all, or null when it is not recording. */
  keep(destination: { roomUrl: string; key: string } | null): void;
  /** The call is over. Resolves when the last sound is in, and the context can close. */
  end(): Promise<void>;
};

/** In the order they matter. The screen last: it weighs the most, and one can be guessed
 * from the one before it. */
const KINDS = ["notes", "audio", "screen"] as const;
type Kind = (typeof KINDS)[number];
type Piece = { kind: Kind; name: string; body: BlobPart; late: number };

const NOTHING: CallRecording = {
  hear: () => {},
  watch: () => {},
  silence: () => {},
  note: () => {},
  keep: () => {},
  end: async () => {},
};

export function startRecording(
  microphone: MediaStream,
  context: AudioContext | null,
  pressedAt: number,
): CallRecording {
  try {
    return record(microphone, context, pressedAt);
  } catch {
    return NOTHING;
  }
}

function record(
  microphone: MediaStream,
  context: AudioContext | null,
  pressedAt: number,
): CallRecording {
  const counts: Record<Kind, number> = { screen: 0, notes: 0, audio: 0 };
  let screen: unknown[] = [];
  let notes: Record<string, unknown>[] = [];
  let waiting: Piece[] = [];
  let sending: Promise<void> | null = null;
  // undefined until the room answers.
  let address: string | null | undefined;
  let over = false;
  let stopScreen: (() => void) | undefined;
  let stopNetwork: (() => void) | undefined;

  const note: CallRecording["note"] = (what, more) => {
    if (address !== null) notes.push({ at: Date.now(), what, ...more });
  };

  const leave = (kind: Kind, ending: string, body: BlobPart) => {
    const name = `${kind}-${String(++counts[kind]).padStart(5, "0")}.${ending}`;
    waiting.push({ kind, name, body, late: 0 });
  };

  const cut = () => {
    if (screen.length) leave("screen", "json", JSON.stringify(screen));
    if (notes.length) leave("notes", "json", JSON.stringify(notes));
    screen = [];
    notes = [];
  };

  const inOrder = (pieces: Piece[]) =>
    KINDS.flatMap((kind) => pieces.filter((piece) => piece.kind === kind));

  const sendAll = async (to: string) => {
    // ⚠ With nothing waiting this would finish before `send` had its promise,
    // which would then stay there as one still running, and nothing would go.
    await null;
    while (waiting.length) {
      const [piece] = inOrder(waiting);
      const answered = await deliver(to, piece);
      if (answered === "late") piece.late++;
      const given = piece.kind === "screen" && piece.late >= LATE_TIMES;
      // No line: it stays, and the next beat tries again. Skipping it would lose
      // the whole sound when it is the first piece, which holds the header.
      if (answered === "unreachable" || (answered === "late" && !given)) break;
      waiting = waiting.filter((other) => other !== piece);
      if (typeof answered === "string") note("piece lost", { name: piece.name, why: answered });
      // Three times make one reading of how far apart the two clocks are.
      else if (piece.kind === "audio") note("clock", answered);
    }
    sending = null;
  };

  /** One at a time, so the recording never takes more of the line than one piece. */
  const send = (): Promise<void> => {
    if (!address) return Promise.resolve();
    sending ??= sendAll(address);
    return sending;
  };

  // Its own ear for the page closing: hanging up and closing the tab at once
  // leaves the last pieces still here.
  const leaving = () => {
    if (!address) return;
    note("page closed");
    cut();
    const last = waiting;
    waiting = [];
    let left = LEAVING_CAP;
    for (const piece of inOrder(last)) {
      const body = new Blob([piece.body]);
      if (body.size > left) continue;
      left -= body.size;
      void fetch(`${address}/${piece.name}`, {
        method: "POST",
        keepalive: true,
        body,
      }).catch(() => {});
    }
  };

  /** The call is over: everything left, and then what sending it taught. */
  const settle = async () => {
    const until = Date.now() + LATEST_MS;
    for (let pass = 0; pass < 2; pass++) {
      cut();
      await send();
      while (waiting.length && Date.now() < until) {
        await pause(PIECE_MS);
        await send();
      }
    }
    window.removeEventListener("pagehide", leaving);
  };

  const drop = () => {
    address = null;
    clearInterval(beat);
    stopScreen?.();
    stopNetwork?.();
    if (sound && sound.recorder.state !== "inactive") sound.recorder.stop();
    screen = [];
    notes = [];
    waiting = [];
  };

  note("call pressed", { pressedAt });
  note("microphone open", {
    settings: settingsOf(microphone),
    agent: navigator.userAgent,
    window: [window.innerWidth, window.innerHeight],
  });

  let sound: ReturnType<typeof recordSound> = null;
  try {
    sound = context && recordSound(context, microphone, (chunk, ending) => {
      if (address === null || !chunk.size) return;
      leave("audio", ending, chunk);
      void send();
    });
    sound?.recorder.addEventListener("start", () => note("sound starts"));
    sound?.recorder.start(PIECE_MS);
  } catch {
    // The screen and what happened are still worth having.
    sound = null;
  }
  if (!sound) note("sound not recorded");

  const beat = setInterval(() => {
    cut();
    void send();
  }, PIECE_MS);

  void import("@rrweb/record")
    .then(({ record: recordPage }) => {
      if (over || address === null) return;
      stopScreen = recordPage({
        emit: (event: unknown) => {
          if (address !== null) screen.push(event);
        },
        sampling: { mousemove: 100 },
      });
    })
    .catch(() => note("screen not recorded"));

  return {
    hear: (talkeo) => {
      try {
        sound?.hear(talkeo);
        note("talkeo arrives");
      } catch {
        note("talkeo not recorded");
      }
    },
    watch: (connection) => {
      if (over || address === null) return;
      stopNetwork = watchNetwork(connection, note);
    },
    silence: (on) => {
      sound?.silence(on);
      note(on ? "speaker off" : "speaker on");
    },
    note,
    keep: (destination) => {
      if (!destination) {
        drop();
        return;
      }
      address = `${destination.roomUrl.replace(/\/$/, "")}/kept/${destination.key}`;
      window.addEventListener("pagehide", leaving);
      // Hung up while the room was answering: this is all there will be.
      if (over) void settle();
      else void send();
    },
    end: async () => {
      if (over) return;
      over = true;
      note("call over");
      clearInterval(beat);
      stopScreen?.();
      stopNetwork?.();
      await sound?.finish();
      void settle();
    },
  };
}

/** Both voices in one file, so they can never drift apart: left theirs, right Talkeo's. */
function recordSound(
  context: AudioContext,
  microphone: MediaStream,
  onChunk: (chunk: Blob, ending: string) => void,
) {
  if (typeof MediaRecorder === "undefined") return null;
  const type = SOUND_TYPES.find(([mime]) => MediaRecorder.isTypeSupported(mime));
  if (!type) return null;
  const both = context.createChannelMerger(2);
  context.createMediaStreamSource(microphone).connect(both, 0, 0);
  const speaker = context.createGain();
  speaker.connect(both, 0, 1);
  const out = context.createMediaStreamDestination();
  both.connect(out);
  const recorder = new MediaRecorder(out.stream, {
    mimeType: type[0],
    audioBitsPerSecond: SOUND_BITRATE,
  });
  recorder.addEventListener("dataavailable", (event) => onChunk(event.data, type[1]));
  return {
    recorder,
    hear: (talkeo: MediaStream) =>
      void context.createMediaStreamSource(talkeo).connect(speaker),
    silence: (on: boolean) => {
      speaker.gain.value = on ? 0 : 1;
    },
    finish: () =>
      new Promise<void>((done) => {
        if (recorder.state === "inactive") return done();
        recorder.addEventListener("stop", () => done());
        recorder.stop();
      }),
  };
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The room's time for one piece, with this browser's before and after. */
async function deliver(
  address: string,
  piece: Piece,
): Promise<Record<string, number> | "refused" | "unreachable" | "late"> {
  const packed = await compressed(piece);
  for (const wait of [...RETRY_AFTER_MS, null]) {
    const sent = Date.now();
    // Older browsers that record do not have it.
    const cap = AbortSignal.timeout?.(capOf(packed.body.size));
    try {
      // No content type on purpose: with one, every piece would cost a preflight.
      const answer = await fetch(`${address}/${packed.name}`, {
        method: "POST",
        body: packed.body,
        signal: cap,
      });
      if (answer.ok) {
        const { at } = (await answer.json()) as { at: number };
        return { sent, room: at, back: Date.now() };
      }
      // The room said no, and will say it again.
      if (answer.status < 500) return "refused";
    } catch {
      return cap?.aborted ? "late" : "unreachable";
    }
    if (wait !== null) await pause(wait);
  }
  return "refused";
}

/** The page's text shrinks about ten times, on a line that is carrying a call. */
async function compressed(piece: Piece): Promise<{ name: string; body: Blob }> {
  const body = new Blob([piece.body]);
  if (!piece.name.endsWith(".json") || typeof CompressionStream === "undefined") {
    return { name: piece.name, body };
  }
  try {
    const packed = body.stream().pipeThrough(new CompressionStream("gzip"));
    const whole = await new Response(packed).arrayBuffer();
    return { name: `${piece.name}.gz`, body: new Blob([whole]) };
  } catch {
    return { name: piece.name, body };
  }
}

/** How the browser treats the microphone, without what identifies the device. */
function settingsOf(microphone: MediaStream): Record<string, unknown> {
  const given = { ...microphone.getAudioTracks()[0]?.getSettings?.() };
  delete given.deviceId;
  delete given.groupId;
  return given;
}
