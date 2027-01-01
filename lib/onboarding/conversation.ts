import type { InterviewMessage } from "@/core/channel";
import type { InterviewCard, Mark, WordTiming } from "@/core/contracts";

/**
 * The conversation, folded out of the stream.
 *
 * A pure reducer and no React, because everything this decides is decidable
 * without a screen: what has been said, what is being said now, what the person
 * has said back, which cards are up and where the interview is. The screens read
 * it and draw; they do not work anything out.
 *
 * The one rule that shapes all of it: **the stream is the progressive disclosure
 * of one turn, and the last message is that turn.** So `turn_done` is always what
 * settles a turn — never the fragments, which may be amended, and which some
 * turns never send at all.
 */

export type Said = {
  id: string;
  from: "talkeo" | "you";
  text: string;
  /** Set on Talkeo's turns: what fires as the words are reached. */
  marks?: Mark[];
  timings?: WordTiming[];
};

/** The turn being said right now, as far as it has been said. */
export type LiveTurn = {
  id: string;
  stage: number;
  text: string;
  timings: WordTiming[];
  /**
   * Where in the thread it goes: after what was said before it started. A
   * line typed while it is still being said goes under it, not over it
   * (Joaquin, 20/dic: the answer came out below the message that followed it).
   */
  at: number;
};

export type Conversation = {
  /** Everything settled, oldest first. */
  thread: Said[];
  /** Null between turns. */
  turn: LiveTurn | null;
  /**
   * What they are saying out loud: the part that will not change, and the guess.
   * `kept` is the end of the last guess, shown from the moment the words before
   * it settle until the next guess says it again. Never part of what they said.
   */
  transcript: { settled: string; guess: string; kept?: string };
  /** Latest state per card, by card name. */
  cards: Record<string, InterviewCard>;
  stage: number;
  stagesTotal: number;
  /**
   * Their name, as the service has it.
   *
   * From the flow rather than from what was typed: the service is what settles
   * how it is written, so a screen that kept its own copy would show `martin`
   * next to a card that says `Martin`.
   */
  name: string;
  /**
   * A turn is in flight.
   *
   * It is what closes the send gate: typing is never blocked, but there is
   * nothing to send a message TO until the turn being written is finished.
   */
  answering: boolean;
  closed: boolean;
  /** Set when the service reported one. Nothing clears it but a new turn. */
  failed: string;
  /**
   * The entrance surfaces they have confirmed themselves, by card name.
   *
   * The entrance has no cards of the service's — its one fact, the name, is
   * the answer to a fixed line — so this is what tells "Talkeo read it out of what they
   * said" from "they pressed the button". The first is a `proposed` card, which
   * comes up for them to check; the second is `settled`, which does not. Every
   * other stage gets the same distinction from the card's own state.
   */
  confirmed: readonly string[];
  /**
   * How far the call's voice has got into its turn, as the room plays it: the
   * words up to there are lit. Null when the call is not speaking.
   */
  heard: { turn: string; words: number } | null;
  /** Turns they cut, by id: how many words were heard before they did. */
  cuts: Readonly<Record<string, number>>;
};

export const noConversation: Conversation = {
  heard: null,
  cuts: {},
  thread: [],
  turn: null,
  transcript: { settled: "", guess: "" },
  cards: {},
  stage: 0,
  stagesTotal: 0,
  name: "",
  answering: false,
  closed: false,
  failed: "",
  confirmed: [],
};

export type ConversationAction =
  | { kind: "message"; message: InterviewMessage }
  /** They typed something and it went out. Shown here rather than waited for. */
  | { kind: "said"; text: string }
  /** A call started or ended: how far its voice had got starts over. */
  | { kind: "call changed" }
  /** Everything the service already knows, on a screen that just opened. */
  | {
      kind: "restored";
      thread: Said[];
      cards: InterviewCard[];
      stage: number;
      stagesTotal: number;
      closed: boolean;
      name: string;
    }
  /**
   * The name they just typed, before the service has echoed it back.
   *
   * The next screen greets them by it, and waiting a whole round trip to know
   * what to call somebody who just told you is the kind of pause that reads as
   * the product not listening.
   */
  | { kind: "named"; name: string }
  /**
   * They answered an entrance surface themselves, rather than in the chat.
   *
   * It settles that surface where an answer read out of the conversation only
   * proposes it — which is the difference between "Talkeo thinks you are called
   * Joaquin, is that right?" and "you told it so".
   */
  | { kind: "confirmed"; card: string };

