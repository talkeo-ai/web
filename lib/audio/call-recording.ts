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
 * ⚠ **Nothing here can cost the call anything.** No caller waits for it, and
 * whatever fails in it is swallowed: a recording lost is better than a call lost.
 */

/** Small enough for one to leave with a page that is closing (`LEAVING_CAP`). */
export const PIECE_MS = 2000;
/** What a browser lets a closing page send, all requests together, with room to spare. */
export const LEAVING_CAP = 60_000;
const SOUND_BITRATE = 96_000;
const RETRY_AFTER_MS = [500, 2000];
const SOUND_TYPES = [
  ["audio/webm;codecs=opus", "webm"],
  ["audio/mp4", "mp4"],
] as const;

export type CallRecording = {
  /** Talkeo's side, when it arrives. */
  hear(talkeo: MediaStream): void;
  /** The speaker key: what is not played is not recorded as played. */
  silence(on: boolean): void;
  /** Something that happened, on this browser's clock. */
  note(what: string, more?: Record<string, unknown>): void;
  /** The room's answer: where to send it all, or null when it is not recording. */
  keep(destination: { roomUrl: string; key: string } | null): void;
  /** The call is over. Resolves when the last sound is in, and the context can close. */
  end(): Promise<void>;
};

type Kind = "screen" | "notes" | "audio";
type Piece = { name: string; body: BlobPart };

const NOTHING: CallRecording = {
  hear: () => {},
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

  const note: CallRecording["note"] = (what, more) => {
    if (address !== null) notes.push({ at: Date.now(), what, ...more });
  };

  const name = (kind: Kind, ending: string) =>
    `${kind}-${String(++counts[kind]).padStart(5, "0")}.${ending}`;

  const cut = () => {
    if (screen.length) {
      waiting.push({ name: name("screen", "json"), body: JSON.stringify(screen) });
      screen = [];
    }
    if (notes.length) {
      waiting.push({ name: name("notes", "json"), body: JSON.stringify(notes) });
      notes = [];
    }
  };

  const sendAll = async (to: string) => {
    // ⚠ With nothing waiting this would finish before `send` had its promise,
    // which would then stay there as one still running, and nothing would go.
    await null;
    while (waiting.length) {
      const [piece] = waiting;
      const answered = await deliver(to, piece);
      // Gone while it was on its way: the page is closing and took them all.
      if (waiting[0] === piece) waiting.shift();
      if (!answered) note("piece lost", { name: piece.name });
      // Three times make one reading of how far apart the two clocks are.
      else if (piece.name.startsWith("audio")) note("clock", answered);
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
    // The screen last: one can be guessed from the one before it.
    for (const kind of ["notes", "audio", "screen"]) {
      for (const piece of last.filter((p) => p.name.startsWith(kind))) {
        const body = new Blob([piece.body]);
        if (body.size > left) continue;
        left -= body.size;
        void fetch(`${address}/${piece.name}`, {
          method: "POST",
          keepalive: true,
          body,
        }).catch(() => {});
      }
    }
  };

  const beat = setInterval(() => {
    cut();
    void send();
  }, PIECE_MS);

  /** The call is over: everything left, and then what sending it taught. */
  const settle = async () => {
    cut();
    await send();
    cut();
    await send();
    window.removeEventListener("pagehide", leaving);
  };

  const drop = () => {
    address = null;
    clearInterval(beat);
    stopScreen?.();
    if (sound && sound.recorder.state !== "inactive") sound.recorder.stop();
    screen = [];
    notes = [];
    waiting = [];
  };

  const sound = context && recordSound(context, microphone, (chunk, ending) => {
    if (address === null || !chunk.size) return;
    waiting.push({ name: name("audio", ending), body: chunk });
    void send();
  });

  note("call pressed", { pressedAt });
  note("microphone open", {
    settings: settingsOf(microphone),
    agent: navigator.userAgent,
    window: [window.innerWidth, window.innerHeight],
  });
  sound?.recorder.addEventListener("start", () => note("sound starts"));
  sound?.recorder.start(PIECE_MS);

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

/** The room's time for one piece with this browser's before and after, or null if it never got there. */
async function deliver(
  address: string,
  piece: Piece,
): Promise<Record<string, number> | null> {
  const packed = await compressed(piece);
  for (const wait of [...RETRY_AFTER_MS, null]) {
    const sent = Date.now();
    try {
      // No content type on purpose: with one, every piece would cost a preflight.
      const answer = await fetch(`${address}/${packed.name}`, {
        method: "POST",
        body: packed.body,
      });
      if (answer.ok) {
        const { at } = (await answer.json()) as { at: number };
        return { sent, room: at, back: Date.now() };
      }
      // The room said no, and will say it again.
      if (answer.status < 500) return null;
    } catch {
      // The network; worth another try.
    }
    if (wait === null) return null;
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
  return null;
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
