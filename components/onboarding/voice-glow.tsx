"use client";

import { useEffect, useRef, useState } from "react";

import {
  GRAIN_HZ,
  LOBES,
  createGlowRenderer,
  readBands,
  standInBands,
  type GlowLook,
  type GlowRenderer,
  type Rgba,
} from "@/lib/onboarding/voice-glow-gl";
import { cornersLayout, rowLayout } from "@/lib/onboarding/voice-glow-layout";

/**
 * The glow behind the composer while they are in a call.
 *
 * It rises from behind the field with whoever is talking: blue with their
 * microphone, Talkeo's clay with Talkeo's voice, and it changes colour as the
 * turn changes hands. The reference is claude.ai's voice mode (Joaquin, 22/oct).
 *
 * Mounted while `shown` and while it fades out after, so leaving the call is a
 * fade and not a cut.
 */

/**
 * Their colour, and Talkeo's. Theirs is a cool silver, `oklch(0.8 0.02 250)`,
 * neutral like everything of theirs on the screen; Talkeo's is claude.ai's
 * blue lifted to `oklch(0.73 0.12 243)`, brighter and a touch cleaner, so it
 * stands apart from the silver on this near-black (Joaquin, 22/oct, after
 * trying the accent green and then the blue as it was).
 */
const THEM: Rgba = [180 / 255, 191 / 255, 202 / 255, 1];
const TALKEO: Rgba = [94 / 255, 176 / 255, 237 / 255, 1];
/**
 * Nothing of it shows below this line, measured up from the composer's foot.
 * Clear of the rounded corners, so the glow is cut behind the field and never
 * seen under it, which it was (Joaquin, 22/oct). The glow itself sits lower
 * still, so its lower half is behind the field and the field cuts it, as in
 * claude.ai: anchored at the foot, it floated clear of it with a gap under.
 */
const CUT_ABOVE_FOOT_PX = 24;

/**
 * How many times a second the followers move. The numbers below are per step,
 * and were set by eye on a screen that showed about this many: tied to the
 * screen's own rate, the light answered a voice twice as fast on a quick one.
 */
const STEP_HZ = 60;
/** How far the colour moves toward the other one per step. */
const COLOR_EASE = 0.03;
/** Below this, nothing of a lobe's answer to the voice can be seen. */
const STILL = 0.002;

type Shape = {
  /**
   * Two followers per lobe: a fast one off the meter and a slow one off the
   * fast, so a syllable swells a lobe and lets it down instead of flickering it.
   */
  fastKeep: number;
  slowKeep: number;
  /** What a lobe hears of the voice's slices. */
  heard: (bands: readonly number[], lobe: number) => number;
  look?: GlowLook;
  layout: typeof rowLayout;
};

const ROW: Shape = {
  fastKeep: 0.92,
  slowKeep: 0.9,
  heard: (bands, lobe) => bands[lobe]!,
  layout: rowLayout,
};

/**
 * The glow laid across a corner of the screen instead of along a field's
 * foot. A straight, even row reads there as a flat wedge of colour, so this
 * one is an arch, loudest in the middle, and it follows the voice closer.
 */
const CORNER = {
  /**
   * Which slice of the voice each place in the row follows: the low end of
   * speech, where its energy is, in the middle, and higher slices outwards on
   * alternate sides. In frequency order the row leaned to one end.
   */
  bandAt: [5, 3, 1, 0, 2, 4, 6],
  /** Higher slices of speech are quieter; each is lifted so the ends move too. */
  gainPerBand: 0.55,
  /** Past 1, a loud slice stands out from a quiet one instead of levelling. */
  contrast: 1.3,
  /** How much higher the middle of the row rests than its ends. */
  arch: 0.3,
  /**
   * Where the whole row rests, against where a field's row does: lower, so
   * that laid across a corner its middle is just past the corner, out of
   * sight. The light is then strongest in the corner itself and only thins
   * away from it. With the row inside the screen, the light thinned on both
   * sides of it, and the side toward the corner showed as a white triangle
   * cut out of the glow (Joaquin, 2/dic, twice).
   */
  raise: -0.32,
} as const;

const CORNERS: Shape = {
  /** Quicker followers: syllables are seen, not only phrases. */
  fastKeep: 0.8,
  slowKeep: 0.72,
  heard: (bands, lobe) => {
    const band = CORNER.bandAt[lobe]!;
    return Math.min(
      1,
      (bands[band]! * (1 + band * CORNER.gainPerBand)) ** CORNER.contrast,
    );
  },
  look: {
    lift: Array.from({ length: LOBES }, (_, index) => {
      const across = (index - (LOBES - 1) / 2) / ((LOBES - 1) / 2);
      return CORNER.raise + CORNER.arch * (1 - across * across) - CORNER.arch / 2;
    }),
    /** Full width: narrower, each lobe showed as its own bump along the edge. */
    size: 1,
    /** Taller, since the row is out of sight and the light has to reach in. */
    tall: 1.8,
  },
  layout: cornersLayout,
};

