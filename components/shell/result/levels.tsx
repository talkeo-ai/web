"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { sendLevelTaps } from "@/app/[locale]/(app)/onboarding/result-actions";
import type { LevelCardsResult } from "@/core/contracts";
import { LEVEL_NAME, levelSentence, ownCard, percentOf, type Level } from "@/lib/measure/result";
import { playSound } from "@/lib/sound";
import { playFound, playSeek, playStep, preloadDial } from "@/lib/sound/dial";
import { cn } from "@/lib/utils";

import { reducedMotion } from "../measure/look";
import { Bar } from "../measure/shimmer";

type LevelCard = LevelCardsResult["cards"][number];
type Word = LevelCard["words"][number];

/**
 * Words a card brings at a time. The list scrolls inside the card, which
 * keeps its size, and the next twelve arrive when its end comes into view:
 * nothing to press. Five rows are read at a glance, ten words, and half a
 * row more shows there is more: six and a half was a wall (Joaquin, 17/dic).
 */
const PAGE = 12;
const ROWS_IN_VIEW = 5.5;
/** How long the next words take to settle in, so their arrival is seen. */
const MORE_MS = 420;
/** How long the climb rests on a level before going up to the next. */
/**
 * The arrival, as one movement with one thing happening at a time. The climb
 * flicks through the levels on the way, quick, each card landing as the next
 * leaves; then their own lands, its number rises alone, and only once it has
 * stopped do "Tu nivel" and the line under the title come in. The number
 * under the title does not count: two numbers rising together compete.
 */
const FIRST_STEP_MS = 650;
const STEP_MS = 460;
const CARD_MS = 520;
/** A card they turn to themselves counts quick; the one the climb ends on, slower and after it has landed. */
const COUNT_MS = 550;
const OWN_COUNT_MS = 1100;
const OWN_COUNT_AFTER_MS = 260;
const AFTER_COUNT_MS = OWN_COUNT_AFTER_MS + OWN_COUNT_MS - 250;
/**
 * When a card is seen to land: its curve has it nine tenths of the way a
 * third into `CARD_MS`, and the rest is settling. A sound for a card falls
 * here, not on the moment it sets off.
 */
const CARD_LANDS_MS = 170;

const MOVE = "cubic-bezier(0.16, 1, 0.3, 1)";
const SHORT = "[@media(max-height:760px)]";

/**
 * The screen's own shape, shared with what stands in for it while it loads so
 * nothing moves when it arrives. It takes the height it is given: the card
 * fills what is left between the two lines above and the levels below, up to
 * a size, and everything in it is sized off that. Under the least it needs,
 * the screen scrolls.
 */
const FRAME = cn(
  "mx-auto flex h-full max-h-[640px] min-h-[400px] w-full flex-col items-center gap-4",
  `${SHORT}:gap-2.5`,
);
const STAGE =
  "grid min-h-0 w-full flex-1 grid-rows-[minmax(0,1fr)] items-center justify-items-center py-2 [container-type:size] [grid-template-areas:'stack']";
const CARD = "h-full max-h-[472px] w-[min(372px,calc(100vw-56px))]";
/**
 * A level's own colour: bright and flat, with black on it, the same in light
 * and dark. It fills the top of its card, where the drawing is, and marks
 * what is known; the words stay on the neutral surface.
 */
// A colour per pair, read as how hard it is, the way a game marks its
// levels: green for the first two, orange for the middle, red for the last,
// each stronger than the one before. The second of a pair is the same colour
// a touch deeper: enough for two cards side by side to stay apart.
const TONE: Record<string, string> = {
  // Kept light enough for black type to read on all of them, the red too,
  // and a step short of full strength: this is read in a company or a
  // university as well. Alive, not sweets; any duller and they go flat.
  A1: "oklch(0.87 0.1 160)",
  A2: "oklch(0.845 0.11 160)",
  B1: "oklch(0.855 0.12 74)",
  B2: "oklch(0.83 0.13 70)",
  C1: "oklch(0.755 0.15 29)",
  C2: "oklch(0.73 0.16 28)",
};
const tone = (band: string) => {
  const base = TONE[band] ?? "oklch(0.87 0 0)";
  return {
    "--tone": base,
    // Deeper by lightness with the colour kept, not by adding black, which
    // turned the orange to mud.
    "--tone-mid": `oklch(from ${base} calc(l - 0.1) calc(c + 0.045) h)`,
    "--tone-deep": `oklch(from ${base} calc(l - 0.3) calc(c + 0.02) h)`,
    // The level's colour as a surface and as that surface's line and foot,
    // the way an answer's key is tinted in the measurement.
    "--tone-soft": `color-mix(in oklch, ${base} 34%, var(--card))`,
    "--tone-edge": `color-mix(in oklch, ${base} 78%, var(--card))`,
  } as React.CSSProperties;
};
const INK = "text-[#111]";
const INK_CHIP = cn(
  INK,
  "rounded-[6px] bg-black/[0.1] px-1.5 py-0.5 font-mono text-[12px] leading-4 font-semibold",
);

/**
 * A level's drawing: one object, thick black line, white and a darker shade
 * of the level's colour. Together they are one road, how far the voice
 * goes: a first hello, a conversation, catching fire, taking off, the medal
 * and the cup. The level's code is part of the drawing, as a tile
 * beside it.
 */
type Drawing = {
  /** The object's closed shapes, white unless one names its fill: drawn once behind in black and once in front. */
  shapes: Array<string | [d: string, fill: string]>;
  /** Open lines that sit behind the white (a handle). */
  behind?: string[];
  /** What is drawn on the white. It takes the same line unless it says otherwise. */
  detail?: React.ReactNode;
  tilt: number;
};

