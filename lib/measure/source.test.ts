import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DECK_SIZE } from "./deck";
import {
  ANSWER_WAIT_MS,
  MeasureUnreachable,
  coreSource,
  localSource,
  type MeasureCard,
  type Reply,
  type Step,
} from "./source";

const YES: Reply = { kind: "word", answer: "yes" };
const word = (id: string): MeasureCard => ({ kind: "word", id, word: id });
const step = (id: string | null, answered: number): Step => ({
  card: id ? word(id) : null,
  answered,
  expected: 52,
});

describe("the list in the page", () => {
  it("gives the same card until it is answered, and then the next", async () => {
    const cards = localSource();
    const first = await cards.open();

    expect((await cards.open()).card).toEqual(first.card);
    const second = await cards.answer(first.card!, YES, 900);
    expect(second.answered).toBe(1);
    expect(second.card?.id).not.toBe(first.card?.id);
  });

  it("does not count an answer to a card that is not the one out", async () => {
    const cards = localSource();
    const first = await cards.open();

    const after = await cards.answer(word("not-the-card-out"), YES, 900);
    expect(after.answered).toBe(0);
    expect(after.card).toEqual(first.card);
  });

  it("opens on one card of meanings when asked for a sample, and goes on to the words", async () => {
    const cards = localSource([], "again");
    const first = await cards.open();

    expect(first.card).toMatchObject({
      kind: "explain",
      askAgain: true,
      offerTyping: false,
    });
    const next = await cards.answer(
      first.card!,
      { kind: "explain", text: null, via: "typed" },
      900,
    );
    expect(next.card?.kind).toBe("word");
    expect(next.answered).toBe(0);
  });

  it("ends on no card, after as many as it said to expect", async () => {
    const cards = localSource();
    let at = await cards.open();
    expect(at.expected).toBe(DECK_SIZE);

    let played = 0;
    while (at.card) {
      at = await cards.answer(at.card, { kind: "word", answer: "unsure" }, 900);
      played += 1;
      expect(played).toBeLessThanOrEqual(DECK_SIZE);
    }
    expect(at.answered).toBe(played);
  });
});

describe("the service's cards", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("opens on the card the page was handed, without a trip", async () => {
    const answer = vi.fn();
    const cards = coreSource(step("house", 0), { answer });

    expect((await cards.open()).card?.id).toBe("house");
    expect(answer).not.toHaveBeenCalled();
  });

  it("gives the answer and brings the next card in one trip", async () => {
    const answer = vi.fn().mockResolvedValue(step("river", 1));
    const cards = coreSource(step("house", 0), { answer });

    const next = await cards.answer(word("house"), YES, 640);
    expect(answer).toHaveBeenCalledExactlyOnceWith("house", YES, 640);
    expect(next.card?.id).toBe("river");
    expect((await cards.open()).card?.id).toBe("river");
  });

  it("makes a trip that failed again, once, with the same answer", async () => {
    const answer = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(step("river", 1));
    const cards = coreSource(step("house", 0), { answer });

    const landing = cards.answer(word("house"), YES, 640);
    await vi.runAllTimersAsync();
    expect((await landing).card?.id).toBe("river");
    expect(answer).toHaveBeenCalledTimes(2);
    for (const call of answer.mock.calls)
      expect(call).toEqual(["house", YES, 640]);
  });

  it("does not ask again before the service's own limit has passed, and then does so once", async () => {
    const answer = vi
      .fn()
      .mockImplementationOnce(() => new Promise(() => {}))
      .mockResolvedValue(step("river", 1));
    const cards = coreSource(step("house", 0), { answer });

    const landing = cards.answer(word("house"), YES, 640);
    await vi.advanceTimersByTimeAsync(ANSWER_WAIT_MS - 1);
    expect(answer).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2_000);
    expect((await landing).card?.id).toBe("river");
    expect(answer).toHaveBeenCalledTimes(2);
  });

  it("takes the first trip that lands, even if it is the one that looked lost", async () => {
    let late: (step: Step) => void = () => {};
    const answer = vi
      .fn()
      .mockImplementationOnce(
        () => new Promise<Step>((resolve) => (late = resolve)),
      )
      .mockImplementationOnce(() => new Promise(() => {}));
    const cards = coreSource(step("house", 0), { answer });

    const landing = cards.answer(word("house"), YES, 640);
    await vi.advanceTimersByTimeAsync(ANSWER_WAIT_MS + 500);
    expect(answer).toHaveBeenCalledTimes(2);
    late(step("river", 1));
    expect((await landing).card?.id).toBe("river");
  });

  it("gives up after the second try instead of waiting for ever", async () => {
    const answer = vi.fn().mockResolvedValue(null);
    const cards = coreSource(step("house", 0), { answer });

    const landing = cards.answer(word("house"), YES, 640);
    const refused = expect(landing).rejects.toBeInstanceOf(MeasureUnreachable);
    await vi.runAllTimersAsync();
    await refused;
    expect(answer).toHaveBeenCalledTimes(2);
  });

  it("can be asked again with the same answer after it gave up", async () => {
    const answer = vi
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValue(step("river", 1));
    const cards = coreSource(step("house", 0), { answer });

    const first = expect(
      cards.answer(word("house"), YES, 640),
    ).rejects.toBeInstanceOf(MeasureUnreachable);
    await vi.runAllTimersAsync();
    await first;
    expect((await cards.answer(word("house"), YES, 640)).card?.id).toBe(
      "river",
    );
  });
});
