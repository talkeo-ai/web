import { beforeEach, describe, expect, it, vi } from "vitest";

const submitOnboardingAnswers = vi.fn(async () => ({ ok: true as const }));

vi.mock("@/core", () => ({
  core: () => ({ submitOnboardingAnswers }),
}));
vi.mock("./profiles-store", () => ({ moveProfileRun: vi.fn() }));
vi.mock("./sample", () => ({ sampleCore: vi.fn() }));
vi.mock("./session", () => ({
  PAGE_RUN: "page",
  knownSession: async () => null,
  previewing: async () => false,
  holding: async () => false,
  newSession: async () => ({ session_id: "s1" }),
}));

import { openMeasure } from "./measure-actions";

describe("what the questions got, said to the service", () => {
  beforeEach(() => {
    submitOnboardingAnswers.mockClear();
    delete process.env.CORE_URL;
  });

  it("sends the name cleaned, under the place of its question", async () => {
    await openMeasure("es", false, {
      name: "  Ana   María<script> ",
      level: "simple",
    });

    const [{ answers }] = submitOnboardingAnswers.mock.calls[0] as unknown as [
      { answers: { question_id: string; answer_id: string }[] },
    ];
    expect(answers).toContainEqual({
      question_id: "q1",
      answer_id: "Ana Maríascript",
    });
  });

  it("sends no name when what was typed has nothing a name can carry", async () => {
    await openMeasure("es", false, { name: "123 !!" });

    expect(submitOnboardingAnswers).not.toHaveBeenCalled();
  });
});