const DRAWINGS: Record<string, Drawing> = {
  A1: {
    shapes: [
      "M34 14H84a22 22 0 0 1 22 22V60a22 22 0 0 1-22 22H58L35 105l2-23H34A22 22 0 0 1 12 60V36A22 22 0 0 1 34 14Z",
    ],
    detail: (
      <text
        x="59"
        y="61"
        textAnchor="middle"
        fontSize="36"
        fontWeight="800"
        letterSpacing="-1"
        fill="#111"
        stroke="none"
        className="font-heading"
      >
        Hi!
      </text>
    ),
    tilt: -6,
  },
  A2: {
    // Two bubbles: somebody answers.
    shapes: [
      [
        "M60 12H94a16 16 0 0 1 16 16V42a16 16 0 0 1-16 16h-2l2 14-16-14H60A16 16 0 0 1 44 42V28A16 16 0 0 1 60 12Z",
        "var(--tone-mid)",
      ],
      "M28 46H66a18 18 0 0 1 18 18V76a18 18 0 0 1-18 18H46L26 110l2-16A18 18 0 0 1 10 76V64A18 18 0 0 1 28 46Z",
    ],
    detail: (
      <g fill="#111" stroke="none">
        <circle cx="32" cy="70" r="4.5" />
        <circle cx="47" cy="70" r="4.5" />
        <circle cx="62" cy="70" r="4.5" />
      </g>
    ),
    tilt: 5,
  },
  B1: {
    // A flame: it has caught.
    shapes: [
      "M66 8C74 28 92 46 92 72a32 32 0 0 1-64 0C28 58 36 52 38 40C46 45 51 52 53 60C50 42 56 24 66 8Z",
    ],
    detail: (
      <path
        d="M60 102a17 17 0 0 1-17-17C43 74 54 70 59 57C63 68 77 73 77 85a17 17 0 0 1-17 17Z"
        fill="var(--tone-deep)"
        strokeWidth="4"
      />
    ),
    tilt: -5,
  },
  B2: {
    // A rocket: it takes off.
    shapes: [
      ["M49 82H71L60 112Z", "var(--tone-mid)"],
      ["M40 60L24 80V96L40 88Z", "var(--tone-mid)"],
      ["M80 60L96 80V96L80 88Z", "var(--tone-mid)"],
      "M60 8C76 22 82 42 82 62V86H38V62C38 42 44 22 60 8Z",
    ],
    detail: (
      <>
        <circle cx="60" cy="46" r="10" fill="var(--tone-deep)" strokeWidth="4" />
        <path d="M38 72H82" fill="none" strokeWidth="4" />
      </>
    ),
    tilt: 8,
  },
  C1: {
    // A medal.
    shapes: [
      ["M38 10H58L66 46H46Z", "var(--tone-mid)"],
      ["M82 10H62L54 46H74Z", "var(--tone-mid)"],
      "M60 42a30 30 0 1 0 .01 0Z",
    ],
    detail: (
      <path
        d="M60 27l3.4 7 7.6 1-5.5 5.3 1.3 7.6L60 44.3l-6.8 3.6 1.3-7.6L49 35l7.6-1Z"
        transform="translate(60 72) scale(1.6) translate(-60 -38)"
        fill="var(--tone-deep)"
        strokeWidth="3"
      />
    ),
    tilt: -5,
  },
  C2: {
    shapes: [
      "M36 16H84V44a24 24 0 0 1-48 0Z",
      "M53 66H67V84H53Z",
      "M40 84H80a5 5 0 0 1 5 5V102H35V89a5 5 0 0 1 5-5Z",
    ],
    behind: [
      "M36 26H26a4 4 0 0 0-4 4v4a14 14 0 0 0 14 14",
      "M84 26H94a4 4 0 0 1 4 4v4a14 14 0 0 1-14 14",
    ],
    detail: (
      <path
        d="M60 27l3.4 7 7.6 1-5.5 5.3 1.3 7.6L60 44.3l-6.8 3.6 1.3-7.6L49 35l7.6-1Z"
        fill="var(--tone-deep)"
        strokeWidth="4"
      />
    ),
    tilt: 5,
  },
};

function Art({ band }: { band: string }) {
  const drawing = DRAWINGS[band];
  if (!drawing) return null;
  const shapes = drawing.shapes.map((shape) =>
    typeof shape === "string"
      ? { d: shape, fill: "var(--tone-mid)" }
      : { d: shape[0], fill: "var(--tone-deep)" },
  );
  // Flat, in the hand of the questions' icons: the object in the level's
  // colour, its second parts and what is drawn on it a step deeper, and no
  // black line or hard shade round it (Joaquin, 17/dic: the stickers read as
  // childish). The lines that are left take the deeper tone.
  return (
    <svg viewBox="0 0 208 124" aria-hidden className="h-full w-auto overflow-visible">
      <g
        stroke="var(--tone-deep)"
        strokeWidth="4.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {/* The level's own tile: a key, as everything pressed on these screens is. */}
        <g stroke="none">
          <rect x="10" y="33" width="68" height="68" rx="16" fill="var(--tone-edge)" />
          <rect x="10" y="27" width="68" height="68" rx="16" fill="#fff" />
          <text
            x="44"
            y="73"
            textAnchor="middle"
            fontSize="32"
            fontWeight="800"
            letterSpacing="-1"
            fill="#25252b"
            className="font-heading"
          >
            {band}
          </text>
        </g>
        <g transform="translate(82 0)">
          {drawing.behind?.map((d) => (
            <path key={d} d={d} fill="none" strokeWidth="6" />
          ))}
          {shapes.map(({ d, fill }) => (
            <path key={d} d={d} fill={fill} stroke="none" />
          ))}
          <g strokeWidth="0">{drawing.detail}</g>
        </g>
      </g>
    </svg>
  );
}

