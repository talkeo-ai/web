"use client";

import type { CSSProperties, ReactNode } from "react";

import { CARD_BEHIND_SCALE, CARD_IN_MS, CARD_OUT_MS } from "@/lib/onboarding/motion";

import { CARD_TILT, type CardExit } from "./swipe-card";

/** How far a card travels off the deck, and how far it tips on the way. */
const EXIT_PX = 460;
const EXIT_DEG = 10;

export type DeckCard = {
  /** The card's own identity, which is what keeps its state while it leaves. */
  id: string;
  card: ReactNode;
  /** Set once it has been answered: where it is going, and from where. */
  exit?: CardExit;
};

/**
 * The stack, and the movement of playing off it.
 *
 * The card being answered tips away and fades while the plate under it rises
 * the last stretch to full size. They overlap on purpose: run one after the
 * other, it reads as a card being replaced rather than as a deck being played.
 *
 * The plate is a plate and not the next word. A word that has been on screen
 * is a word that was shown, and the measurement would be timing a card nobody
 * has looked at yet. With `more` false there is nothing under the last card.
 *
 * Leaving is animated here, not in the card: a card that animated itself out
 * would be doing it inside a subtree that is about to be replaced. Cards keep
 * their keys and are only reordered.
 */
export function CardDeck({ cards, more }: { cards: DeckCard[]; more: boolean }) {
  return (
    <div data-slot="card-deck" className="relative h-64 w-full">
      <div
        aria-hidden
        className="border-border/70 bg-surface-secondary absolute inset-0 rounded-3xl border transition-opacity duration-300"
        style={{ transform: `scale(${CARD_BEHIND_SCALE})`, opacity: more ? 1 : 0 }}
      />

      {cards.map(({ id, card, exit }) => (
        <div
          key={id}
          aria-hidden={exit ? true : undefined}
          className={exit ? "pointer-events-none absolute inset-0 z-10" : "absolute inset-0"}
          style={
            exit
              ? ({
                  "--card-from-x": `${exit.fromX}px`,
                  "--card-from-rotate": `${exit.fromX * CARD_TILT}deg`,
                  "--card-to-x": `${exit.side === "left" ? -EXIT_PX : EXIT_PX}px`,
                  "--card-to-rotate": `${exit.side === "left" ? -EXIT_DEG : EXIT_DEG}deg`,
                  animation: `card-out ${CARD_OUT_MS}ms var(--ease-exit) both`,
                } as CSSProperties)
              : ({
                  "--card-behind-scale": CARD_BEHIND_SCALE,
                  animation: `card-in ${CARD_IN_MS}ms var(--ease-entrance) both`,
                } as CSSProperties)
          }
        >
          {card}
        </div>
      ))}
    </div>
  );
}
