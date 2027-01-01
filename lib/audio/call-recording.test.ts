import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const page = vi.hoisted(() => ({
  emit: (() => {}) as (event: unknown) => void,
  stopped: 0,
}));
vi.mock("@rrweb/record", () => ({
  record: ({ emit }: { emit: (event: unknown) => void }) => {
    page.emit = emit;
    return () => void page.stopped++;
  },
}));

import { LEAVING_CAP, PIECE_MS, startRecording } from "./call-recording";

/** A recorder whose sound comes out when the test says so. */
class FakeRecorder extends EventTarget {
  static last: FakeRecorder;
  static isTypeSupported = (type: string) => type.startsWith("audio/webm");
  state = "inactive";
  constructor() {
    super();
    FakeRecorder.last = this;
  }
  start() {
    this.state = "recording";
    this.dispatchEvent(new Event("start"));
  }
  stop() {
    this.state = "inactive";
    this.sounds("tail");
    this.dispatchEvent(new Event("stop"));
  }
  sounds(what: string) {
    this.dispatchEvent(Object.assign(new Event("dataavailable"), { data: new Blob([what]) }));
  }
}

const speaker = { gain: { value: 1 }, connect: vi.fn() };
const context = {
  createChannelMerger: () => ({ connect: vi.fn() }),
  createMediaStreamSource: () => ({ connect: vi.fn() }),
  createMediaStreamDestination: () => ({ stream: {} }),
  createGain: () => speaker,
} as unknown as AudioContext;

const microphone = {
  getAudioTracks: () => [
    { getSettings: () => ({ echoCancellation: true, deviceId: "d-1", groupId: "g-1" }) },
  ],
} as unknown as MediaStream;

// A key of its own per test: one still sending its last pieces is not the next one's.
const ROOM = { roomUrl: "https://room.test/", key: "k0" };
let tests = 0;

type Sent = { url: string; body: string; keepalive?: boolean };
let sent: Sent[];

/** jsdom's blobs are only read its own way. */
const textOf = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.readAsText(blob);
  });

/** What got to the room, as text. `says` decides each answer. */
function room(says: (url: string) => number = () => 200) {
  sent = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      const status = says(url);
      const body = await textOf(init.body as Blob);
      if (status === 200 && url.startsWith(`https://room.test/kept/${ROOM.key}/`)) sent.push({ url, body, keepalive: init.keepalive });
      return { ok: status === 200, status, json: async () => ({ at: 1234.5 }) };
    }),
  );
}

const names = () => sent.map(({ url }) => url.split("/").pop());
const noted = () =>
  sent
    .filter(({ url }) => url.includes("notes-"))
    .flatMap(({ body }) => JSON.parse(body) as { what: string; [more: string]: unknown }[]);

async function started() {
  const recording = startRecording(microphone, context, 1000);
  await vi.waitFor(() => expect(page.emit).not.toBe(nobody));
  return recording;
}
const nobody = () => {};

