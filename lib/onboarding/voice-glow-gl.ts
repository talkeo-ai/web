/**
 * The voice glow, drawn.
 *
 * Seven soft ovals in a row along the foot of the composer, each one following
 * its own slice of the voice, so a voice ripples across them instead of one blob
 * pumping. They are drawn small and hard-edged into a quarter-size buffer, blurred
 * out over eleven widening passes, and the last pass lays a fine animated grain
 * over whatever has colour. The grain is what keeps a blur this large from
 * reading as a flat gradient.
 *
 * The reference is the voice mode in claude.ai (Joaquin, 22/oct: "lo quiero
 * exacto"); the numbers below were read off it. Nothing here is theirs but the
 * numbers: it is written again from what it does.
 *
 * Every pass touches only what ends up in sight (see `voice-glow-layout`), plus
 * the margin the blur still has to reach into. Drawn whole, the two corners
 * were 24 million pixels a frame, and kept a laptop's graphics chip at 90% with
 * nobody talking (Joaquin, 2/jan).
 *
 * WebGL 1, because it is everywhere and this needs nothing past it. A software
 * renderer is refused: eleven passes there cost more than the conversation
 * they sit under.
 */

import type { GlowLayout, Point } from "./voice-glow-layout";

export const LOBES = 7;

/** Half the side of a lobe's quad, in clip space, before it is scaled. */
const QUAD = 0.3;
/** The lobes' row spans this much either side of the centre. */
const ROW = 0.3;
/** How much narrower than round a lobe is, before the canvas stretches it. */
const SQUASH = 0.75;
/** Where the row sits at rest, in clip space before `REACH` folds it. */
const BASE_Y = -0.2;
/**
 * The canvas runs past the bottom of its box by 40%, so the glow can rise from
 * behind the composer rather than from its edge. Everything vertical is folded
 * by this so the row stays where it would be without the overhang.
 */
const OVERHANG = 0.4;
const REACH = 1 / (1 + OVERHANG);
/** The ovals' own opacity, before the voice raises it. */
const LOBE_ALPHA = 0.6;

/** The blur is done at a quarter of the canvas, and the steps are in its texels. */
const DOWNSCALE = 0.25;
const BLUR_STEPS = [2, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40].map(
  (step) => step * DOWNSCALE,
);

/** The voice is read from here to here, cut in `LOBES` equal slices. */
const LOW_HZ = 85;
const HIGH_HZ = 3500;

export type Rgba = [number, number, number, number];

const LOBE_VERTEX = `
attribute vec2 aCorner;
uniform vec2 uScale;
uniform vec2 uCentre;
varying vec2 vUv;
void main() {
  vUv = aCorner / ${QUAD.toFixed(2)};
  gl_Position = vec4(aCorner * uScale + uCentre, 0.0, 1.0);
}
`;

const LOBE_FRAGMENT = `
precision highp float;
uniform vec4 uColor;
uniform float uOpacity;
uniform float uSquash;
varying vec2 vUv;
void main() {
  float d = length(vec2(vUv.x / uSquash, vUv.y));
  float a = (1.0 - smoothstep(0.95, 1.0, d)) * ${LOBE_ALPHA.toFixed(2)} * uColor.a * uOpacity;
  gl_FragColor = vec4(uColor.rgb * a, a);
}
`;

/** `aPlace` is where it lands, in clip space; `aField` what of the glow is there, 0–1. */
const PASS_VERTEX = `
attribute vec2 aPlace;
attribute vec2 aField;
varying vec2 vUv;
void main() {
  vUv = aField;
  gl_Position = vec4(aPlace, 0.0, 1.0);
}
`;

/**
 * One Kawase step: the centre weighted four, the four diagonals at `uStep`
 * texels weighted one each.
 */