/** One material for the whole screen: the card's surface and a hairline. */
const CARD_SURFACE = cn(
  // The same key the questions' options and the measurement's cards are: one
  // line all round and a thicker foot, and no soft shadow under it.
  // The line is the level's own colour, the one under the card's head: a grey
  // line round a tinted head read as two cards, one inside the other.
  "bg-card overflow-hidden rounded-[20px] border-[1.5px] border-b-[5px] border-[var(--tone-edge)]",
);

/**
 * Where the vocabulary stands, level by level: a card for each one, with how
 * much of it they know and words of it. It opens on the first and climbs to
 * their level by itself, so the level is something they arrive at; after that
 * the cards are theirs to go through, the ones above their level too.
 *
 * One card is read at a time. The two beside it only show an edge from behind
 * it, enough to say there is a level each way.
 *
 * The words the measurement asked show what came of them and do not change.
 * The others are unmarked: tapping one says whether they know it, and that is
 * kept as said.
 */
export function Levels({ data }: { data: LevelCardsResult }) {
  const cards = data.cards;
  const last = cards.length - 1;
  const level = (data.estimate ?? "A0") as Level;
  // Where the climb ends. Below A1 it is the first card, and nothing is called theirs.
  const top = Math.max(0, cards.indexOf(ownCard(cards, data.estimate)!));
  const ownShare = cards[top]!.share;
  const named = data.estimate != null;

  const [index, setIndex] = useState(0);
  const [climbing, setClimbing] = useState(top > 0);
  const [arrived, setArrived] = useState(top === 0);
  // The cards seen so far, each with how long its number took to rise: settled when it was first shown.
  const [seen, setSeen] = useState<ReadonlyMap<number, number>>(
    new Map([[0, top === 0 ? OWN_COUNT_MS : 0]]),
  );
  const [marks, setMarks] = useState<Record<string, boolean>>({});

  const show = useCallback(
    (to: number, passing = false) => {
      const next = Math.min(Math.max(to, 0), last);
      setIndex(next);
      // One the climb only passes has its number there already; theirs rises slow, any other quick.
      const count = next === top ? OWN_COUNT_MS : passing ? 0 : COUNT_MS;
      setSeen((all) => (all.has(next) ? all : new Map(all).set(next, count)));
      if (next === top) setArrived(true);
    },
    [last, top],
  );

  // With no climb to end on it, the level's own sound is the screen's arrival.
  const sounded = useRef(false);
  useEffect(() => {
    if (top > 0 || sounded.current) return;
    sounded.current = true;
    playFound(CARD_LANDS_MS);
  }, [top]);

  // The climb: one level at a time, resting on each long enough to read it.
  useEffect(() => {
    if (!climbing) return;
    if (index >= top) {
      const done = setTimeout(() => setClimbing(false), 0);
      return () => clearTimeout(done);
    }
    const timer = setTimeout(
      () => {
        // A knock a tone higher for each level passed, then their level's own
        // sound, each as its card lands. With no movement there is no climb
        // to hear: the level's sound alone.
        if (index + 1 === top) playFound(reducedMotion() ? 0 : CARD_LANDS_MS);
        else if (!reducedMotion()) playStep(index + 1, top, CARD_LANDS_MS);
        show(index + 1, true);
      },
      reducedMotion() ? 0 : index === 0 ? FIRST_STEP_MS : STEP_MS,
    );
    return () => clearTimeout(timer);
  }, [climbing, index, top, show]);

  /** Their own move: the climb stops where it is and the level is said at once. */
  const go = useCallback(
    (to: number) => {
      setClimbing(false);
      setArrived(true);
      if (to !== index && to >= 0 && to <= last) playSound("option.deselect");
      show(to);
    },
    [index, last, show],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const at = event.target as HTMLElement | null;
      if (at && /^(INPUT|TEXTAREA)$/.test(at.tagName)) return;
      if (event.key === "ArrowLeft") go(index - 1);
      if (event.key === "ArrowRight") go(index + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index]);

  // A pull sideways turns the card; a tap on a word is still a tap.
  const pull = useRef<{ x: number; y: number } | null>(null);
  const pulled = useRef(false);
  const onDown = (event: React.PointerEvent) => {
    pull.current = { x: event.clientX, y: event.clientY };
    pulled.current = false;
  };
  const onUp = (event: React.PointerEvent) => {
    const from = pull.current;
    pull.current = null;
    if (!from) return;
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    pulled.current = true;
    go(index + (dx < 0 ? 1 : -1));
  };

  const mark = (word: Word) => {
    if (word.measured || pulled.current) return;
    const now = marks[word.item_id] ?? word.known ?? null;
    const known = now !== true;
    playSound(known ? "option.select" : "option.deselect");
    setMarks((all) => ({ ...all, [word.item_id]: known }));
    void sendLevelTaps([{ id: word.item_id, known }]);
  };

  // The line the voice says, once the climb is there; on the way, the level it is passing.
  const title = arrived
    ? levelSentence(data.estimate).replace(/\.$/, "")
    : LEVEL_NAME[(cards[index]?.band ?? level) as Level];

  return (
    <div className={FRAME}>
      <div className="flex shrink-0 flex-col items-center gap-1 px-6 text-center">
        <h1
          key={title}
          className={cn(
            "font-heading text-foreground animate-[result-in_360ms_var(--ease-entrance)_backwards] text-[30px] leading-9 font-semibold tracking-[-0.02em]",
            `${SHORT}:text-[25px] ${SHORT}:leading-8`,
          )}
        >
          {title}
        </h1>
        <p
          aria-hidden={!arrived}
          className={cn(
            "text-text-secondary text-[15px] leading-[1.4] transition-[opacity,scale] duration-500",
            `${SHORT}:text-[14px]`,
            !arrived && "scale-[0.98] opacity-0",
          )}
          style={{
            transitionTimingFunction: MOVE,
            // After the card's number has stopped, when the climb brought them here.
            transitionDelay: arrived && top > 0 && !reducedMotion() ? `${AFTER_COUNT_MS}ms` : "0ms",
          }}
        >
          Conocés cerca del{" "}
          <span className="text-foreground font-semibold tabular-nums">{percentOf(ownShare)}%</span>{" "}
          {named ? "de las palabras de este nivel." : "de las palabras más básicas."}
        </p>
      </div>

      {/* Above the cards, small: below them it stood beside the way on and took from it. */}
      <div className="flex shrink-0 items-center gap-0.5 rounded-full bg-black/[0.045] p-[3px] dark:bg-white/[0.07]">
        {cards.map((card, at) => (
          <button
            key={card.band}
            type="button"
            aria-label={`Nivel ${card.band}`}
            aria-current={at === index}
            onClick={() => go(at)}
            style={tone(card.band)}
            className={cn(
              "relative h-6 min-w-8 cursor-pointer rounded-full px-1.5 text-[11px] leading-4 font-semibold tabular-nums outline-none",
              "transition-[background-color,color,scale] duration-300 active:scale-[0.94]",
              "focus-visible:shadow-[0_0_0_3px_rgb(34_166_214/0.22)]",
              at === index
                ? "bg-[var(--tone)] text-[#111]"
                : "text-text-secondary hover:text-foreground",
            )}
          >
            {card.band}
            {/* Which of them is theirs, while they are looking at another. */}
            <span
              aria-hidden
              className={cn(
                "absolute inset-x-0 bottom-[2px] mx-auto size-[3px] rounded-full bg-[var(--tone)] transition-opacity duration-300",
                named && at === top && at !== index && arrived ? "opacity-100" : "opacity-0",
              )}
            />
          </button>
        ))}
      </div>

      <div
        role="group"
        aria-roledescription="carrusel"
        aria-label="Tu vocabulario, nivel por nivel"
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={() => (pull.current = null)}
        className={cn(STAGE, "relative touch-pan-y")}
      >
        {/* Beside the cards, past the edge of the ones behind. A narrow screen has no room for them: there it is a pull, or the levels below. */}
        <Arrow
          to="back"
          disabled={index === 0}
          onClick={() => go(index - 1)}
          className="right-[calc(50%+286px)]"
        />
        <Arrow
          to="next"
          disabled={index === last}
          onClick={() => go(index + 1)}
          className="left-[calc(50%+286px)]"
        />
        {cards.map((card, at) => (
          <Card
            key={card.band}
            card={card}
            offset={at - index}
            own={named && at === top}
            arrived={arrived}
            count={seen.get(at)}
            marks={marks}
            onMark={mark}
            onPick={() => go(at)}
          />
        ))}
      </div>
    </div>
  );
}