export function VoiceGlow({
  shown,
  talking,
  talkingAloud,
  micMeter,
  talkeoMeter,
  talkeoColor,
  themColor,
}: {
  shown: boolean;
  /** Talkeo has the turn. */
  talking: boolean;
  /** …and is saying it out loud, so there is a voice to follow. */
  talkingAloud: boolean;
  /** Their open, unmuted microphone, or null. */
  micMeter: AnalyserNode | null;
  /** Talkeo's voice, read each frame: the context behind it can be rebuilt. */
  talkeoMeter: () => AnalyserNode | null;
  /** Talkeo's colour where the default does not carry: it was chosen against
      a near-black page and all but vanishes on a white one. */
  talkeoColor?: Rgba;
  /** Their colour where the silver is not wanted. */
  themColor?: Rgba;
}) {
  const [present, setPresent] = useState(shown);
  if (shown && !present) setPresent(true);
  // Whose glow it was when it was last up. Going, it stays theirs and dies
  // down like a voice ending; it used to turn to the other colour and vanish
  // in the same half second, which read as a cut (Joaquin, 22/oct).
  const [was, setWas] = useState({ talking, talkingAloud });
  if (shown && (was.talking !== talking || was.talkingAloud !== talkingAloud)) {
    setWas({ talking, talkingAloud });
  }

  if (!present) return null;
  // The box is what the glow may occupy: its foot is the cut line, behind the
  // field. What the glow has past it is never drawn, so it takes no room: when
  // it was only hidden, the page grew by it and a scrollbar came and went with
  // the glow (Joaquin, 22/oct).
  return (
    <div
      aria-hidden
      data-slot="voice-glow"
      data-state={shown ? "open" : "closed"}
      onAnimationEnd={() => {
        if (!shown) setPresent(false);
      }}
      className="voice-glow pointer-events-none absolute left-1/2 z-0 w-[150%] -translate-x-1/2 overflow-clip"
      style={{ aspectRatio: "4 / 1", bottom: CUT_ABOVE_FOOT_PX }}
    >
      <GlowCanvas
        talking={shown ? talking : was.talking}
        talkingAloud={shown ? talkingAloud : was.talkingAloud}
        going={!shown}
        micMeter={micMeter}
        talkeoMeter={talkeoMeter}
        talkeoColor={talkeoColor}
        themColor={themColor}
        shape={ROW}
      />
    </div>
  );
}

/** Talkeo's voice in both lower corners of the box it is in. Always there. */
export function CornerGlow({
  meter,
  color,
}: {
  /** Talkeo's voice, read each frame. */
  meter: () => AnalyserNode | null;
  color?: Rgba;
}) {
  return (
    <div
      aria-hidden
      data-slot="corner-glow"
      className="pointer-events-none absolute inset-0 overflow-clip"
    >
      <GlowCanvas
        talking
        talkingAloud
        going={false}
        micMeter={null}
        talkeoMeter={meter}
        talkeoColor={color}
        shape={CORNERS}
      />
    </div>
  );
}

type Driven = {
  /** On its way out: whatever it was following has stopped. */
  going: boolean;
  talking: boolean;
  talkingAloud: boolean;
  micMeter: AnalyserNode | null;
  talkeoMeter: () => AnalyserNode | null;
  talkeoColor?: Rgba;
  themColor?: Rgba;
  /** Never changes while it is up. */
  shape: Shape;
};

function GlowCanvas(props: Driven) {
  const holder = useRef<HTMLDivElement>(null);
  // Read by the frame loop, which runs outside React and must not restart
  // every time the turn changes hands.
  const live = useRef(props);
  useEffect(() => {
    live.current = props;
  });

  useEffect(() => {
    const box = holder.current;
    if (!box) return;
    return run(box, () => live.current);
  }, []);

  return <div ref={holder} className="absolute inset-0" />;
}

/**
 * Draws the glow in `box` until the returned function is called.
 *
 * It draws only when the picture changes: with a voice, once per step of the
 * followers; in silence, where the light drifts too slowly to follow, each
 * time the grain is rolled. The browser calls no frame on a page nobody sees.
 */
