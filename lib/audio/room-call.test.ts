import { afterEach, describe, expect, it, vi } from "vitest";

import {
  CONNECT_CAP_MS,
  GATHER_CAP_MS,
  openCall,
  RECOVER_MS,
  STUN_URL,
  worthAskingAgain,
  type MicRefusal,
  type RoomCall,
} from "./room-call";

/**
 * What the microphone says when it does not open.
 *
 * ⚠ There was no test file here at all, and the code it covers handed the screen
 * `error.message` — whatever English sentence the browser happened to carry — for
 * every cause it did not recognise. The screen threw it away and said one thing
 * for all of them, including telling somebody to press again when their browser
 * had decided never to ask them again.
 *
 * So the assertion in every case below is the same: the REASON, because that is
 * what decides what the person is offered.
 */

function failing(name: string) {
  return vi.fn().mockRejectedValue(
    Object.assign(new Error(name), { name }),
  );
}

/** The browser's own answer about the permission, or its absence. */
function permissions(state: PermissionState | "absent") {
  if (state === "absent") {
    Object.assign(navigator, { permissions: undefined });
    return;
  }
  Object.assign(navigator, {
    permissions: { query: vi.fn().mockResolvedValue({ state }) },
  });
}

function media(getUserMedia: unknown) {
  Object.assign(navigator, { mediaDevices: { getUserMedia } });
}

async function refusalOf(): Promise<MicRefusal | "opened"> {
  const result = await openCall();
  return result.ok ? "opened" : result.refusal;
}

afterEach(() => {
  Object.assign(navigator, { mediaDevices: undefined, permissions: undefined });
  vi.restoreAllMocks();
});

describe("why the microphone did not open", () => {
  it("is a refusal they can retry when they said no once", async () => {
    media(failing("NotAllowedError"));
    permissions("prompt");

    expect(await refusalOf()).toBe("denied");
    expect(worthAskingAgain("denied")).toBe(true);
  });

  it("is a block they cannot retry when the browser has already decided", async () => {
    // Same DOMException, opposite advice. Chrome refuses instantly and never
    // raises a prompt again, so "press again" is a sentence that wastes their
    // time — which is what they used to get.
    media(failing("NotAllowedError"));
    permissions("denied");

    expect(await refusalOf()).toBe("blocked");
    expect(worthAskingAgain("blocked")).toBe(false);
  });

  it("falls on the retryable side when the browser will not say", async () => {
    // Firefox and Safari do not answer for the microphone. Not knowing must not
    // become "your browser is blocking you", which sends somebody into settings
    // for a prompt they merely dismissed.
    media(failing("NotAllowedError"));
    permissions("absent");

    expect(await refusalOf()).toBe("denied");
  });

  it("tells a missing device from a refused one", async () => {
    media(failing("NotFoundError"));
    expect(await refusalOf()).toBe("missing");
    expect(worthAskingAgain("missing")).toBe(false);
  });

  it("tells a device somebody else is holding", async () => {
    // Common on Windows when another app has the microphone. Pressing again is
    // worth it, because closing the other app is a thing they can do.
    media(failing("NotReadableError"));
    expect(await refusalOf()).toBe("busy");
    expect(worthAskingAgain("busy")).toBe(true);
  });

  it("says so when the API is not even there", async () => {
    // http, not https. `navigator.mediaDevices` is undefined and the old code
    // reported "no microphone on this device", which is a different problem
    // with a different fix.
    Object.assign(navigator, { mediaDevices: undefined });
    expect(await refusalOf()).toBe("insecure");
    expect(worthAskingAgain("insecure")).toBe(false);
  });

  it("does not blame them for something of ours", async () => {
    media(failing("SomethingNobodyHasHeardOf"));
    expect(await refusalOf()).toBe("unknown");
  });
});


// --- the line itself -------------------------------------------------------

/** The parts of a peer connection the call touches, with the events by hand. */
class FakePeer {
  static last: FakePeer;
  static startsAs: RTCIceGatheringState = "complete";
  /** Whether the line connects by itself once the answer is applied. */
  static connects = true;
  iceGatheringState: RTCIceGatheringState = FakePeer.startsAs;
  connectionState: RTCPeerConnectionState = "new";
  localDescription: { type: string; sdp: string } | null = null;
  remote: { type: string; sdp: string } | null = null;
  added: unknown[] = [];
  closed = false;
  getStats = vi.fn(async () => new Map());
  private listeners = new Map<string, Set<() => void>>();
  private trackListeners: ((event: unknown) => void)[] = [];