/** What they have said out loud so far, settled and guessed together. */
export function heardSoFar(transcript: Conversation["transcript"]): string {
  return `${transcript.settled}${transcript.guess || (transcript.kept ?? "")}`
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * A guess without the words at its front that have just settled, counted one by
 * one when they settled as something else than was guessed.
 */
function restOf(guess: string, settled: string): string {
  if (guess.startsWith(settled)) return guess.slice(settled.length);
  let rest = guess;
  for (const word of settled.split(/\s+/)) {
    if (word) rest = rest.replace(/^\s*\S+/, "");
  }
  return rest;
}

/**
 * The conversation's cards, with the entrance's name card among them.
 *
 * The entrance has no cards of the service's: its one fact is the answer to a
 * fixed line, and the service keeps it on the flow. Projecting them here is
 * the one place that difference exists — everything above reads cards, and the
 * entrance's surfaces are decided by exactly the rule that decides the rest.
 *
 * `draft` and not `confirmed` when it came out of the conversation: Talkeo read
 * a name out of a sentence and that reading is something to put in front of
 * them, not something to act on silently. Pressing the button IS the acting on
 * it, so that one settles.
 */
export function cardsWithEntrance(
  state: Conversation,
): Record<string, InterviewCard> {
  const entrance: Record<string, InterviewCard> = {};
  if (state.name) {
    // Confirmed by them on the card, or by Talkeo in the chat: the service
    // closes it with `confirm_card("entrance")`, and a name card that waited
    // for the button alone never let the conversation move on (Joaquin, 17/oct).
    const told = state.cards.entrance?.state === "confirmed";
    entrance.name = {
      card: "name",
      state: told || state.confirmed.includes("name") ? "confirmed" : "draft",
      body: { name: state.name },
    };
  }
  return { ...state.cards, ...entrance };
}

export function advance(
  state: Conversation,
  action: ConversationAction,
): Conversation {
  if (action.kind === "said") {
    return {
      ...state,
      thread: [
        ...state.thread,
        { id: `you-${state.thread.length}`, from: "you", text: action.text },
      ],
      transcript: { settled: "", guess: "" },
    };
  }

  if (action.kind === "call changed") {
    return state.heard ? { ...state, heard: null } : state;
  }

  if (action.kind === "restored") {
    // ⚠ It arrives late — the cache is read asynchronously — and by then the
    // socket may already have said something. What is on screen is then ahead of
    // what was remembered, and applying this would wipe it. The cache is what a
    // screen STARTS from; once the conversation has spoken it is behind.
    if (state.thread.length > 0 || state.turn) return state;
    return {
      ...state,
      thread: action.thread,
      cards: Object.fromEntries(action.cards.map((card) => [card.card, card])),
      stage: action.stage,
      stagesTotal: action.stagesTotal,
      closed: action.closed,
      name: action.name,
    };
  }

  if (action.kind === "named") {
    return { ...state, name: action.name };
  }

  if (action.kind === "confirmed") {
    if (state.confirmed.includes(action.card)) return state;
    return { ...state, confirmed: [...state.confirmed, action.card] };
  }

  // A turn already in the thread is being told again, not said: a page Next
  // kept hidden reopens its channel when it is shown, and the greeting came
  // in a second time under the first, with the same id (Joaquin, 22/oct).
  if (alreadySaid(state, action.message)) return state;
  return fold(state, action.message);
}

function alreadySaid(state: Conversation, message: InterviewMessage): boolean {
  // How far a turn has been played comes after the turn has landed: in a call
  // the room plays it once it is written, so these were all being dropped.
  if (message.kind === "heard_until") return false;
  const id =
    message.kind === "turn_done"
      ? message.result.turn.turn_id
      : "turn_id" in message
        ? message.turn_id
        : "";
  return id !== "" && state.thread.some((entry) => entry.id === id);
}

function fold(state: Conversation, message: InterviewMessage): Conversation {
  switch (message.kind) {
    case "turn_started": {
      // Whatever they said out loud becomes their bubble now: the turn that
      // is starting is the answer to it, so the two cannot be in flight at
      // once.
      const spoken = commitSpoken(state);
      return {
        ...state,
        ...spoken,
        turn: {
          id: message.turn_id,
          stage: message.stage,
          text: "",
          timings: [],
          at: (spoken.thread ?? state.thread).length,
        },
        // Nothing of it played yet: in a call its words wait unlit for the room.
        heard: { turn: message.turn_id, words: 0 },
        stage: message.stage || state.stage,
        stagesTotal: message.stages_total || state.stagesTotal,
        answering: true,
        failed: "",
      };
    }

    case "text":
      if (state.turn?.id !== message.turn_id) return state;
      return {
        ...state,
        turn: { ...state.turn, text: state.turn.text + message.delta },
      };

    case "text_amended":
      // The whole text, never a diff — including the empty one, which means the
      // turn broke off and is being said again.
      if (state.turn?.id !== message.turn_id) return state;
      return { ...state, turn: { ...state.turn, text: message.text } };

    case "word_timings":
      if (state.turn?.id !== message.turn_id) return state;
      return {
        ...state,
        turn: {
          ...state.turn,
          timings: [...state.turn.timings, ...message.timings],
        },
      };

    case "event":
      return applyEvent(state, message.event);

    case "transcript":
      return {
        ...state,
        transcript: message.is_final
          ? {
              settled: `${state.transcript.settled}${message.delta}`,
              guess: "",
              // The rest of the guess comes in a message of its own right
              // after. Dropped in between, a long answer lost a line for a
              // frame and the whole thread jumped (Joaquin, 1/jan).
              kept: restOf(
                state.transcript.guess || (state.transcript.kept ?? ""),
                message.delta,
              ),
            }
          : { settled: state.transcript.settled, guess: message.delta },
      };

    case "nothing_heard":
      // Whose turn it is does not change: they were listened to and said
      // nothing, so nothing may wait for a turn that is never generated.
      return {
        ...state,
        answering: false,
        transcript: { settled: "", guess: "" },
        failed: message.reason,
      };

    case "turn_done": {
      const { turn, flow } = message.result;
      const at =
        state.turn?.id === turn.turn_id ? state.turn.at : state.thread.length;
      return {
        ...state,
        name: flow.display_name ?? state.name,
        thread: [
          ...state.thread.slice(0, at),
          {
            id: turn.turn_id,
            from: "talkeo",
            // The result and not what was streamed. A guard may have cut the
            // fragments, and the entrance never sent any.
            text: turn.text,
            marks: turn.marks,
            timings: turn.word_timings,
          },
          ...state.thread.slice(at),
        ],
        turn: null,
        answering: false,
        closed: turn.closing,
      };
    }

    case "stream_error":
      // `turn` goes too, and not only `answering`. A turn that failed is not a
      // turn still being written, and leaving it in flight left the screen
      // waiting for it to finish — the surface never appeared again for the
      // rest of that session, because its gate is "nothing is being said".
      return {
        ...state,
        turn: null,
        answering: false,
        failed: message.error.message,
      };

    case "heard_until":
      return message.cut
        ? {
            ...state,
            heard: null,
            cuts: { ...state.cuts, [message.turn_id]: message.words },
          }
        : { ...state, heard: { turn: message.turn_id, words: message.words } };

    // Whether a room is attached is the call's business and not part of what
    // was said: the hook reads it before it gets here.
    case "call_state":
      return state;

    // Audio is the player's, and a turn's worth of it has no business in a
    // render.
    case "audio":
    case "audio_format":
      return state;
  }
}

/** Their spoken words become their bubble, if there are any. */
function commitSpoken(state: Conversation): Partial<Conversation> {
  const said = heardSoFar({ ...state.transcript, kept: "" });
  if (!said) return { transcript: { settled: "", guess: "" } };
  return {
    thread: [
      ...state.thread,
      { id: `you-${state.thread.length}`, from: "you", text: said },
    ],
    transcript: { settled: "", guess: "" },
  };
}

function applyEvent(
  state: Conversation,
  event: { kind: string; payload: Record<string, unknown> },
): Conversation {
  if (event.kind === "stage_entered") {
    const stage = event.payload.stage;
    return typeof stage === "number" ? { ...state, stage } : state;
  }
  if (event.kind !== "card_updated") return state;
  const { card, state: cardState, body } = event.payload;
  if (typeof card !== "string") return state;
  return {
    ...state,
    cards: {
      ...state.cards,
      [card]: {
        card,
        state: typeof cardState === "string" ? cardState : "draft",
        // Merged, not replaced: a card fills up over several turns and an event
        // carrying one changed line would otherwise blank the rest of it.
        body: {
          ...(state.cards[card]?.body ?? {}),
          ...((body ?? {}) as Record<string, unknown>),
        },
      },
    },
  };
}