beforeEach(() => {
  ROOM.key = `k${++tests}`;
  page.emit = nobody;
  page.stopped = 0;
  speaker.gain.value = 1;
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  // Text in, text out: what compressing does is the browser's business.
  vi.stubGlobal("CompressionStream", undefined);
  room();
});
afterEach(() => {
  window.dispatchEvent(new Event("pagehide"));
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("whether a call is recorded", () => {
  it("sends nothing until the room says so, and then what came before too", async () => {
    const recording = await started();
    page.emit({ screen: "before the line" });
    FakeRecorder.last.sounds("hola");
    await recording.end();
    expect(fetch).not.toHaveBeenCalled();

    recording.keep(ROOM);

    await vi.waitFor(() => expect(names()).toContain("screen-00001.json"));
    const sound = sent.filter(({ url }) => url.includes("audio-")).map(({ body }) => body);
    expect(sound).toEqual(["hola", "tail"]);
  });

  it("drops everything when the room is not recording", async () => {
    const recording = await started();
    page.emit({ screen: "x" });
    FakeRecorder.last.sounds("hola");

    recording.keep(null);

    expect(page.stopped).toBe(1);
    expect(FakeRecorder.last.state).toBe("inactive");
    page.emit({ screen: "later" });
    await recording.end();
    window.dispatchEvent(new Event("pagehide"));
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("what is recorded", () => {
  it("goes out in pieces while the call lasts", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const recording = await started();
    recording.keep(ROOM);
    page.emit({ n: 1 });
    vi.advanceTimersByTime(PIECE_MS);
    await vi.waitFor(() => expect(names()).toContain("screen-00001.json"));
    page.emit({ n: 2 });
    vi.advanceTimersByTime(PIECE_MS);
    await vi.waitFor(() => expect(names()).toContain("screen-00002.json"));
    await recording.end();
  });

  it("says when each thing happened, and not which device it was", async () => {
    const recording = await started();
    recording.keep(ROOM);
    recording.note("line connected");
    await recording.end();
    await vi.waitFor(() => expect(noted().map(({ what }) => what)).toContain("call over"));

    const said = noted();
    expect(said.map(({ what }) => what)).toEqual(
      expect.arrayContaining(["call pressed", "microphone open", "sound starts", "line connected"]),
    );
    expect(said.find(({ what }) => what === "call pressed")?.pressedAt).toBe(1000);
    expect(said.find(({ what }) => what === "microphone open")?.settings).toEqual({
      echoCancellation: true,
    });
  });

  it("reads the room's clock on the sound it sends", async () => {
    const recording = await started();
    recording.keep(ROOM);
    await recording.end();
    await vi.waitFor(() => expect(noted().some(({ what }) => what === "clock")).toBe(true));
    const reading = noted().find(({ what }) => what === "clock")!;
    expect(reading.room).toBe(1234.5);
    expect(reading.back).toBeGreaterThanOrEqual(reading.sent as number);
  });

  it("has Talkeo silent while the speaker key is off", async () => {
    const recording = await started();
    recording.silence(true);
    expect(speaker.gain.value).toBe(0);
    recording.silence(false);
    expect(speaker.gain.value).toBe(1);
  });
});

describe("when something goes wrong", () => {
  it("tries again, and says which piece was lost and goes on", async () => {
    let refusals = 0;
    room((url) => {
      if (url.includes("audio-00001")) return 404;
      if (url.includes("audio-00002") && refusals++ === 0) return 503;
      return 200;
    });
    const recording = await started();
    recording.keep(ROOM);
    FakeRecorder.last.sounds("one");
    FakeRecorder.last.sounds("two");
    await recording.end();
    await vi.waitFor(() => expect(names()).toContain("audio-00002.webm"), 3000);
    await vi.waitFor(() =>
      expect(noted().find(({ what }) => what === "piece lost")?.name).toBe("audio-00001.webm"),
    );
  });

  it("a page that closes sends what is left, under what the browser allows it", async () => {
    const recording = await started();
    // The first piece never comes back: everything after it is still here.
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    recording.keep(ROOM);
    FakeRecorder.last.sounds("s".repeat(20_000));
    page.emit({ big: "x".repeat(LEAVING_CAP) });

    vi.mocked(fetch).mockClear();
    window.dispatchEvent(new Event("pagehide"));

    const calls = vi.mocked(fetch).mock.calls;
    expect(calls.every(([, init]) => init?.keepalive)).toBe(true);
    const went = calls.map(([url]) => String(url).split("/").pop());
    expect(went).toEqual(["notes-00001.json", "audio-00001.webm"]);
    const bytes = calls.reduce((n, [, init]) => n + (init!.body as Blob).size, 0);
    expect(bytes).toBeLessThanOrEqual(LEAVING_CAP);
    void recording.end();
  });

  it("a browser that cannot record leaves the call alone", async () => {
    vi.stubGlobal("MediaRecorder", undefined);
    const silent = await started();
    silent.hear({} as MediaStream);
    silent.silence(true);
    silent.keep(ROOM);
    await silent.end();

    const broken = { createChannelMerger: () => { throw new Error("no"); } };
    vi.stubGlobal("MediaRecorder", FakeRecorder);
    const none = startRecording(microphone, broken as unknown as AudioContext, 0);
    none.hear({} as MediaStream);
    none.keep(ROOM);
    await none.end();
  });
});