  constructor(readonly config?: RTCConfiguration) {
    FakePeer.last = this;
  }
  addTrack(track: unknown) {
    this.added.push(track);
  }
  addEventListener(name: string, handler: (event: never) => void) {
    if (name === "track") {
      this.trackListeners.push(handler as (event: unknown) => void);
      return;
    }
    const set = this.listeners.get(name) ?? new Set();
    set.add(handler as () => void);
    this.listeners.set(name, set);
  }
  removeEventListener(name: string, handler: () => void) {
    this.listeners.get(name)?.delete(handler);
  }
  async createOffer() {
    return { type: "offer", sdp: "v=0 offer" };
  }
  async setLocalDescription(description: { type: string; sdp: string }) {
    this.localDescription = description;
  }
  async setRemoteDescription(description: { type: string; sdp: string }) {
    this.remote = description;
    if (FakePeer.connects) this.becomes("connected");
  }
  close() {
    this.closed = true;
  }
  /** Test-side: the browser changing its mind about the connection. */
  becomes(state: RTCPeerConnectionState) {
    this.connectionState = state;
    this.listeners.get("connectionstatechange")?.forEach((fn) => fn());
  }
  gathering(state: RTCIceGatheringState) {
    this.iceGatheringState = state;
    this.listeners.get("icegatheringstatechange")?.forEach((fn) => fn());
  }
  hears(stream: unknown) {
    this.trackListeners.forEach((fn) => fn({ streams: [stream], track: {} }));
  }
}

function microphone() {
  const track = { enabled: true, stop: vi.fn() };
  const stream = {
    getAudioTracks: () => [track],
    getTracks: () => [track],
  };
  media(vi.fn().mockResolvedValue(stream));
  return track;
}

function answering(status: number, body: unknown = { type: "answer", sdp: "v=0 answer" }) {
  const fetcher = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  });
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

async function opened(): Promise<RoomCall> {
  const result = await openCall();
  if (!result.ok) throw new Error(`did not open: ${result.refusal}`);
  return result.call;
}

const ROOM = { roomUrl: "https://room.test/rooms/abc/", token: "tok" };

function withPeer() {
  FakePeer.startsAs = "complete";
  FakePeer.connects = true;
  vi.stubGlobal("RTCPeerConnection", FakePeer);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
}

