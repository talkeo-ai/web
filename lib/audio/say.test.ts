import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const player = {
  begun: [] as string[],
  stops: 0,
  quiet: true,
  begins: vi.fn(async (id: string) => {
    player.begun.push(id);
    player.quiet = false;
  }),
  push: vi.fn(),
  ends: vi.fn(),
  stop: vi.fn(() => {
    player.stops += 1;
    player.quiet = true;
  }),
  drained: () => player.quiet,
};

vi.mock("./voice", () => ({
  voice: () => player,
  voiceUnlocked: () => true,
  unlockVoice: async () => {},
}));
vi.mock("./voice-muted", () => ({ voiceMuted: () => false }));

async function loadSay() {
  vi.resetModules();
  return import("./say");
}

/** Lets the line get as far as it can: its request, and whatever it waits on. */
const settle = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  player.begun = [];
  player.stops = 0;
  player.quiet = true;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(new Uint8Array([1, 2, 3, 4]), { headers: { "x-sample-rate": "24000" } }),
    ),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("a line of the onboarding, said", () => {
  it("cuts the line being said when another is asked for", async () => {
    const { sayQuestion } = await loadSay();

    await sayQuestion(0, {});
    await sayQuestion(1, {});

    expect(player.begun).toHaveLength(2);
    expect(player.stops).toBe(1);
  });

  it("waits for the line being said when asked to come after it", async () => {
    const { sayMeasure, sayQuestion, speaking } = await loadSay();

    await sayQuestion(7, {});
    void sayMeasure("intro", { after: true });
    await settle(2_000);

    expect(player.begun).toHaveLength(1);
    expect(player.stops).toBe(0);
    expect(speaking()).toBe(true);

    player.quiet = true;
    await settle(100);
    expect(player.begun).toHaveLength(1);
    await settle(400);
    expect(player.begun).toHaveLength(2);
  });

  it("lets a screen that leaves take its own lines and not its neighbour's", async () => {
    const { hush, sayMeasure, sayQuestion, speaking } = await loadSay();

    await sayQuestion(7, {});
    void sayMeasure("intro", { after: true });
    await settle(500);
    hush("measure");
    player.quiet = true;
    await settle(1_000);

    expect(player.stops).toBe(0);
    expect(player.begun).toHaveLength(1);
    expect(speaking()).toBe(false);
  });

  it("stops everything when nobody in particular is named", async () => {
    const { hush, sayMeasure, sayQuestion } = await loadSay();

    await sayQuestion(7, {});
    void sayMeasure("intro", { after: true });
    await settle(500);
    hush();
    await settle(1_000);

    expect(player.stops).toBe(1);
    expect(player.begun).toHaveLength(1);
  });

  it("tells whoever asked the moment the line starts to be heard", async () => {
    const { sayMeasure, sayQuestion } = await loadSay();
    const onHeard = vi.fn();

    await sayQuestion(7, {});
    void sayMeasure("right", { after: true, onHeard });
    await settle(2_000);
    expect(onHeard).not.toHaveBeenCalled();

    player.quiet = true;
    await settle(500);
    expect(onHeard).toHaveBeenCalledExactlyOnceWith(true);
  });

  it("tells them it will not be heard when there is no voice to say it", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 502 })));
    const { sayMeasure } = await loadSay();
    const onHeard = vi.fn();

    await sayMeasure("doubt", { onHeard });

    expect(onHeard).toHaveBeenCalledExactlyOnceWith(false);
    expect(player.begun).toHaveLength(0);
  });

  it("tells nothing about a line that was cut", async () => {
    const { hush, sayMeasure, sayQuestion } = await loadSay();
    const onHeard = vi.fn();

    await sayQuestion(7, {});
    void sayMeasure("right", { after: true, onHeard });
    await settle(500);
    hush("measure");
    player.quiet = true;
    await settle(1_000);

    expect(onHeard).not.toHaveBeenCalled();
  });

  it("does not wait for ever on a voice that never says it is done", async () => {
    const { sayMeasure, sayQuestion } = await loadSay();

    await sayQuestion(7, {});
    void sayMeasure("intro", { after: true });
    await settle(13_000);

    expect(player.begun).toHaveLength(2);
  });
});