const BLUR = `
precision highp float;
uniform sampler2D uSource;
uniform vec2 uTexel;
uniform float uStep;
varying vec2 vUv;

vec4 blurred() {
  vec2 o = uStep * uTexel;
  vec4 c = texture2D(uSource, vUv) * 4.0;
  c += texture2D(uSource, vUv + vec2(-o.x, -o.y));
  c += texture2D(uSource, vUv + vec2(-o.x, o.y));
  c += texture2D(uSource, vUv + vec2(o.x, -o.y));
  c += texture2D(uSource, vUv + vec2(o.x, o.y));
  return c / 8.0;
}
`;

const BLUR_FRAGMENT = `${BLUR}
void main() {
  gl_FragColor = blurred();
}
`;

/** How often the grain is rolled again. */
export const GRAIN_HZ = 24;

/**
 * The last step, with the grain: three layers of cell noise at 2px, 2/3px and
 * 1/3px of the field, kept only where they add up past a threshold so it reads
 * as specks rather than as haze, and added in proportion to how much glow is
 * under it.
 *
 * Turned, a pixel of the screen falls between four of the field's, and takes
 * from each by how near it is.
 */
const GRAIN_FRAGMENT = `${BLUR}
uniform vec2 uField;
uniform float uTime;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453123);
}

float speck(vec2 pixel, float tick) {
  vec2 at = (pixel + 0.5) * 0.01;
  float n = hash(floor(at * 50.0) + tick * vec2(1.0, 0.7)) * 0.5;
  // The other two add half at most: this pixel is under the threshold already.
  if (n < 0.25) return 0.0;
  n += hash(floor(at * 150.0) + tick * vec2(0.5, 1.3)) * 0.3;
  n += hash(floor(at * 300.0) + tick * vec2(1.4, 0.2)) * 0.2;
  return smoothstep(0.75, 0.99, n) * 0.45;
}

void main() {
  vec4 c = blurred();
  float tick = floor(uTime * ${GRAIN_HZ.toFixed(1)}) / ${GRAIN_HZ.toFixed(1)};
#ifdef TURNED
  vec2 at = vUv * uField - 0.5;
  vec2 low = floor(at);
  vec2 past = at - low;
  float grain = mix(
    mix(speck(low, tick), speck(low + vec2(1.0, 0.0), tick), past.x),
    mix(speck(low + vec2(0.0, 1.0), tick), speck(low + vec2(1.0, 1.0), tick), past.x),
    past.y
  );
#else
  float grain = speck(floor(vUv * uField), tick);
#endif
  c.rgb += vec3(grain) * c.a;
  gl_FragColor = c;
}
`;

type Target = { framebuffer: WebGLFramebuffer; texture: WebGLTexture };
type Box = { x: number; y: number; width: number; height: number };

/** How a row of lobes differs from the straight one along a field's foot. */
export type GlowLook = {
  /** Raises each lobe's resting place, for a row that is not a straight one. */
  lift: readonly number[];
  /** Scales every lobe, so they can be told apart after the blur. */
  size: number;
  /**
   * Scales their height alone, for light that has to reach far from a row that
   * rests out of sight.
   */
  tall: number;
};

const STRAIGHT: GlowLook = { lift: [], size: 1, tall: 1 };

export type GlowRenderer = {
  /** Lays the glow out. Changing the canvas's size clears it: draw after. */
  place(layout: GlowLayout): void;
  /** One frame: `t` in seconds, `energy` one 0–1 per lobe. */
  draw(t: number, color: Rgba, energy: readonly number[], look?: GlowLook): void;
  dispose(): void;
};