describe("joining the room", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("posts the offer with the token and applies the answer", async () => {
    microphone();
    withPeer();
    const fetcher = answering(200);

    const call = await opened();
    const joined = await call.join(ROOM);

    expect(joined).toEqual({ ok: true });
    const [url, init] = fetcher.mock.calls[0]!;
    expect(url).toBe("https://room.test/rooms/abc/offer");
    expect(JSON.parse(init.body)).toEqual({
      sdp: "v=0 offer",
      type: "offer",
      token: "tok",
    });
    expect(FakePeer.last.remote).toEqual({ type: "answer", sdp: "v=0 answer" });
  });

  it("leaves out the addresses only their own network can look up, and keeps the rest", async () => {
    microphone();
    withPeer();
    const fetcher = answering(200);
    const open = "a=candidate:2 1 udp 1677729535 203.0.113.7 51000 typ srflx raddr 0.0.0.0 rport 0";
    vi.spyOn(FakePeer.prototype, "createOffer").mockResolvedValue({
      type: "offer",
      sdp: [
        "v=0",
        "a=candidate:1 1 udp 2122260223 4f1c2b7e-9d1a-4c55-8a51-1f0a.local 51000 typ host",
        open,
        "a=end-of-candidates",
        "",
      ].join("\r\n"),
    });

    await (await opened()).join(ROOM);

    expect(JSON.parse(fetcher.mock.calls[0]![1].body).sdp).toBe(
      ["v=0", open, "a=end-of-candidates", ""].join("\r\n"),
    );
  });

  it("asks a STUN server for its public address, so a host with no inbound UDP can reach it", async () => {
    microphone();
    withPeer();
    answering(200);

    await (await opened()).join(ROOM);

    expect(FakePeer.last.config?.iceServers).toEqual([{ urls: STUN_URL }]);
  });

  it("sends the microphone on the line", async () => {
    const track = microphone();
    withPeer();
    answering(200);

    await (await opened()).join(ROOM);

    expect(FakePeer.last.added).toEqual([track]);
  });

  it("mute silences the track without closing the line", async () => {
    const track = microphone();
    withPeer();
    answering(200);
    const call = await opened();
    await call.join(ROOM);

    call.mute(true);
    expect(track.enabled).toBe(false);
    expect(FakePeer.last.closed).toBe(false);
    call.mute(false);
    expect(track.enabled).toBe(true);
  });

  it("the speaker key silences Talkeo in the call, pressed before or after the voice arrives", async () => {
    microphone();
    withPeer();
    const played: HTMLMediaElement[] = [];
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (
      this: HTMLMediaElement,
    ) {
      played.push(this);
      return Promise.resolve();
    });
    answering(200);
    const call = await opened();
    await call.join(ROOM);

    call.silence(true);
    FakePeer.last.hears({});
    expect(played).toHaveLength(1);
    expect(played[0].muted).toBe(true);
    call.silence(false);
    expect(played[0].muted).toBe(false);
  });

  it.each([
    [401, "expired"],
    [409, "busy"],
    [413, "unavailable"],
    [500, "unavailable"],
  ])("reads a %s from the room as %s, and lets go of the microphone", async (status, failure) => {
    const track = microphone();
    withPeer();
    answering(status, { detail: "no" });

    const joined = await (await opened()).join(ROOM);

    expect(joined).toEqual({ ok: false, failure });
    // A failed join is not a call to hang up: the recording light must go off.
    expect(track.stop).toHaveBeenCalled();
    expect(FakePeer.last.closed).toBe(true);
  });

  const ANSWER = { type: "answer", sdp: "v=0 answer", pc_id: "pc-1" };
  const hangUps = (fetcher: ReturnType<typeof answering>) =>
    fetcher.mock.calls.filter(([url]) => String(url).endsWith("/hangup"));

  it("tells the room when they hang up, once, so the next call is let in", async () => {
    microphone();
    withPeer();
    const fetcher = answering(200, ANSWER);
    const call = await opened();
    await call.join(ROOM);
    expect(hangUps(fetcher)).toHaveLength(0);

    call.close();
    call.close();
    window.dispatchEvent(new Event("pagehide"));

    const [[url, init], ...more] = hangUps(fetcher);
    expect(more).toHaveLength(0);
    expect(url).toBe("https://room.test/rooms/abc/hangup");
    expect(init.keepalive).toBe(true);
    expect(JSON.parse(init.body)).toEqual({ pc_id: "pc-1" });
  });

  it("tells the room when the page goes away mid-call", async () => {
    microphone();
    withPeer();
    const fetcher = answering(200, ANSWER);
    await (await opened()).join(ROOM);

    window.dispatchEvent(new Event("pagehide"));
    expect(hangUps(fetcher)).toHaveLength(1);
  });

  it("tells the room when they left while it was answering", async () => {
    microphone();
    withPeer();
    const fetcher = answering(200, ANSWER);
    let answer = () => {};
    fetcher.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: () => new Promise((resolve) => (answer = () => resolve(ANSWER))),
    });
    const call = await opened();
    const joining = call.join(ROOM);
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
    call.close();
    expect(hangUps(fetcher)).toHaveLength(0);
    answer();

    expect(await joining).toEqual({ ok: false, failure: "unavailable" });
    expect(hangUps(fetcher)).toHaveLength(1);
  });

  it("says unavailable when the room cannot be reached at all", async () => {
    microphone();
    withPeer();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));

    expect(await (await opened()).join(ROOM)).toEqual({
      ok: false,
      failure: "unavailable",
    });
  });

  it("is not open until the line connects: what they say before is heard by nobody", async () => {
    microphone();
    withPeer();
    FakePeer.connects = false;
    answering(200);
    const joined = vi.fn();
    const joining = (await opened()).join(ROOM).then(joined);

    await vi.waitFor(() => expect(FakePeer.last.remote).not.toBeNull());
    FakePeer.last.becomes("connecting");
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(joined).not.toHaveBeenCalled();

    FakePeer.last.becomes("connected");
    await joining;
    expect(joined).toHaveBeenCalledWith({ ok: true });
  });

  it.each(["fails", "never connects"])("lets go of everything when the line %s", async (how) => {
    vi.useFakeTimers();
    const track = microphone();
    withPeer();
    FakePeer.connects = false;
    const fetcher = answering(200, ANSWER);
    const joining = (await opened()).join(ROOM);
    await vi.advanceTimersByTimeAsync(0);

    if (how === "fails") FakePeer.last.becomes("failed");
    else await vi.advanceTimersByTimeAsync(CONNECT_CAP_MS);

    expect(await joining).toEqual({ ok: false, failure: "unavailable" });
    expect(track.stop).toHaveBeenCalled();
    expect(hangUps(fetcher)).toHaveLength(1);
  });

  it("waits for the network paths, but only up to the cap", async () => {
    vi.useFakeTimers();
    microphone();
    withPeer();
    FakePeer.startsAs = "gathering";
    const fetcher = answering(200);
    const joining = (await opened()).join(ROOM);

    await vi.advanceTimersByTimeAsync(GATHER_CAP_MS - 100);
    expect(fetcher).not.toHaveBeenCalled();
    // Gathering never says it is done on this machine: what is gathered goes.
    await vi.advanceTimersByTimeAsync(200);
    expect(await joining).toEqual({ ok: true });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("sends as soon as gathering finishes, without waiting out the cap", async () => {
    vi.useFakeTimers();
    microphone();
    withPeer();
    FakePeer.startsAs = "gathering";
    const fetcher = answering(200);
    const joining = (await opened()).join(ROOM);

    await vi.advanceTimersByTimeAsync(50);
    FakePeer.last.gathering("complete");
    await vi.advanceTimersByTimeAsync(0);

    expect(await joining).toEqual({ ok: true });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  describe("when the room is recording the call", () => {
    /** Enough of the browser for the recorder to run; its sound comes when told to. */
    function recorder() {
      class Recorder extends EventTarget {
        static isTypeSupported = () => true;
        state = "inactive";
        start() {
          this.state = "recording";
        }
        stop() {
          this.state = "inactive";
          const data = new Blob(["what they said"]);
          this.dispatchEvent(Object.assign(new Event("dataavailable"), { data }));
          this.dispatchEvent(new Event("stop"));
        }
      }
      type Node = { connect: (to: Node, from?: number, side?: number) => void; gain: { value: number }; stream: object };
      const node = (): Node => ({ connect: vi.fn(), gain: { value: 1 }, stream: {} });
      const closed = vi.fn(async () => {});
      // What is wired into each side of the file, through whatever is in between.
      const both = node();
      const speaker = node();
      const sides: Record<number, unknown[]> = { 0: [], 1: [] };
      const atSpeaker: unknown[] = [];
      speaker.connect = (to, _from, side) => void (to === both && sides[side!]!.push(atSpeaker));
      vi.stubGlobal("MediaRecorder", Recorder);
      vi.stubGlobal(
        "AudioContext",
        class {
          state = "running";
          createAnalyser = node;
          createChannelMerger = () => both;
          createGain = () => speaker;
          createMediaStreamSource = (stream: unknown): Node => ({
            ...node(),
            connect: (to, _from, side) => {
              if (to === both) sides[side!]!.push(stream);
              if (to === speaker) atSpeaker.push(stream);
            },
          });
          createMediaStreamDestination = node;
          close = closed;
        },
      );
      return Object.assign(closed, { sides, speaker });
    }

    it("records them on one side and Talkeo, as played, on the other", async () => {
      const track = microphone();
      withPeer();
      const { sides, speaker } = recorder();
      answering(200, { ...ANSWER, keep: { key: "k-9" } });
      const call = await opened();
      await call.join(ROOM);
      const talkeo = { talkeo: true };
      FakePeer.last.hears(talkeo);

      const theirs = sides[0] as MediaStream[];
      expect(theirs.map((stream) => stream.getAudioTracks())).toEqual([[track]]);
      expect(sides[1]).toEqual([[talkeo]]);

      call.silence(true);
      expect(speaker.gain.value).toBe(0);
      call.silence(false);
      expect(speaker.gain.value).toBe(1);
      call.close();
    });

    it.each([
      ["while it is recorded", { keep: { key: "k-9" } }, true],
      ["not when it is not", {}, false],
    ])("reads the network %s, and no longer once it is over", async (_, kept, reads) => {
      microphone();
      withPeer();
      recorder();
      answering(200, { ...ANSWER, ...kept });
      const call = await opened();
      await call.join(ROOM);
      await new Promise((resolve) => setTimeout(resolve, 1200));
      const { getStats } = FakePeer.last;
      expect(getStats.mock.calls.length > 0).toBe(reads);
      call.close();
      getStats.mockClear();
      await new Promise((resolve) => setTimeout(resolve, 1200));
      expect(getStats).not.toHaveBeenCalled();
    });

    it("notes when they turn their microphone off and on", async () => {
      microphone();
      withPeer();
      recorder();
      vi.stubGlobal("CompressionStream", undefined);
      const fetcher = answering(200, { ...ANSWER, keep: { key: "k-9" } });
      const call = await opened();
      await call.join(ROOM);
      call.mute(true);
      call.mute(false);
      call.close();
      await vi.waitFor(() => expect(pieces(fetcher).some((url) => url.includes("notes-"))).toBe(true));
      const notes = fetcher.mock.calls.filter(([url]) => (url as string).includes("notes-"));
      const read = await Promise.all(
        notes.map(
          ([, init]) =>
            new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result as string);
              reader.readAsText(init.body as Blob);
            }),
        ),
      );
      expect(read.join()).toMatch(/"microphone off".*"microphone on"/);
    });

    const pieces = (fetcher: ReturnType<typeof answering>) =>
      fetcher.mock.calls.map(([url]) => url as string).filter((url) => url.includes("/kept/"));

    it("sends its half with the key that came in the answer", async () => {
      microphone();
      withPeer();
      const closed = recorder();
      const fetcher = answering(200, { ...ANSWER, keep: { key: "k-9" } });
      const call = await opened();
      await call.join(ROOM);
      call.close();

      await vi.waitFor(() =>
        expect(pieces(fetcher).some((url) => url.includes("audio-00001"))).toBe(true),
      );
      expect(pieces(fetcher)[0]).toMatch(/^https:\/\/room\.test\/rooms\/abc\/kept\/k-9\//);
      expect(closed).toHaveBeenCalledOnce();
    });

    it("sends nothing when the answer has no key", async () => {
      microphone();
      withPeer();
      recorder();
      const fetcher = answering(200, ANSWER);
      const call = await opened();
      await call.join(ROOM);
      call.close();
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(pieces(fetcher)).toEqual([]);
    });

    it("sends it too when they hung up while the room was answering", async () => {
      microphone();
      withPeer();
      recorder();
      const fetcher = answering(200, ANSWER);
      let answer = () => {};
      fetcher.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () =>
          new Promise((resolve) => (answer = () => resolve({ ...ANSWER, keep: { key: "k-9" } }))),
      });
      const call = await opened();
      const joining = call.join(ROOM);
      await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
      call.close();
      answer();
      await joining;
      await vi.waitFor(() =>
        expect(pieces(fetcher).some((url) => url.includes("audio-00001"))).toBe(true),
      );
    });

    it("sends nothing when they cancel before the room is asked", async () => {
      microphone();
      withPeer();
      FakePeer.startsAs = "gathering";
      const closed = recorder();
      const fetcher = answering(200, { ...ANSWER, keep: { key: "k-9" } });
      const call = await opened();
      const joining = call.join(ROOM);
      call.close();
      FakePeer.last.gathering("complete");
      expect(await joining).toEqual({ ok: false, failure: "unavailable" });
      await vi.waitFor(() => expect(closed).toHaveBeenCalledOnce());
      expect(fetcher).not.toHaveBeenCalled();
    });

    it("sends nothing when the room never let them in", async () => {
      microphone();
      withPeer();
      const closed = recorder();
      const fetcher = answering(409);
      await (await opened()).join(ROOM);
      await vi.waitFor(() => expect(closed).toHaveBeenCalledOnce());
      expect(pieces(fetcher)).toEqual([]);
    });
  });

  it("closing stops the tracks and closes the connection", async () => {
    const track = microphone();
    withPeer();
    answering(200);
    const call = await opened();
    await call.join(ROOM);

    call.close();

    expect(track.stop).toHaveBeenCalled();
    expect(FakePeer.last.closed).toBe(true);
  });
});

