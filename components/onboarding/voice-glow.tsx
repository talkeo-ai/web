"use client";

import { useEffect, useRef, useState } from "react";

import {
  LOBES,
  OVERHANG,
  createGlowRenderer,
  readBands,
  standInBands,
  type Rgba,
} from "@/lib/onboarding/voice-glow-gl";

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
 * How far below the composer's foot the glow's box sits, so its lower half is
 * behind the field and the field cuts it, as in claude.ai. Anchored at the
 * foot, it floated clear of the field with a gap under it (Joaquin, 22/oct).
 */
const SINK_PX = 44;
/**
 * Nothing of it shows below this line, measured up from the composer's foot.
 * Clear of the rounded corners, so the glow is cut behind the field and never
 * seen under it, which it was (Joaquin, 22/oct).
 */
const CUT_ABOVE_FOOT_PX = 24;
/** How far the colour moves toward the other one per frame. */
const COLOR_EASE = 0.03;
/**
 * Two followers per lobe: a fast one off the meter and a slow one off the
 * fast, so a syllable swells a lobe and lets it down instead of flickering it.
 */
const FAST_KEEP = 0.92;
const SLOW_KEEP = 0.9;

/**
 * The glow laid across a corner of the screen instead of along a field's
 * foot. A straight, even row reads there as a flat wedge of colour, so this
 * one is an arch, loudest in the middle, and it follows the voice closer.
 */
const CORNER = {
  /** Quicker followers: syllables are seen, not only phrases. */
  fastKeep: 0.8,
  slowKeep: 0.72,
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
  /** Full width: narrower, each lobe showed as its own bump along the edge. */
  size: 1,
  /** Taller, since the row is out of sight and the light has to reach in. */
  tall: 1.8,
} as const;

const CORNER_LIFT = Array.from({ length: LOBES }, (_, index) => {
  const across = (index - (LOBES - 1) / 2) / ((LOBES - 1) / 2);
  return CORNER.raise + CORNER.arch * (1 - across * across) - CORNER.arch / 2;
});

export function VoiceGlow({
  shown,
  talking,
  talkingAloud,
  micMeter,
  talkeoMeter,
  talkeoColor,
  themColor,
  shape = "row",
}: {
  /** `corner` is the glow as it is drawn across a corner of the screen. */
  shape?: "row" | "corner";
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
  // The outer box is what the glow may occupy, and it clips: its foot is the
  // cut line, behind the field. The glow sits lower inside it and its canvas
  // runs on further still, and none of that may count as size.
  //
  // ⚠ It was cut with a `clip-path` on the glow itself, which hides what is
  // past the line but leaves it in the layout: the page grew by the overhang
  // and a scrollbar came and went with the glow (Joaquin, 22/oct).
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
      <div
        className="absolute inset-x-0"
        style={{
          aspectRatio: "4 / 1",
          contain: "layout",
          bottom: -(SINK_PX + CUT_ABOVE_FOOT_PX),
        }}
      >
        <GlowCanvas
          talking={shown ? talking : was.talking}
          talkingAloud={shown ? talkingAloud : was.talkingAloud}
          going={!shown}
          micMeter={micMeter}
          talkeoMeter={talkeoMeter}
          talkeoColor={talkeoColor}
          themColor={themColor}
          shape={shape}
        />
      </div>
    </div>
  );
}

function GlowCanvas(props: {
  /** On its way out: whatever it was following has stopped. */
  going: boolean;
  talking: boolean;
  talkingAloud: boolean;
  micMeter: AnalyserNode | null;
  talkeoMeter: () => AnalyserNode | null;
  talkeoColor?: Rgba;
  themColor?: Rgba;
  shape: "row" | "corner";
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  // Read by the frame loop, which runs outside React and must not restart
  // every time the turn changes hands.
  const live = useRef(props);
  useEffect(() => {
    live.current = props;
  });

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const renderer = createGlowRenderer(element);
    if (!renderer) return;

    const resizes = new ResizeObserver(() => renderer.resize());
    resizes.observe(element);

    const raw = new Array<number>(LOBES).fill(0);
    const fast = new Array<number>(LOBES).fill(0);
    const slow = new Array<number>(LOBES).fill(0);
    const color: Rgba = [
      ...(live.current.talking
        ? (live.current.talkeoColor ?? TALKEO)
        : (live.current.themColor ?? THEM)),
    ];
    let bins: Uint8Array<ArrayBuffer> | null = null;
    let start = 0;
    let frame = 0;

    const tick = (now: number) => {
      start ||= now;
      const t = (now - start) / 1000;
      const { going, talking, talkingAloud, micMeter, talkeoMeter } = live.current;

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
        standInBands(t, raw);
      } else {
        raw.fill(0);
      }
      const corner = live.current.shape === "corner";
      const fastKeep = corner ? CORNER.fastKeep : FAST_KEEP;
      const slowKeep = corner ? CORNER.slowKeep : SLOW_KEEP;
      for (let i = 0; i < LOBES; i += 1) {
        const band = corner ? CORNER.bandAt[i]! : i;
        const heard = corner
          ? Math.min(1, (raw[band]! * (1 + band * CORNER.gainPerBand)) ** CORNER.contrast)
          : raw[band]!;
        fast[i] = fastKeep * fast[i]! + (1 - fastKeep) * heard;
        slow[i] = slowKeep * slow[i]! + (1 - slowKeep) * fast[i]!;
      }

      const toward = talking
        ? (live.current.talkeoColor ?? TALKEO)
        : (live.current.themColor ?? THEM);
      for (let c = 0; c < 4; c += 1) {
        color[c] = color[c]! + (toward[c]! - color[c]!) * COLOR_EASE;
      }

      if (corner) renderer.draw(t, color, slow, CORNER_LIFT, CORNER.size, CORNER.tall);
      else renderer.draw(t, color, slow);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      resizes.disconnect();
      renderer.dispose();
    };
  }, []);

  return (
    <canvas
      ref={canvas}
      className="absolute start-0 top-0 w-full"
      style={{ height: `${(1 + OVERHANG) * 100}%` }}
    />
  );
}