function Card({
  card,
  offset,
  own,
  arrived,
  count: countMs,
  marks,
  onMark,
  onPick,
}: {
  card: LevelCard;
  offset: number;
  own: boolean;
  arrived: boolean;
  /** How long its number takes to rise, once it has been shown; nothing until then. */
  count: number | undefined;
  marks: Record<string, boolean>;
  onMark: (word: Word) => void;
  onPick: () => void;
}) {
  const front = offset === 0;
  const near = Math.abs(offset) === 1;
  const side = Math.sign(offset);
  const percent = percentOf(card.share);
  const counted = useCount(
    percent,
    countMs !== undefined,
    countMs ?? 0,
    countMs === OWN_COUNT_MS ? OWN_COUNT_AFTER_MS : 0,
  );
  const [count, setCount] = useState(PAGE);
  const [bringing, setBringing] = useState(false);
  const words = card.words.slice(0, count);
  const more = count < card.words.length;
  const open = words.some((word) => !word.measured);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  // Where the list is, drawn by hand: a system's own bar hides until it is
  // moved, and this one is there to say the list goes on.
  const list = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);
  const place = useCallback(() => {
    const box = list.current;
    if (!box || !thumb.current) return;
    const tall = Math.max(18, (box.clientHeight / box.scrollHeight) * 100);
    const along = box.scrollTop / Math.max(1, box.scrollHeight - box.clientHeight);
    thumb.current.style.height = `${tall.toFixed(1)}%`;
    thumb.current.style.top = `${(along * (100 - tall)).toFixed(1)}%`;
  }, []);
  useEffect(place, [place, count, front]);

  // The bar can be held and pulled, and pressed anywhere along it (Joaquin,
  // 19/dic: it showed where the list was and could not be touched). Held by
  // the thumb, the thumb stays under the finger; pressed on the track, its
  // middle goes there.
  const held = useRef<number | null>(null);
  const pull = (event: React.PointerEvent<HTMLSpanElement>) => {
    const box = list.current;
    const mark = thumb.current;
    if (!box || !mark || held.current === null) return;
    const track = event.currentTarget.getBoundingClientRect();
    const tall = mark.getBoundingClientRect().height;
    const along = (event.clientY - track.top - held.current) / Math.max(1, track.height - tall);
    box.scrollTop = Math.min(1, Math.max(0, along)) * (box.scrollHeight - box.clientHeight);
  };
  const hold = (event: React.PointerEvent<HTMLSpanElement>) => {
    const mark = thumb.current;
    if (!mark) return;
    // Kept from the cards' own sideways pull, which listens above this.
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const at = mark.getBoundingClientRect();
    const onThumb = event.clientY >= at.top && event.clientY <= at.bottom;
    held.current = onThumb ? event.clientY - at.top : at.height / 2;
    pull(event);
  };
  const release = (event: React.PointerEvent<HTMLSpanElement>) => {
    event.stopPropagation();
    held.current = null;
  };

  /** The end of the list is in view: the next words are on their way. */
  const onScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const box = event.currentTarget;
    place();
    if (!more || bringing) return;
    const row = box.clientHeight / ROWS_IN_VIEW;
    if (box.scrollTop + box.clientHeight < box.scrollHeight - row * 0.5) return;
    setBringing(true);
    timer.current = setTimeout(
      () => {
        setCount((now) => now + PAGE);
        setBringing(false);
      },
      reducedMotion() ? 0 : MORE_MS,
    );
  };

  return (
    <div
      aria-hidden={!front}
      style={{
        ...tone(card.band),
        gridArea: "stack",
        // Beside the one in front, a card stands behind it and shows an edge.
        translate: front ? "0" : `${side * (near ? 27 : 38)}%`,
        rotate: `${side * (near ? 2.5 : 5)}deg`,
        scale: front ? 1 : near ? 0.9 : 0.82,
        zIndex: front ? 3 : near ? 2 : 1,
        transition: `translate ${CARD_MS}ms ${MOVE}, rotate ${CARD_MS}ms ${MOVE}, scale ${CARD_MS}ms ${MOVE}, opacity 320ms ease`,
      }}
      className={cn(
        CARD,
        "relative",
        front
          ? "opacity-100"
          : near
            ? "opacity-60 hover:opacity-100"
            : "pointer-events-none opacity-0",
      )}
    >
      {/* Which card is theirs, pinned on its edge like a tag on a folder: it
          marks the card, also from behind another, and leaves the card's own
          lines to what the level is and how much of it they know. */}
      {own && arrived ? (
        <span
          className={cn(
            // A small badge on the card's line, as the answer's is on a word card.
            "absolute -top-2.5 left-5 z-20 flex h-6 items-center gap-1 rounded-[9px] bg-[#25252b] pr-2.5 pl-2 text-white",
            "text-[11px] leading-3 font-semibold shadow-[0_0_0_2.5px_var(--card)]",
            "animate-[level-pop_520ms_var(--ease-entrance)_backwards]",
          )}
          style={{
            animationDelay: reducedMotion() ? "0ms" : `${AFTER_COUNT_MS - 150}ms`,
          }}
        >
          <svg viewBox="0 0 12 12" aria-hidden className="size-3" fill="#fff">
            <path d="M6 .8a3.9 3.9 0 0 0-3.9 3.9c0 2.7 3 5.7 3.6 6.3a.45.45 0 0 0 .6 0c.6-.6 3.6-3.6 3.6-6.3A3.9 3.9 0 0 0 6 .8Zm0 5.4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z" />
          </svg>
          Tu nivel
        </span>
      ) : null}
      <div className={cn(CARD_SURFACE, "relative flex h-full flex-col")}>
        {!front ? (
          <button
            type="button"
            tabIndex={near ? 0 : -1}
            aria-label={`Ver el nivel ${card.band}`}
            onClick={onPick}
            className="absolute inset-0 z-10 cursor-pointer rounded-[24px] outline-none"
          />
        ) : null}

        <div
          className={cn(
            INK,
            "relative shrink-0 border-b-[1.5px] border-[var(--tone-edge)] bg-[var(--tone-soft)] px-5 dark:text-white",
          )}
          style={{ paddingBlock: "clamp(12px, 4.2cqh, 20px)" }}
        >
          {DRAWINGS[card.band] ? (
            <div
              key={front ? "front" : "behind"}
              className={cn(
                "pointer-events-none absolute right-4 transition-opacity duration-300",
                front ? "animate-[level-pop_520ms_var(--ease-entrance)_backwards]" : "opacity-0",
              )}
              style={{
                height: "clamp(58px, 21cqh, 98px)",
                bottom: "calc(clamp(12px, 4.2cqh, 20px) + 14px)",
              }}
            >
              <Art band={card.band} />
            </div>
          ) : null}

          {/* All a card behind another says of itself: which level it is. */}
          <span
            aria-hidden
            className={cn(
              INK_CHIP,
              "absolute top-4 transition-opacity duration-300",
              side < 0 ? "left-4" : "right-4",
              near ? "opacity-100" : "opacity-0",
            )}
          >
            {card.band}
          </span>

          <div
            inert={!front}
            className={cn(
              "relative flex flex-col transition-opacity duration-300",
              !front && "opacity-0",
            )}
            style={{ gap: "clamp(6px, 2.4cqh, 12px)" }}
          >
            <div className="flex h-6 items-center gap-2">
              <p className="text-[14px] leading-5 font-semibold">
                {LEVEL_NAME[card.band as Level]}
              </p>
            </div>

            <div className="flex items-baseline gap-2">
              <p
                className="font-heading font-semibold tracking-[-0.03em] tabular-nums"
                style={{
                  fontSize: "clamp(32px, 10.5cqh, 46px)",
                  lineHeight: 1,
                }}
              >
                {counted}
                <span className="text-[0.5em] font-semibold tracking-normal opacity-75">%</span>
              </p>
              <p className="text-[13px] leading-4 font-medium opacity-80">de este nivel</p>
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/[0.12]">
              {/* It fills as the number rises, the first card's too. */}
              <div
                className="h-full rounded-full bg-[var(--tone-mid)]"
                style={{ width: `${counted}%` }}
              />
            </div>
          </div>
        </div>

        <div
          inert={!front}
          className={cn(
            "flex min-h-0 flex-1 flex-col px-3 pt-2 pb-2.5 transition-opacity duration-300",
            !front && "opacity-0",
          )}
        >
          {/* The card's one scroll. Its rows are a share of its height, so the same number shows on any screen; the last fades out where there is more below. */}
          <div className="relative flex min-h-0 flex-1 flex-col">
          {/* Wider than it looks: a 3px line is not something a finger or a
              pointer can take, so the line sits at the right of a 16px strip
              that is all of it the bar, and thickens while it is held. */}
          <span
            aria-hidden
            onPointerDown={hold}
            onPointerMove={pull}
            onPointerUp={release}
            onPointerCancel={release}
            className="group/bar absolute top-2 -right-1.5 bottom-7 z-10 w-4 cursor-grab touch-none active:cursor-grabbing"
          >
            <span className="absolute inset-y-0 right-1.5 w-[3px] rounded-full bg-black/[0.06] transition-[width] duration-150 group-hover/bar:w-[5px] group-active/bar:w-[5px] dark:bg-white/[0.08]">
              <span
                ref={thumb}
                className="absolute inset-x-0 rounded-full bg-black/25 transition-[height,background-color] duration-300 group-hover/bar:bg-black/40 group-active/bar:bg-black/55 dark:bg-white/30 dark:group-hover/bar:bg-white/45 dark:group-active/bar:bg-white/60"
                style={{ top: 0, height: "40%" }}
              />
            </span>
          </span>
          <div
            ref={list}
            onScroll={onScroll}
            className={cn(
              "min-h-0 flex-1 overflow-y-auto overscroll-contain pr-2.5 [container-type:size] [scrollbar-width:none]",
              "[mask-image:linear-gradient(to_bottom,black_calc(100%-26px),transparent)]",
            )}
          >
            <ul
              className="grid grid-cols-2 gap-x-1 pb-5"
              style={{ gridAutoRows: `calc(100cqh / ${ROWS_IN_VIEW})` }}
            >
              {words.map((word, at) => (
                <li
                  key={word.item_id}
                  className="flex min-h-0 min-w-0 items-center"
                  style={
                    at >= PAGE && at >= count - PAGE
                      ? {
                          animation: `result-in 320ms ${MOVE} ${((at - (count - PAGE)) * 22).toFixed(0)}ms backwards`,
                        }
                      : undefined
                  }
                >
                  <WordRow word={word} mark={marks[word.item_id]} onMark={onMark} />
                </li>
              ))}
              {/* The words still to come, in their own shape. */}
              {more
                ? [0, 1, 2, 3].map((at) => (
                    <li
                      key={`more-${at}`}
                      aria-hidden
                      className="flex min-h-0 items-center gap-2 px-2"
                    >
                      <Bar className="size-[18px] shrink-0 rounded-full" />
                      <Bar
                        className={cn("h-3.5 rounded-[5px]", at % 2 === 0 ? "w-[58%]" : "w-[44%]")}
                      />
                    </li>
                  ))
                : null}
            </ul>
          </div>
          </div>

          <p className="text-text-secondary flex h-7 shrink-0 items-center truncate pl-2 text-[13px] leading-4">
            {open ? "Tocá las que conocés" : "Las que ya te preguntamos"}
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * A word and what is known of it. One the cards asked is fixed; any other is
 * a button that says "la sé" on the first tap and "no la sé" on the next.
 */
function WordRow({
  word,
  mark,
  onMark,
}: {
  word: Word;
  mark: boolean | undefined;
  onMark: (word: Word) => void;
}) {
  const known = word.measured ? (word.known ?? null) : (mark ?? word.known ?? null);
  const label =
    known === true ? "la conocés" : known === false ? "no la conocés" : "tocá si la conocés";
  const row = "flex h-full max-h-11 w-full min-w-0 items-center gap-2.5 rounded-[10px] px-2";

  const inner = (
    <>
      <Dot known={known} fixed={word.measured} />
      <span
        lang="en"
        title={word.word}
        className={cn(
          "min-w-0 truncate leading-5",
          known === false ? "text-text-secondary" : "text-foreground",
          word.measured && known === true && "font-medium",
        )}
        // In the list's own scroll the unit is its height, not the screen's: a row is 1/5.5 of it.
        style={{ fontSize: "clamp(14px, 6.6cqh, 17px)" }}
      >
        {word.word}
      </span>
    </>
  );

  if (word.measured) {
    return (
      <div
        title={
          known ? "La conocías cuando te la preguntamos" : "No la conocías cuando te la preguntamos"
        }
        aria-label={`${word.word}: ${label}`}
        className={row}
      >
        {inner}
      </div>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={known === true}
      aria-label={`${word.word}: ${label}`}
      onClick={() => onMark(word)}
      className={cn(
        row,
        "group cursor-pointer text-left outline-none",
        "transition-[background-color,scale] duration-150 active:scale-[0.97]",
        "hover:bg-black/[0.04] dark:hover:bg-white/[0.06]",
        "focus-visible:shadow-[0_0_0_3px_rgb(34_166_214/0.22)]",
      )}
    >
      {inner}
    </button>
  );
}

/**
 * The mark beside a word, small and in the type's own colour. A filled one is
 * an answer they gave in the measurement; an outlined one is a tap here, and
 * lands with a small pop; a faint ring waits for one.
 */
function Dot({ known, fixed }: { known: boolean | null; fixed: boolean }) {
  return (
    <span
      key={String(known)}
      aria-hidden
      className={cn(
        "flex size-[18px] shrink-0 items-center justify-center rounded-full transition-[background-color,border-color,color,scale] duration-200",
        !fixed && known !== null && "animate-[level-pop_360ms_var(--ease-entrance)]",
        known === true &&
          (fixed
            ? "bg-[var(--tone)] text-[#111]"
            : "border-[1.5px] border-[color:var(--tone-deep)] text-[color:var(--tone-deep)]"),
        // In a ring like the others, so the column is one shape with three states.
        known === false &&
          "text-text-secondary border-[1.5px] border-black/[0.22] dark:border-white/[0.28]",
        known === null &&
          "border-[1.5px] border-black/[0.14] text-transparent group-hover:border-black/40 dark:border-white/[0.2] dark:group-hover:border-white/50",
      )}
    >
      <svg
        viewBox="0 0 12 12"
        className="size-[10px]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {known === false ? <path d="M3 3l6 6M9 3L3 9" /> : <path d="M2.6 6.3l2.3 2.3 4.5-4.9" />}
      </svg>
    </span>
  );
}

function Arrow({
  to,
  disabled,
  onClick,
  className,
}: {
  to: "back" | "next";
  disabled: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={to === "back" ? "Nivel anterior" : "Nivel siguiente"}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        className,
        "text-foreground absolute inset-y-0 z-[4] my-auto flex size-11 cursor-pointer items-center justify-center rounded-full outline-none max-[719px]:hidden",
        // A key, and it sinks onto its foot when pressed.
        "bg-card border-[1.5px] [--edge:#dedee3] dark:[--edge:rgb(255_255_255/0.16)] border-[var(--edge)] shadow-[0_4px_0_0_var(--edge)]",
        "transition-[translate,box-shadow,scale,opacity] duration-150 active:translate-y-[4px] active:shadow-[0_0_0_0_var(--edge)] disabled:pointer-events-none disabled:scale-90 disabled:opacity-0",
        "focus-visible:border-[#22a6d6]",
      )}
    >
      <svg
        viewBox="0 0 16 16"
        className="size-[18px]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={to === "back" ? "M10 3.5L5.5 8l4.5 4.5" : "M6 3.5L10.5 8 6 12.5"} />
      </svg>
    </button>
  );
}

