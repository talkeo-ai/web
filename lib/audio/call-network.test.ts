import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { NETWORK_EVERY_MS, watchNetwork } from "./call-network";

const SECRET = "192.168.1.7";

/** What Chrome answers, cut down, with what must never be kept still in it. */
const chrome = (over: Record<string, unknown> = {}) => [
  { id: "T", type: "transport", selectedCandidatePairId: "P2" },
  { id: "P1", type: "candidate-pair", nominated: true, state: "succeeded" },
  {
    id: "P2",
    type: "candidate-pair",
    state: "succeeded",
    localCandidateId: "L",
    remoteCandidateId: "R",
    currentRoundTripTime: 0.146,
    availableOutgoingBitrate: 42_000,
    ...over,
  },
  { id: "L", type: "local-candidate", candidateType: "srflx", networkType: "wifi", address: SECRET, port: 50123 },
  { id: "R", type: "remote-candidate", candidateType: "host", protocol: "udp", ip: SECRET },
  { id: "O", type: "outbound-rtp", kind: "audio", packetsSent: 500, targetBitrate: 32_000 },
  { id: "B", type: "remote-inbound-rtp", kind: "audio", packetsLost: 160, fractionLost: 0.33 },
  { id: "M", type: "media-source", kind: "audio", audioLevel: 0.2, trackIdentifier: "mic-1" },
  { id: "I", type: "inbound-rtp", kind: "audio", packetsReceived: 400, packetsLost: 0 },
];

const answers = (rows: unknown[]) => ({
  connectionState: "connected",
  getStats: vi.fn(async () => new Map((rows as { id: string }[]).map((r) => [r.id, r]))),
});
type Line = ReturnType<typeof answers>;

let notes: { what: string; [more: string]: unknown }[];
let stop: (() => void) | undefined;
const watch = (line: Partial<Line>) => {
  stop = watchNetwork(line as unknown as RTCPeerConnection, (what, more) =>
    notes.push({ what, ...more }),
  );
};

beforeEach(() => {
  vi.useFakeTimers();
  notes = [];
});
afterEach(() => {
  stop?.();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("says each second what was sent, by which route, and what the room got", async () => {
  watch(answers(chrome()));
  await vi.advanceTimersByTimeAsync(2 * NETWORK_EVERY_MS);

  expect(notes).toHaveLength(2);
  expect(notes[0]).toMatchObject({
    what: "network",
    link: { online: true },
    route: {
      id: "P2",
      currentRoundTripTime: 0.146,
      availableOutgoingBitrate: 42_000,
      here: { candidateType: "srflx", networkType: "wifi", port: 50123 },
      there: { candidateType: "host", protocol: "udp" },
    },
    sent: { packetsSent: 500, targetBitrate: 32_000 },
    roomGot: { packetsLost: 160, fractionLost: 0.33 },
    microphone: { audioLevel: 0.2 },
    heard: { packetsReceived: 400, packetsLost: 0 },
  });
});

it("keeps no address and no device", async () => {
  watch(answers(chrome()));
  await vi.advanceTimersByTimeAsync(NETWORK_EVERY_MS);
  const kept = JSON.stringify(notes);
  expect(kept).not.toContain(SECRET);
  expect(kept).not.toContain("mic-1");
});

it("finds the route where the browser only marks it on the pair", async () => {
  const rows = chrome({ selected: true }).filter(({ type }) => type !== "transport");
  watch(answers(rows));
  await vi.advanceTimersByTimeAsync(NETWORK_EVERY_MS);
  expect(notes[0]).toMatchObject({ route: { id: "P2" } });
});

it("before there is a route says so by leaving it out", async () => {
  watch(answers([]));
  await vi.advanceTimersByTimeAsync(NETWORK_EVERY_MS);
  expect(notes[0]).toMatchObject({ what: "network", route: undefined, sent: undefined });
});

it("says the kind of network where the browser tells, and when it changes", async () => {
  const device = Object.assign(new EventTarget(), { type: "wifi", effectiveType: "4g" });
  vi.stubGlobal("navigator", { onLine: true, connection: device });
  watch(answers(chrome()));
  device.type = "cellular";
  device.dispatchEvent(new Event("change"));
  window.dispatchEvent(new Event("offline"));
  expect(notes).toEqual([
    { what: "link changed", online: true, type: "cellular", effectiveType: "4g" },
    { what: "offline", online: true, type: "cellular", effectiveType: "4g" },
  ]);
});

it("does not pile up readings when one is slow, and goes on after one fails", async () => {
  let fail: (why: Error) => void = () => {};
  const getStats = vi
    .fn()
    .mockImplementationOnce(() => new Promise((_, no) => (fail = no)))
    .mockResolvedValue(new Map());
  watch({ connectionState: "connected", getStats });
  await vi.advanceTimersByTimeAsync(5 * NETWORK_EVERY_MS);
  expect(getStats).toHaveBeenCalledTimes(1);
  fail(new TypeError("closed"));
  await vi.advanceTimersByTimeAsync(NETWORK_EVERY_MS);
  expect(notes.map(({ what }) => what)).toEqual(["network unread", "network"]);
});

it("stops with the call", async () => {
  const line = answers(chrome());
  watch(line);
  stop?.();
  await vi.advanceTimersByTimeAsync(3 * NETWORK_EVERY_MS);
  window.dispatchEvent(new Event("online"));
  document.dispatchEvent(new Event("visibilitychange"));
  expect(line.getStats).not.toHaveBeenCalled();
  expect(notes).toEqual([]);
});