function run(box: HTMLElement, props: () => Driven): () => void {
  // Made here and thrown away at the end, like the orb's: a canvas kept in a
  // screen the router hides can come back blank.
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;left:0;bottom:0;display:block";
  box.appendChild(canvas);
  let renderer: GlowRenderer | null = createGlowRenderer(canvas);
  if (!renderer) {
    canvas.remove();
    return () => {};
  }

  const { shape } = props();
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const wanted = ({ talking, talkeoColor, themColor }: Driven) =>
    talking ? (talkeoColor ?? TALKEO) : (themColor ?? THEM);

  const raw = new Array<number>(LOBES).fill(0);
  const fast = new Array<number>(LOBES).fill(0);
  const slow = new Array<number>(LOBES).fill(0);
  const color: Rgba = [...wanted(props())];
  let bins: Uint8Array<ArrayBuffer> | null = null;
  let start = 0;
  let seconds = 0;
  let steps = 0;
  let roll = 0;
  let frame = 0;
  let placed = false;
  let ratio = 0;

  /** The drift and the grain stand still for somebody who asked for that. */
  const clock = () => (calm.matches ? 0 : seconds);
  const paint = () => {
    if (placed) renderer?.draw(clock(), color, slow, shape.look);
  };

  const place = () => {
    ratio = window.devicePixelRatio || 1;
    const width = Number.parseFloat(getComputedStyle(box).width) || 0;
    const layout = shape.layout(width, ratio);
    placed = layout !== null;
    canvas.style.visibility = layout ? "" : "hidden";
    if (!layout) return;
    canvas.style.width = `${layout.canvas.width / ratio}px`;
    canvas.style.height = `${layout.canvas.height / ratio}px`;
    renderer?.place(layout);
    // Now and not on the next frame: a canvas that changes size is cleared,
    // and for one frame the light would be gone.
    paint();
  };

  const listen = (now: Driven) => {
    const { going, talking, talkingAloud, micMeter, talkeoMeter } = now;
    const meter = talking ? (talkingAloud ? talkeoMeter() : null) : micMeter;
    if (going) {
      // Silence, through the same followers as any pause: the lobes come
      // down over a few hundred milliseconds while the fade waits for them.
      raw.fill(0);
    } else if (meter) {
      if (bins?.length !== meter.frequencyBinCount) {
        bins = new Uint8Array(meter.frequencyBinCount);
      }
      readBands(meter, bins, raw);
    } else if (talking && !talkingAloud) {
      // A turn being written with no voice: a stand-in movement. Aloud with
      // no meter to read is a voice nobody hears, and it stays still.
      standInBands(seconds, raw);
    } else {
      raw.fill(0);
    }
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    start ||= now;
    seconds = (now - start) / 1000;
    const due = Math.round(seconds * STEP_HZ);
    if (due === steps) return;
    // A page that was away comes back with one long frame, and by a quarter
    // of a second in the followers have settled on whatever they hear.
    const passed = Math.min(due - steps, STEP_HZ / 4);
    steps = due;

    const current = props();
    listen(current);
    const toward = wanted(current);
    let moving = false;
    for (let step = 0; step < passed; step += 1) {
      for (let i = 0; i < LOBES; i += 1) {
        const heard = shape.heard(raw, i);
        fast[i] = shape.fastKeep * fast[i]! + (1 - shape.fastKeep) * heard;
        slow[i] = shape.slowKeep * slow[i]! + (1 - shape.slowKeep) * fast[i]!;
      }
      for (let c = 0; c < 4; c += 1) {
        color[c] = color[c]! + (toward[c]! - color[c]!) * COLOR_EASE;
      }
    }
    for (let i = 0; i < LOBES; i += 1) {
      moving ||= slow[i]! > STILL || fast[i]! > STILL;
    }
    for (let c = 0; c < 4; c += 1) {
      moving ||= Math.abs(toward[c]! - color[c]!) > STILL;
    }

    // Another screen, with another number of pixels to the inch.
    if (ratio !== window.devicePixelRatio) return place();
    const rolled = Math.floor(clock() * GRAIN_HZ);
    if (!moving && rolled === roll) return;
    roll = rolled;
    paint();
  };

  const sizes = new ResizeObserver(place);
  sizes.observe(box);
  calm.addEventListener("change", paint);
  frame = requestAnimationFrame(tick);

  // A context the browser took back while this was up. Saying it may be given
  // back is what lets it be, and then everything is made again.
  const onLost = (event: Event) => {
    event.preventDefault();
    renderer = null;
  };
  const onRestored = () => {
    renderer = createGlowRenderer(canvas);
    place();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  return () => {
    cancelAnimationFrame(frame);
    sizes.disconnect();
    calm.removeEventListener("change", paint);
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.removeEventListener("webglcontextrestored", onRestored);
    renderer?.dispose();
    canvas.remove();
  };
}
