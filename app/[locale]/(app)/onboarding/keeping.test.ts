import { beforeEach, describe, expect, it, vi } from "vitest";

import { CoreError } from "@/core/contracts";

const state = vi.hoisted(() => ({
  known: null as string | null,
  preview: false,
  held: false,
  made: 0,
}));

const submitOnboardingAnswers =
  vi.fn<(request: { session_id: string }) => Promise<{ ok: true }>>();
const getOnboardingState = vi.fn();
const submitResponse = vi.fn();
const sampleAnswers = vi.fn(async () => ({ ok: true }));
const moveProfileRun = vi.hoisted(() => vi.fn());

vi.mock("@/core", () => ({
  core: () => ({
    submitOnboardingAnswers,
    getOnboardingState,
    submitResponse,
  }),
}));
vi.mock("./profiles-store", () => ({ moveProfileRun }));
vi.mock("./sample", () => ({
  sampleCore: () => ({ submitOnboardingAnswers: sampleAnswers }),
}));
vi.mock("./session", () => ({
  PAGE_RUN: "page",
  knownSession: async () => state.known,
  previewing: async () => state.preview,
  holding: async () => state.held,
  newSession: async () => {
    state.made += 1;
    state.known = `new-${state.made}`;
    return { session_id: state.known };
  },
}));

import {
  answerMeasure,
  keptRun,
  openMeasure,
  saveAnswers,
} from "./measure-actions";

beforeEach(() => {
  state.known = null;
  state.preview = false;
  state.held = false;
  state.made = 0;
  submitOnboardingAnswers.mockReset();
  submitOnboardingAnswers.mockResolvedValue({ ok: true });
  getOnboardingState.mockReset();
  submitResponse.mockReset();
  sampleAnswers.mockClear();
  moveProfileRun.mockClear();
  process.env.CORE_URL = "http://core.test";
});

describe("keeping the answers as they are given", () => {
  it("makes the run on the first answer", async () => {
    await saveAnswers("es", { name: "Ana" });

    expect(state.made).toBe(1);
    expect(submitOnboardingAnswers).toHaveBeenCalledWith({
      session_id: "new-1",
      answers: [{ question_id: "q1", answer_id: "Ana" }],
    });
  });

  it("gives every later set to the same run, whole", async () => {
    state.known = "run-1";

    await saveAnswers("es", { name: "Ana", where: ["meetings", "emails"] });

    expect(state.made).toBe(0);
    expect(submitOnboardingAnswers).toHaveBeenCalledWith({
      session_id: "run-1",
      answers: [
        { question_id: "q1", answer_id: "Ana" },
        { question_id: "q3", answer_id: "meetings" },
        { question_id: "q3", answer_id: "emails" },
      ],
    });
  });

  it("says so when every answer was taken back", async () => {
    state.known = "run-1";

    await saveAnswers("es", {});

    expect(submitOnboardingAnswers).toHaveBeenCalledWith({
      session_id: "run-1",
      answers: [],
    });
  });

  it("opens a new run when the service does not know the one remembered", async () => {
    state.known = "gone";
    submitOnboardingAnswers.mockRejectedValueOnce(
      new CoreError("BAD_ID", "unknown session"),
    );

    await saveAnswers("es", { name: "Ana" });

    expect(state.made).toBe(1);
    expect(submitOnboardingAnswers).toHaveBeenLastCalledWith({
      session_id: "new-1",
      answers: [{ question_id: "q1", answer_id: "Ana" }],
    });
    expect(moveProfileRun).toHaveBeenCalledWith("gone", "new-1");
  });

  it("does nothing in a preview, and nothing with no service", async () => {
    state.preview = true;
    await saveAnswers("es", { name: "Ana" });
    state.preview = false;
    delete process.env.CORE_URL;
    await saveAnswers("es", { name: "Ana" });

    expect(state.made).toBe(0);
    expect(submitOnboardingAnswers).not.toHaveBeenCalled();
  });
});

describe("a run that is only being looked at", () => {
  it("is read as it is, and nothing done on the page reaches it", async () => {
    state.known = "run-1";
    state.held = true;
    getOnboardingState.mockResolvedValue({
      schema_version: 1,
      answers: [{ question_id: "q1", answer_id: "Ana" }],
      measure: "done",
    });

    expect(await keptRun()).toEqual({
      answers: { name: "Ana" },
      measure: "done",
    });
    await saveAnswers("es", { name: "Somebody else" });
    expect(await openMeasure("es", true, { name: "Somebody else" })).toEqual({
      from: "page",
    });
    expect(
      await answerMeasure("house", { kind: "word", answer: "yes" }, 900),
    ).toBeNull();

    expect(state.made).toBe(0);
    expect(submitOnboardingAnswers).not.toHaveBeenCalled();
    expect(submitResponse).not.toHaveBeenCalled();
    expect(sampleAnswers).toHaveBeenCalledWith({
      session_id: "page",
      answers: [{ question_id: "q1", answer_id: "Somebody else" }],
    });
  });
});

describe("reading the run back", () => {
  it("puts the pairs back in the questions' own shape", async () => {
    state.known = "run-1";
    getOnboardingState.mockResolvedValue({
      schema_version: 1,
      answers: [
        { question_id: "q1", answer_id: "Ana" },
        { question_id: "q2", answer_id: "work" },
        { question_id: "q3", answer_id: "meetings" },
        { question_id: "q3", answer_id: "emails" },
      ],
      measure: "in_progress",
    });

    expect(await keptRun()).toEqual({
      answers: { name: "Ana", purpose: "work", where: ["meetings", "emails"] },
      measure: "in_progress",
    });
  });

  it("reads a browser with no run, or one the service does not know, as nothing kept", async () => {
    expect(await keptRun()).toEqual({ answers: {}, measure: "not_started" });

    state.known = "gone";
    getOnboardingState.mockRejectedValue(
      new CoreError("BAD_ID", "unknown session"),
    );
    expect(await keptRun()).toEqual({ answers: {}, measure: "not_started" });
  });

  it("is null in a preview, with no service, and when the service did not answer", async () => {
    state.known = "run-1";
    state.preview = true;
    expect(await keptRun()).toBeNull();

    state.preview = false;
    getOnboardingState.mockRejectedValue(new Error("down"));
    expect(await keptRun()).toBeNull();

    delete process.env.CORE_URL;
    expect(await keptRun()).toBeNull();
    expect(getOnboardingState).toHaveBeenCalledTimes(1);
  });
});
