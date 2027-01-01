import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { prepareCopies, READY_CAP_MS } from "./mic-copies";

class FakeWorker extends EventTarget {
  static last: FakeWorker;
  static says: "ready" | "nothing" | "error" = "ready";
  told: unknown[] = [];
  terminated = false;
  constructor() {
    super();
    FakeWorker.last = this;
    queueMicrotask(() => {
      if (FakeWorker.says === "ready") this.dispatchEvent(new MessageEvent("message", { data: "ready" }));
      if (FakeWorker.says === "error") this.dispatchEvent(new Event("error"));
    });
  }
  postMessage(what: unknown) {
    this.told.push(what);
  }
  terminate() {
    this.terminated = true;
  }
}

const line = () => ({ transform: null }) as unknown as RTCRtpSender;

beforeEach(() => {
  FakeWorker.says = "ready";
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("RTCRtpScriptTransform", class {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("offering copies to the room", () => {
  it("packs only once the room has agreed to the same number", async () => {
    const sender = line();
    const copies = await prepareCopies();
    expect(copies.agreed(3)).toBe(false);
    expect(copies.attach(sender)).toBe(3);
    expect(sender.transform).not.toBeNull();

    // A room from before this, or one that wants another number.
    expect(copies.agreed(undefined)).toBe(false);
    expect(copies.agreed(2)).toBe(false);
    expect(FakeWorker.last.told).toEqual([]);

    expect(copies.agreed(3)).toBe(true);
    expect(FakeWorker.last.told).toEqual(["pack"]);
  });

  it("offers nothing in a browser that cannot", async () => {
    vi.stubGlobal("RTCRtpScriptTransform", undefined);
    expect((await prepareCopies()).attach(line())).toBeUndefined();
  });

  it.each(["error", "nothing"] as const)(
    "never puts a worker that says %s in the way of their voice",
    async (says) => {
      vi.useFakeTimers();
      FakeWorker.says = says;
      const sender = line();
      const preparing = prepareCopies();
      await vi.advanceTimersByTimeAsync(READY_CAP_MS);
      const copies = await preparing;
      expect(copies.attach(sender)).toBeUndefined();
      expect(copies.agreed(3)).toBe(false);
      expect(sender.transform).toBeNull();
      expect(FakeWorker.last.terminated).toBe(true);
    },
  );
});
