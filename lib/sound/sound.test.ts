import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The elements are cached for the life of the module, which is the behaviour
 * worth having and the reason every test here loads it fresh.
 */

class FakeAudio {
  static created: FakeAudio[] = [];

  preload = "";
  currentTime = 0;
  playbackRate = 1;
  preservesPitch = true;
  readyState = 0;
  plays = 0;
  loads = 0;
  pauses = 0;
  reject = false;

  constructor(readonly src: string) {
    FakeAudio.created.push(this);
  }

  play() {
    this.plays += 1;
    return this.reject ? Promise.reject(new Error("blocked")) : Promise.resolve();
  }

  load() {
    this.loads += 1;
  }

  pause() {
    this.pauses += 1;
  }
}

async function loadSound() {
  vi.resetModules();
  return import("@/lib/sound");
}

beforeEach(() => {
  FakeAudio.created = [];
  localStorage.clear();
  vi.stubGlobal("Audio", FakeAudio);
});

afterEach(() => vi.unstubAllGlobals());

describe("the interface's sounds", () => {
  it("builds one element per sound and keeps it", async () => {
    const { playSound } = await loadSound();

    playSound("option.select");
    playSound("option.select");
    playSound("option.select");

    expect(FakeAudio.created).toHaveLength(1);
    expect(FakeAudio.created[0]!.plays).toBe(3);
  });

  it("gives each event the file of its sound", async () => {
    const { playSound } = await loadSound();

    playSound("option.select");
    playSound("option.deselect");
    playSound("onboarding.start");

    expect(FakeAudio.created.map((audio) => audio.src)).toEqual([
      "/sounds/select.wav",
      "/sounds/tick.wav",
      "/sounds/start.wav",
    ]);
  });

  it("rewinds, so a second press during the first is heard", async () => {
    const { playSound } = await loadSound();

    playSound("option.select");
    const element = FakeAudio.created[0]!;
    element.currentTime = 0.012;

    playSound("option.select");
    expect(element.currentTime).toBe(0);
  });

  it("plays the swipe a little differently each time, and nothing else", async () => {
    const { playSound } = await loadSound();

    playSound("option.select");
    for (let played = 0; played < 20; played += 1) playSound("card.swipe");

    const [select, swipe] = FakeAudio.created;
    expect(select!.playbackRate).toBe(1);
    expect(swipe!.preservesPitch).toBe(false);
    expect(swipe!.playbackRate).toBeGreaterThanOrEqual(0.95);
    expect(swipe!.playbackRate).toBeLessThanOrEqual(1.05);
    expect(swipe!.playbackRate).not.toBe(1);
  });

  it("swallows a refused play rather than breaking the press", async () => {
    const { playSound } = await loadSound();

    playSound("option.select");
    FakeAudio.created[0]!.reject = true;

    expect(() => playSound("option.select")).not.toThrow();
  });

  it("survives an environment with no audio at all", async () => {
    vi.stubGlobal("Audio", undefined);
    const { playSound, preloadSounds } = await loadSound();

    expect(() => playSound("option.select")).not.toThrow();
    expect(() => preloadSounds()).not.toThrow();
  });

  it("fetches every sound up front, so the first press is not silent", async () => {
    const { preloadSounds } = await loadSound();

    preloadSounds();

    expect(FakeAudio.created).toHaveLength(7);
    expect(FakeAudio.created.every((audio) => audio.loads === 1)).toBe(true);
  });

  it("fetches only what a screen asks for, and never twice", async () => {
    const { preloadSounds } = await loadSound();

    preloadSounds("onboarding.start");
    FakeAudio.created[0]!.readyState = 4;
    preloadSounds("onboarding.start");

    expect(FakeAudio.created.map((audio) => audio.src)).toEqual([
      "/sounds/start.wav",
    ]);
    expect(FakeAudio.created[0]!.loads).toBe(1);
  });
});

describe("turning the sounds off", () => {
  it("plays and fetches nothing while they are off", async () => {
    const { playSound, preloadSounds, setSoundsMuted } = await loadSound();

    setSoundsMuted(true);
    preloadSounds();
    playSound("onboarding.start");

    expect(FakeAudio.created).toHaveLength(0);
  });

  it("stops what is sounding", async () => {
    const { playSound, setSoundsMuted } = await loadSound();

    playSound("onboarding.start");
    setSoundsMuted(true);

    expect(FakeAudio.created[0]!.pauses).toBe(1);
  });

  it("is remembered on the next visit, and so is turning them back on", async () => {
    const first = await loadSound();
    first.setSoundsMuted(true);

    const second = await loadSound();
    expect(second.soundsMuted()).toBe(true);
    second.setSoundsMuted(false);

    const third = await loadSound();
    expect(third.soundsMuted()).toBe(false);
    third.playSound("option.select");
    expect(FakeAudio.created.at(-1)!.plays).toBe(1);
  });

  it("tells whoever shows the setting", async () => {
    const { setSoundsMuted, subscribeSoundsMuted } = await loadSound();
    const listener = vi.fn();

    const stop = subscribeSoundsMuted(listener);
    setSoundsMuted(true);
    stop();
    setSoundsMuted(false);

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("leaves the sounds on where the store cannot be read", async () => {
    vi.stubGlobal("localStorage", {
      getItem() {
        throw new Error("denied");
      },
      setItem() {
        throw new Error("denied");
      },
      removeItem() {
        throw new Error("denied");
      },
    });
    const { playSound, setSoundsMuted, soundsMuted } = await loadSound();

    expect(soundsMuted()).toBe(false);
    playSound("option.select");
    expect(FakeAudio.created[0]!.plays).toBe(1);
    expect(() => setSoundsMuted(true)).not.toThrow();
    expect(soundsMuted()).toBe(true);
  });
});