describe("losing the line", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("tells the screen when the connection fails", async () => {
    const track = microphone();
    withPeer();
    answering(200);
    const call = await opened();
    const lost = vi.fn();
    call.onLost(lost);
    await call.join(ROOM);

    FakePeer.last.becomes("failed");

    expect(lost).toHaveBeenCalledTimes(1);
    expect(track.stop).toHaveBeenCalled();
  });

  it("gives a dropped connection time to come back before calling it lost", async () => {
    vi.useFakeTimers();
    microphone();
    withPeer();
    answering(200);
    const call = await opened();
    const lost = vi.fn();
    call.onLost(lost);
    await call.join(ROOM);

    FakePeer.last.becomes("disconnected");
    await vi.advanceTimersByTimeAsync(RECOVER_MS - 100);
    FakePeer.last.becomes("connected");
    await vi.advanceTimersByTimeAsync(RECOVER_MS * 2);
    expect(lost).not.toHaveBeenCalled();

    FakePeer.last.becomes("disconnected");
    await vi.advanceTimersByTimeAsync(RECOVER_MS + 100);
    expect(lost).toHaveBeenCalledTimes(1);
  });

  it("does not report a hang-up as a lost line", async () => {
    microphone();
    withPeer();
    answering(200);
    const call = await opened();
    const lost = vi.fn();
    call.onLost(lost);
    await call.join(ROOM);

    call.close();
    FakePeer.last.becomes("failed");

    expect(lost).not.toHaveBeenCalled();
  });
});