/**
 * The screen while the level is on its way: the title where the result's
 * will be, a line under it that says what is being done, and a dial whose
 * needle goes from level to level looking for theirs.
 */
export function LevelsWaiting() {
  const needle = useRef<SVGGElement>(null);
  const segments = useRef<Array<SVGPathElement | null>>([]);
  const [line, setLine] = useState(0);

  useEffect(() => {
    const now = performance.now();
    // The wait is one, whichever screen is showing it: a second one that
    // mounts as the first leaves picks the movement up where it is.
    if (waiting.since === null || now - waiting.seen > 1200) {
      waiting.since = now;
      waiting.turn = -1;
    }
    preloadDial();
    const since = waiting.since;
    const still = reducedMotion();
    let frame = requestAnimationFrame(function tick(at) {
      waiting.seen = at;
      const spent = Math.max(0, at - since);
      const angle = still ? 0 : needleAt(spent);
      // Each try of the needle is heard as it sets off: air, then the knock
      // as it lands. Once, whichever screen is drawing it.
      const turn = Math.floor(spent / NEEDLE_SEEK_MS);
      if (!still && turn !== waiting.turn) {
        waiting.turn = turn;
        playSeek(NEEDLE_SEEKS[turn % NEEDLE_SEEKS.length]!, turn, NEEDLE_LANDS_MS);
      }
      if (needle.current) needle.current.style.rotate = `${angle.toFixed(2)}deg`;
      segments.current.forEach((segment, order) => {
        if (!segment) return;
        // A level lights up as the needle crosses it.
        const away = Math.abs(angle - (-75 + order * 30));
        segment.style.opacity = (0.4 + 0.6 * Math.max(0, 1 - away / 24)).toFixed(3);
      });
      setLine(Math.min(WAITING_LINES.length - 1, Math.floor(spent / WAITING_LINE_MS)));
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div role="status" className={FRAME}>
      <div className="flex shrink-0 flex-col items-center gap-1 px-6 text-center">
        <h1
          className={cn(
            "font-heading text-foreground text-[30px] leading-9 font-semibold tracking-[-0.02em]",
            `${SHORT}:text-[25px] ${SHORT}:leading-8`,
          )}
        >
          Calculando tu nivel
        </h1>
        <p
          key={line}
          className={cn(
            "text-text-secondary animate-[result-in_420ms_var(--ease-entrance)_backwards] text-[15px] leading-[1.4]",
            `${SHORT}:text-[14px]`,
          )}
        >
          {WAITING_LINES[line]}
        </p>
      </div>

      <div className="flex min-h-0 w-full flex-1 items-center justify-center pb-6">
        <svg
          aria-hidden
          viewBox="0 0 258 196"
          className="w-[min(280px,72vw)] animate-[level-pop_620ms_var(--ease-entrance)_backwards] overflow-visible"
        >
          <g fill="none" strokeLinecap="round">
            <path d={GAUGE_ARC} transform="translate(3.5 4)" stroke="#111" strokeWidth="39" />
            <path d={GAUGE_ARC} stroke="#111" strokeWidth="39" />
            <path d={GAUGE_ARC} stroke="#fff" strokeWidth="30" strokeLinecap="butt" />
          </g>
          <g fill="none" strokeWidth="30">
            {WAITING_BANDS.map((band, order) => (
              <path
                key={band}
                ref={(element) => void (segments.current[order] = element)}
                d={gaugeSegment(order)}
                stroke={TONE[band]}
                opacity="0.4"
              />
            ))}
          </g>
          <g
            ref={needle}
            stroke="#111"
            strokeWidth="4.5"
            strokeLinejoin="round"
            style={{
              transformBox: "view-box",
              transformOrigin: `${GAUGE.x}px ${GAUGE.y}px`,
            }}
          >
            <path d={GAUGE_NEEDLE} transform="translate(3 3.5)" fill="#111" />
            <path d={GAUGE_NEEDLE} fill="#fff" />
          </g>
          <circle cx={GAUGE.x + 3} cy={GAUGE.y + 3.5} r="15" fill="#111" />
          <circle cx={GAUGE.x} cy={GAUGE.y} r="15" fill="#fff" stroke="#111" strokeWidth="4.5" />
          <circle cx={GAUGE.x} cy={GAUGE.y} r="5" fill="#111" />
          <g
            className="fill-text-secondary font-mono"
            fontSize="13"
            fontWeight="600"
            textAnchor="middle"
          >
            <text x={GAUGE.x - GAUGE.r} y="190">
              A1
            </text>
            <text x={GAUGE.x + GAUGE.r} y="190">
              C2
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
}

/** The dial: half a ring over its centre, a level to each sixth of it. */
const GAUGE = { x: 126, y: 138, r: 94 };
const GAUGE_ARC = `M${GAUGE.x - GAUGE.r} ${GAUGE.y}A${GAUGE.r} ${GAUGE.r} 0 0 1 ${GAUGE.x + GAUGE.r} ${GAUGE.y}`;
const GAUGE_NEEDLE = `M${GAUGE.x - 8} ${GAUGE.y}L${GAUGE.x} ${GAUGE.y - GAUGE.r + 8}L${GAUGE.x + 8} ${GAUGE.y}Z`;
const WAITING_BANDS = ["A1", "A2", "B1", "B2", "C1", "C2"];

function gaugeSegment(order: number): string {
  const at = (degrees: number) => {
    const turn = (degrees * Math.PI) / 180;
    return `${(GAUGE.x + GAUGE.r * Math.cos(turn)).toFixed(2)} ${(GAUGE.y - GAUGE.r * Math.sin(turn)).toFixed(2)}`;
  };
  // A sliver of the ring's black between one level and the next.
  return `M${at(180 - order * 30 - 1.6)}A${GAUGE.r} ${GAUGE.r} 0 0 1 ${at(180 - (order + 1) * 30 + 1.6)}`;
}

/** What the line under the title says as the wait goes on. It stays on the last. */
const WAITING_LINES = [
  "Repasando las palabras que conocés",
  "Comparando con cada nivel",
  "Armando tu resultado",
];
const WAITING_LINE_MS = 1900;

/** When the wait began, when it was last on screen and the last try of the needle that was heard, shared by whoever draws it. */
const waiting: { since: number | null; seen: number; turn: number } = {
  since: null,
  seen: 0,
  turn: -1,
};

/**
 * Where the needle is, in degrees from straight up, so long into the wait.
 * It tries one level after another, and gets to each the way something with
 * weight does: fast, a little past, and back. A spring's own curve, worked
 * out for the moment asked, so two drawings of it are always in step.
 */
const NEEDLE_SEEKS = [-62, 16, -32, 54, -8, 70, -44, 34];
const NEEDLE_SEEK_MS = 860;
const NEEDLE_PULL = 15;
const NEEDLE_DRAG = 0.4;
const NEEDLE_BEAT = NEEDLE_PULL * Math.sqrt(1 - NEEDLE_DRAG * NEEDLE_DRAG);
/** How long after setting off the needle first reaches the level it goes for, before it runs past: where its knock falls. */
const NEEDLE_LANDS_MS =
  ((Math.PI - Math.atan(NEEDLE_BEAT / (NEEDLE_DRAG * NEEDLE_PULL))) / NEEDLE_BEAT) * 1000;

function needleAt(spent: number): number {
  const turn = Math.floor(spent / NEEDLE_SEEK_MS);
  const count = NEEDLE_SEEKS.length;
  const to = NEEDLE_SEEKS[turn % count]!;
  // It starts from rest, straight up.
  const from = turn === 0 ? 0 : NEEDLE_SEEKS[(turn - 1) % count]!;
  const time = (spent - turn * NEEDLE_SEEK_MS) / 1000;
  const pull = NEEDLE_PULL;
  const drag = NEEDLE_DRAG;
  const beat = NEEDLE_BEAT;
  const left =
    Math.exp(-drag * pull * time) *
    (Math.cos(beat * time) + ((drag * pull) / beat) * Math.sin(beat * time));
  return to + (from - to) * left;
}

/** A number rising to where it stands, once it is told to run. Arrives at once under reduced motion. */
function useCount(target: number, run: boolean, ms: number, after = 0): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!run) return;
    const still = reducedMotion() || ms <= 0;
    const from = performance.now() + (still ? 0 : after);
    let frame = requestAnimationFrame(function tick(now) {
      const along = still ? 1 : Math.min(1, Math.max(0, now - from) / ms);
      // Fast off the mark and a long settle: the last few points are the ones that are read.
      setValue(Math.round(target * (1 - (1 - along) ** 4)));
      if (along < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, run, ms, after]);
  return value;
}
