/**
 * What the network did during a recorded call, once a second.
 *
 * A call can stay "connected" while a third of the microphone is being lost, and
 * the room cannot tell where: it only sees what did not arrive. This side knows
 * what was sent, over which route and kind of network, and what the room says it
 * got.
 *
 * No addresses and no device names: only kinds, ports, counts and times.
 */

export const NETWORK_EVERY_MS = 1000;

type Note = (what: string, more?: Record<string, unknown>) => void;
type Stat = Record<string, unknown> & { id: string; type: string };

/** What is read of each part of the line. Counts are since the call began. */
const ROUTE = [
  "state",
  "currentRoundTripTime",
  "availableOutgoingBitrate",
  "packetsSent",
  "bytesSent",
  "packetsReceived",
  "packetsDiscardedOnSend",
  "requestsSent",
  "responsesReceived",
  "consentRequestsSent",
];
// The port tells one connection from another over the same network.
const END = ["port", "candidateType","protocol", "networkType", "relayProtocol"];
const SENT = [
  "packetsSent",
  "bytesSent",
  "retransmittedPacketsSent",
  "totalPacketSendDelay",
  "targetBitrate",
];
const ROOM_GOT = ["packetsLost", "fractionLost", "jitter", "roundTripTime"];
const MICROPHONE = ["audioLevel", "totalAudioEnergy", "totalSamplesDuration"];
const HEARD = [
  "packetsReceived",
  "packetsLost",
  "packetsDiscarded",
  "jitter",
  "concealedSamples",
  "silentConcealedSamples",
  "concealmentEvents",
  "totalSamplesReceived",
  "jitterBufferDelay",
  "jitterBufferEmittedCount",
];

/** Starts reading. What it returns stops it. Whatever fails in it is only noted. */
export function watchNetwork(connection: RTCPeerConnection, note: Note): () => void {
  const device = (navigator as { connection?: EventTarget & Record<string, unknown> })
    .connection;
  const told = (what: string) => () => note(what, linkOf(device));
  const online = told("online");
  const offline = told("offline");
  const changed = told("link changed");
  const seen = () => note(`page ${document.visibilityState}`);
  window.addEventListener("online", online);
  window.addEventListener("offline", offline);
  document.addEventListener("visibilitychange", seen);
  device?.addEventListener?.("change", changed);

  // One at a time: a reading that is slow to come does not pile up others.
  let reading = false;
  const beat = setInterval(async () => {
    if (reading || connection.connectionState === "closed") return;
    reading = true;
    try {
      const stats = await connection.getStats();
      note("network", { link: linkOf(device), ...readingOf(stats) });
    } catch (error) {
      note("network unread", { why: (error as Error)?.name });
    }
    reading = false;
  }, NETWORK_EVERY_MS);

  return () => {
    clearInterval(beat);
    window.removeEventListener("online", online);
    window.removeEventListener("offline", offline);
    document.removeEventListener("visibilitychange", seen);
    device?.removeEventListener?.("change", changed);
  };
}

function readingOf(stats: RTCStatsReport): Record<string, unknown> {
  const all: Stat[] = [];
  stats.forEach((stat: Stat) => all.push(stat));
  const audio = (type: string) =>
    all.find((s) => s.type === type && (s.kind ?? "audio") === "audio");

  const transport = all.find((s) => s.type === "transport");
  const pairs = all.filter((s) => s.type === "candidate-pair");
  // Firefox has no transport and says it on the pair itself.
  const pair =
    pairs.find((s) => s.id === transport?.selectedCandidatePairId) ??
    pairs.find((s) => s.selected === true) ??
    pairs.find((s) => s.nominated === true && s.state === "succeeded");
  const end = (id: unknown) => only(all.find((s) => s.id === id), END);

  return {
    route: pair && {
      id: pair.id,
      ...only(pair, ROUTE),
      here: end(pair.localCandidateId),
      there: end(pair.remoteCandidateId),
    },
    sent: only(audio("outbound-rtp"), SENT),
    roomGot: only(audio("remote-inbound-rtp"), ROOM_GOT),
    microphone: only(audio("media-source"), MICROPHONE),
    heard: only(audio("inbound-rtp"), HEARD),
  };
}

/** The kind of network the machine says it is on, where the browser tells. */
function linkOf(device: Record<string, unknown> | undefined): Record<string, unknown> {
  return {
    online: navigator.onLine,
    ...only(device, ["type", "effectiveType", "downlink", "rtt"]),
  };
}

function only(
  from: Record<string, unknown> | undefined,
  names: string[],
): Record<string, unknown> | undefined {
  if (!from) return undefined;
  return Object.fromEntries(
    names.filter((name) => from[name] !== undefined).map((name) => [name, from[name]]),
  );
}