export function createGlowRenderer(
  canvas: HTMLCanvasElement,
): GlowRenderer | null {
  const gl = canvas.getContext("webgl", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
  });
  if (!gl || gl.isContextLost() || inSoftware(gl)) return null;

  const lobe = program(gl, LOBE_VERTEX, LOBE_FRAGMENT);
  const blur = program(gl, PASS_VERTEX, BLUR_FRAGMENT);
  if (!lobe || !blur) return null;

  const at = {
    lobe: {
      corner: gl.getAttribLocation(lobe, "aCorner"),
      scale: gl.getUniformLocation(lobe, "uScale"),
      centre: gl.getUniformLocation(lobe, "uCentre"),
      color: gl.getUniformLocation(lobe, "uColor"),
      opacity: gl.getUniformLocation(lobe, "uOpacity"),
      squash: gl.getUniformLocation(lobe, "uSquash"),
    },
    blur: passPlaces(gl, blur),
  };
  const lobeQuad = quad(gl, QUAD);
  const everywhere = gl.createBuffer();
  const inSight = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, everywhere);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 0, 0, 3, -1, 2, 0, -1, 3, 0, 2]),
    gl.STATIC_DRAW,
  );

  gl.blendEquation(gl.FUNC_ADD);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.disable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);

  let targets: [Target, Target] | null = null;
  let small = { width: 1, height: 1 };
  let layout: GlowLayout | null = null;
  /** What each pass has to fill: the lobes, then every blur but the last. */
  let needed: Box[] = [];
  let corners = 0;
  let grain: { program: WebGLProgram; places: ReturnType<typeof passPlaces> } | null =
    null;
  let grainTurned = false;

  const freeTargets = () => {
    for (const target of targets ?? []) {
      gl.deleteFramebuffer(target.framebuffer);
      gl.deleteTexture(target.texture);
    }
    targets = null;
  };

  const place = (next: GlowLayout) => {
    if (gl.isContextLost()) return;
    layout = next;
    canvas.width = next.canvas.width;
    canvas.height = next.canvas.height;

    const width = Math.max(1, Math.round(next.field.width * DOWNSCALE));
    const height = Math.max(1, Math.round(next.field.height * DOWNSCALE));
    if (!targets || small.width !== width || small.height !== height) {
      small = { width, height };
      freeTargets();
      const a = target(gl, width, height);
      const b = target(gl, width, height);
      if (a && b) targets = [a, b];
    }
    needed = reach(next, small);

    if (!grain || grainTurned !== next.turned) {
      if (grain) gl.deleteProgram(grain.program);
      const made = program(
        gl,
        PASS_VERTEX,
        next.turned ? `#define TURNED\n${GRAIN_FRAGMENT}` : GRAIN_FRAGMENT,
      );
      grain = made && { program: made, places: passPlaces(gl, made) };
      grainTurned = next.turned;
    }

    const vertices = next.views.flatMap((view) => fan(view, next));
    corners = vertices.length / 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, inSight);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
  };

  const bindPass = (
    buffer: WebGLBuffer | null,
    places: ReturnType<typeof passPlaces>,
  ) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.vertexAttribPointer(places.place, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(places.place);
    gl.vertexAttribPointer(places.field, 2, gl.FLOAT, false, 16, 8);
    gl.enableVertexAttribArray(places.field);
    gl.uniform1i(places.source, 0);
    gl.uniform2f(places.texel, 1 / small.width, 1 / small.height);
  };

  const drawLobes = (
    t: number,
    color: Rgba,
    energy: readonly number[],
    { lift, size, tall }: GlowLook,
  ) => {
    gl.useProgram(lobe);
    gl.enable(gl.BLEND);
    gl.bindBuffer(gl.ARRAY_BUFFER, lobeQuad);
    gl.vertexAttribPointer(at.lobe.corner, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(at.lobe.corner);
    gl.uniform4f(at.lobe.color, color[0], color[1], color[2], color[3]);
    gl.uniform1f(at.lobe.squash, SQUASH);
    for (let i = 0; i < LOBES; i += 1) {
      const e = Math.min(Math.max(energy[i] ?? 0, 0), 1);
      const { dx, dy } = sway(t, i);
      const x = -ROW + (2 * ROW * i) / (LOBES - 1) + dx;
      const y = (BASE_Y + (lift[i] ?? 0) + dy + e * 0.1) * REACH + (1 - REACH);
      gl.uniform2f(
        at.lobe.scale,
        (0.6 + e * 0.16) * size,
        (0.6 + e * 1.2) * REACH * size * tall,
      );
      gl.uniform2f(at.lobe.centre, x, y);
      gl.uniform1f(at.lobe.opacity, 0.05 + e * 0.75);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
  };

  const draw = (
    t: number,
    color: Rgba,
    energy: readonly number[],
    look = STRAIGHT,
  ) => {
    if (!layout || !targets || !grain || gl.isContextLost()) return;

    let [from, to] = targets;
    const only = (box: Box) => gl.scissor(box.x, box.y, box.width, box.height);
    gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, small.width, small.height);

    gl.bindFramebuffer(gl.FRAMEBUFFER, from.framebuffer);
    only(needed[0]!);
    gl.clear(gl.COLOR_BUFFER_BIT);
    drawLobes(t, color, energy, look);

    gl.disable(gl.BLEND);
    gl.useProgram(blur);
    bindPass(everywhere, at.blur);
    const last = BLUR_STEPS.length - 1;
    for (let i = 0; i < last; i += 1) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.framebuffer);
      only(needed[i + 1]!);
      gl.bindTexture(gl.TEXTURE_2D, from.texture);
      gl.uniform1f(at.blur.step, BLUR_STEPS[i]!);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      [from, to] = [to, from];
    }

    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(grain.program);
    bindPass(inSight, grain.places);
    gl.bindTexture(gl.TEXTURE_2D, from.texture);
    gl.uniform1f(grain.places.step, BLUR_STEPS[last]!);
    gl.uniform2f(grain.places.size, layout.field.width, layout.field.height);
    gl.uniform1f(grain.places.time, t);
    gl.drawArrays(gl.TRIANGLES, 0, corners);
  };

  return {
    place,
    draw,
    dispose() {
      // The context takes everything made in it along, and a page may only
      // hold so many: given back now, not when the browser gets round to it.
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

function passPlaces(gl: WebGLRenderingContext, of: WebGLProgram) {
  return {
    place: gl.getAttribLocation(of, "aPlace"),
    field: gl.getAttribLocation(of, "aField"),
    source: gl.getUniformLocation(of, "uSource"),
    texel: gl.getUniformLocation(of, "uTexel"),
    step: gl.getUniformLocation(of, "uStep"),
    size: gl.getUniformLocation(of, "uField"),
    time: gl.getUniformLocation(of, "uTime"),
  };
}

/**
 * The part of the small buffer each pass fills: what is in sight, and around
 * it as far as the passes after it still reach.
 */
export function reach(
  layout: GlowLayout,
  small: { width: number; height: number },
): Box[] {
  const seen = layout.views[0]!.field;
  const xs = seen.map(([x]) => (x / layout.field.width) * small.width);
  const ys = seen.map(([, y]) => (y / layout.field.height) * small.height);
  return BLUR_STEPS.map((_, pass) => {
    // One texel more per pass, for the reading between texels.
    const margin = BLUR_STEPS.slice(pass).reduce((sum, step) => sum + step + 1, 0);
    const x = Math.max(0, Math.floor(Math.min(...xs) - margin));
    const y = Math.max(0, Math.floor(Math.min(...ys) - margin));
    return {
      x,
      y,
      width: Math.min(small.width, Math.ceil(Math.max(...xs) + margin)) - x,
      height: Math.min(small.height, Math.ceil(Math.max(...ys) + margin)) - y,
    };
  });
}

/** A view as triangles: each corner's place in clip space, then in the field, 0–1. */
function fan(
  view: GlowLayout["views"][number],
  { canvas, field }: GlowLayout,
): number[] {
  const corner = (index: number) => {
    const [x, y]: Point = view.canvas[index]!;
    const [u, v]: Point = view.field[index]!;
    return [
      (x / canvas.width) * 2 - 1,
      (y / canvas.height) * 2 - 1,
      u / field.width,
      v / field.height,
    ];
  };
  const triangles: number[] = [];
  for (let i = 1; i + 1 < view.canvas.length; i += 1) {
    triangles.push(...corner(0), ...corner(i), ...corner(i + 1));
  }
  return triangles;
}

/**
 * Each lobe drifts on two slow waves per axis, at its own speeds and phases, so
 * the row is never still and never in step with itself, voice or no voice.
 */
function sway(t: number, i: number): { dx: number; dy: number } {
  const dx =
    Math.sin(t * (0.25 + i * 0.15) + i * Math.PI * 0.8) * (0.04 + i * 0.005) +
    Math.sin(t * 0.13 + i * 1.3) * 0.015;
  const dy =
    Math.cos(t * (0.2 + i * 0.12) + i * Math.PI * 1.1) * (0.07 + i * 0.006) +
    Math.cos(t * 0.11 + i * 2.7) * 0.02;
  return { dx, dy };
}

/**
 * How loud each slice of the voice is right now, 0–1, from a meter's spectrum.
 * `bins` is reused across frames so reading costs no allocation.
 */
export function readBands(
  meter: AnalyserNode,
  bins: Uint8Array<ArrayBuffer>,
  into: number[],
): void {
  meter.getByteFrequencyData(bins);
  const nyquist = meter.context.sampleRate / 2;
  const slice = (HIGH_HZ - LOW_HZ) / LOBES;
  for (let i = 0; i < LOBES; i += 1) {
    const from = Math.floor(
      ((LOW_HZ + i * slice) / nyquist) * (bins.length - 1),
    );
    const to = Math.floor(
      ((LOW_HZ + (i + 1) * slice) / nyquist) * (bins.length - 1),
    );
    let sum = 0;
    for (let bin = from; bin <= to; bin += 1) sum += bins[bin] ?? 0;
    into[i] = sum / ((to - from + 1) * 255);
  }
}

/**
 * A voice for a turn that has none: the mock says its words without one, and
 * the glow would otherwise sit still while Talkeo talks. Syllables at about four
 * a second, louder at the low end the way speech is.
 */
export function standInBands(t: number, into: number[]): void {
  const syllable = 0.5 + 0.5 * Math.sin(t * 4.3) * Math.sin(t * 1.7 + 0.6);
  for (let i = 0; i < LOBES; i += 1) {
    const texture =
      (0.5 + 0.5 * Math.sin(t * 9.1 + i * 0.9)) *
      (0.6 + 0.4 * Math.sin(t * 3.7 + i * 1.7));
    into[i] = syllable * texture * (0.75 - i * 0.07);
  }
}

function inSoftware(gl: WebGLRenderingContext): boolean {
  try {
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer: unknown = gl.getParameter(
      info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER,
    );
    return (
      typeof renderer === "string" &&
      /swiftshader|llvmpipe|softpipe|basic render driver|software/i.test(
        renderer,
      )
    );
  } catch {
    return false;
  }
}

function program(
  gl: WebGLRenderingContext,
  vertex: string,
  fragment: string,
): WebGLProgram | null {
  const compile = (kind: number, source: string) => {
    const shader = gl.createShader(kind);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    gl.deleteShader(shader);
    return null;
  };
  const v = compile(gl.VERTEX_SHADER, vertex);
  const f = compile(gl.FRAGMENT_SHADER, fragment);
  const linked = gl.createProgram();
  if (!v || !f || !linked) return null;
  gl.attachShader(linked, v);
  gl.attachShader(linked, f);
  gl.linkProgram(linked);
  // Linked, the shaders are no longer needed on their own.
  gl.deleteShader(v);
  gl.deleteShader(f);
  return gl.getProgramParameter(linked, gl.LINK_STATUS) ? linked : null;
}

/** Two triangles covering ±`half` on both axes. */
function quad(gl: WebGLRenderingContext, half: number): WebGLBuffer {
  const buffer = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([
      -half,
      -half,
      half,
      -half,
      half,
      half,
      -half,
      -half,
      half,
      half,
      -half,
      half,
    ]),
    gl.STATIC_DRAW,
  );
  return buffer;
}

function target(
  gl: WebGLRenderingContext,
  width: number,
  height: number,
): Target | null {
  const framebuffer = gl.createFramebuffer();
  const texture = gl.createTexture();
  if (!framebuffer || !texture) return null;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    width,
    height,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    texture,
    0,
  );
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return { framebuffer, texture };
}
