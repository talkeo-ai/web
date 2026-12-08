import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Deck } from "./deck";

const props = {
  index: 1,
  total: 30,
  done: false,
  nudge: null,
  onAnswer: vi.fn(),
  onTouch: vi.fn(),
};
const WORD = { kind: "word", id: "river", word: "river" } as const;

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("the card that waits for its word", () => {
  it("is a blocked, busy card with nothing on it, and the answers cannot be given", () => {
    const { container } = render(<Deck {...props} card={null} pending="waiting" />);

    const waiting = container.querySelector('[data-slot="card-pending"]');
    expect(waiting).not.toBeNull();
    expect(waiting).toHaveAttribute("aria-busy", "true");
    expect(container.querySelector('[data-slot="answers-word"]')?.parentElement).toHaveAttribute("inert");
    expect(container.querySelector('[data-slot="card-live"]')).toBeNull();
  });

  it("shows no empty places until the word has taken a moment", () => {
    const { container } = render(<Deck {...props} card={null} pending="waiting" />);
    const places = () => container.querySelector('[data-slot="card-waiting"]')!;

    expect(places().className).toContain("opacity-0");
    act(() => void vi.advanceTimersByTime(249));
    expect(places().className).toContain("opacity-0");
    act(() => void vi.advanceTimersByTime(2));
    expect(places().className).not.toContain("opacity-0");
  });

  it("is filled in the same element when the word arrives", () => {
    const { container, rerender } = render(<Deck {...props} card={null} pending="waiting" />);
    const waiting = container.querySelector('[data-slot="card-pending"]');

    rerender(<Deck {...props} card={WORD} pending={null} />);

    const filled = container.querySelector('[data-slot="card-live"]');
    expect(filled).toBe(waiting);
    expect(filled).not.toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("river")).toBeInTheDocument();
  });

  it("says plainly that it could not, and offers to send the same answer again", () => {
    const onRetry = vi.fn();
    const { container } = render(<Deck {...props} card={null} pending="stuck" onRetry={onRetry} />);

    screen.getByRole("button", { name: "Reintentar" }).click();
    expect(onRetry).toHaveBeenCalledOnce();
    expect(container.querySelector('[data-slot="card-pending"]')).not.toBeNull();
    expect(screen.getByText("No pudimos traer la próxima palabra.")).toBeInTheDocument();
  });

  it("stays mounted, fading, when the deck turns out to be over", () => {
    const { container } = render(<Deck {...props} card={null} pending="leaving" done />);

    expect(container.querySelector('[data-slot="card-pending"]')?.className).toContain("opacity-0");
  });

  it("takes one answer to a card however many hands reach it", () => {
    // The throw reads where the card is drawn; there is no layout here to read.
    vi.stubGlobal("DOMMatrixReadOnly", class { m41 = 0; a = 1; b = 0; });
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    Element.prototype.animate ??= () => ({}) as Animation;
    const onAnswer = vi.fn();
    const { container, rerender } = render(<Deck {...props} card={null} pending="waiting" onAnswer={onAnswer} />);
    rerender(<Deck {...props} card={WORD} pending={null} onAnswer={onAnswer} />);
    expect(container).toBeTruthy();

    const yes = screen.getByRole("button", { name: /^La conozco$/ });
    yes.click();
    yes.click();
    expect(onAnswer).toHaveBeenCalledTimes(1);
  });
});
