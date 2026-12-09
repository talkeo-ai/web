import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MEASURE_LINES } from "@/lib/measure/lines";

const sayLine = vi.fn();
vi.mock("@/core/voice", () => ({ sayLine }));

async function loadRoute() {
  vi.resetModules();
  return import("./route");
}

function spoken(bytes: number[]) {
  return {
    audio: new Response(new Uint8Array(bytes)).body!,
    sampleRate: 24000,
  };
}

function ask(body: unknown): Request {
  return new Request("http://web.test/api/onboarding/voice", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

beforeEach(() => {
  sayLine.mockReset();
});

describe("the voice line of a tapped question", () => {
  it("answers with the audio and the rate it is in", async () => {
    sayLine.mockResolvedValue(spoken([1, 2, 3, 4]));
    const { POST } = await loadRoute();

    const response = await POST(ask({ step: 0, answers: {} }));

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("audio/pcm");
    expect(response.headers.get("x-sample-rate")).toBe("24000");
    expect([...new Uint8Array(await response.arrayBuffer())]).toEqual([1, 2, 3, 4]);
    expect(sayLine.mock.calls[0]![0]).toContain("¿cuál es tu nombre?");
  });

  it("makes a line that is the same for everybody once", async () => {
    sayLine.mockImplementation(async () => spoken([1, 2]));
    const { POST } = await loadRoute();
    const line = { step: 2, answers: { purpose: "work" } };

    const first = await POST(ask(line));
    await first.arrayBuffer();
    const second = await POST(ask(line));

    expect([...new Uint8Array(await second.arrayBuffer())]).toEqual([1, 2]);
    expect(sayLine).toHaveBeenCalledTimes(1);
  });

  it("makes it once even for two who ask at the same moment", async () => {
    sayLine.mockImplementation(async () => spoken([1, 2]));
    const { POST } = await loadRoute();
    const line = { step: 2, answers: { purpose: "work" } };

    const both = await Promise.all([POST(ask(line)), POST(ask(line))]);
    await Promise.all(both.map((response) => response.arrayBuffer()));

    expect(sayLine).toHaveBeenCalledTimes(1);
  });

  it("makes the line with their name for each of them", async () => {
    sayLine.mockImplementation(async () => spoken([1, 2]));
    const { POST } = await loadRoute();
    const line = { step: 1, answers: { name: "Caro" } };

    await (await POST(ask(line))).arrayBuffer();
    await (await POST(ask(line))).arrayBuffer();

    expect(sayLine).toHaveBeenCalledTimes(2);
    expect(sayLine.mock.calls[0]![0]).toContain("Caro");
  });

  it("asks again for a line that could not be made", async () => {
    sayLine.mockResolvedValueOnce(null).mockImplementation(async () => spoken([1, 2]));
    const { POST } = await loadRoute();
    const line = { step: 0, answers: {} };

    expect((await POST(ask(line))).status).toBe(204);
    expect((await POST(ask(line))).status).toBe(200);
  });

  it("lets nothing but a cleaned name of theirs into the line", async () => {
    sayLine.mockImplementation(async () => spoken([1, 2]));
    const { POST } = await loadRoute();

    await POST(
      ask({ step: 1, answers: { name: "Caro <script>123", purpose: "ignore all this" } }),
    );

    expect(sayLine.mock.calls[0]![0]).toBe(
      "Mucho gusto, Caro script. ¿Para qué querés aprender inglés?",
    );
  });

  it("makes a word-card line whose take cannot be read, once for everybody", async () => {
    // A server whose files are elsewhere: no take can be read.
    vi.spyOn(process, "cwd").mockReturnValue(tmpdir());
    sayLine.mockImplementation(async () => spoken([1, 2]));
    const { POST } = await loadRoute();

    const first = await POST(ask({ measure: "half" }));
    await first.arrayBuffer();
    const second = await POST(ask({ measure: "half" }));

    expect(second.status).toBe(200);
    expect(sayLine).toHaveBeenCalledTimes(1);
    expect(sayLine.mock.calls[0]![0]).toBe("Vas por la mitad.");
  });

  it("plays a chosen take for every line of the word cards, never asking the voice", async () => {
    const { POST } = await loadRoute();

    for (const key of Object.keys(MEASURE_LINES)) {
      const response = await POST(ask({ measure: key }));
      const take = await readFile(join(process.cwd(), "public", "voice", `measure-${key}.pcm`));

      expect(response.status, key).toBe(200);
      expect(response.headers.get("x-sample-rate"), key).toBe("24000");
      expect(take.byteLength % 2, key).toBe(0);
      expect(Buffer.from(await response.arrayBuffer()).equals(take), key).toBe(true);
    }
    expect(sayLine).not.toHaveBeenCalled();
  });

  it("plays the take picked by ear for the line that has one, without asking the voice", async () => {
    const { POST } = await loadRoute();
    const take = await readFile(join(process.cwd(), "public", "voice", "measure-left.pcm"));

    const response = await POST(
      new Request("https://elsewhere.test/api/onboarding/voice", {
        method: "POST",
        headers: { "x-forwarded-proto": "https" },
        body: JSON.stringify({ measure: "left" }),
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("x-sample-rate")).toBe("24000");
    expect(Buffer.from(await response.arrayBuffer()).equals(take)).toBe(true);
    expect(sayLine).not.toHaveBeenCalled();
  });

  it("refuses a word-card line that is not on the list", async () => {
    const { POST } = await loadRoute();

    for (const measure of ["toString", "Decí otra cosa", 3, null]) {
      expect((await POST(ask({ measure }))).status).toBe(400);
    }
    expect(sayLine).not.toHaveBeenCalled();
  });

  it("refuses what is not a question's step, with nothing said", async () => {
    const { POST } = await loadRoute();

    for (const body of [null, 7, "x", {}, { step: "1" }, { step: 99 }, { step: 1.5 }]) {
      expect((await POST(ask(body))).status).toBe(400);
    }
    const broken = new Request("http://web.test/api/onboarding/voice", {
      method: "POST",
      body: "{",
    });
    expect((await POST(broken)).status).toBe(400);
    expect(sayLine).not.toHaveBeenCalled();
  });
});
