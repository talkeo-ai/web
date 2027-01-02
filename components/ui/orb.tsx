"use client";

import { useEffect, useRef } from "react";

export type AgentState = null | "thinking" | "listening" | "talking";

type OrbProps = {
  colors?: [string, string] | [string, string, string];
  seed?: number;
  agentState?: AgentState;
  className?: string;
};

/**
 * The orb: one shader on one square, drawn with the browser's own WebGL.
 *
 * It used to be drawn through a 3D library (a scene, a camera, a mesh, a
 * texture loader). The picture is the same one: the same fragment shader, the
 * same colours and the same motion. What changed is everything around it, and
 * each change answers something that went wrong for months (Joaquin, 4/dic):
 *
 * - It came late. The library was 900 KB of script to fetch and start before
 *   the first frame, then the texture, then a half-second fade. This is a few
 *   kilobytes in the page's own script, so it starts when the page does.
 * - It did not come back. The router keeps a visited screen mounted and
 *   hidden; the browser takes the graphics memory of a hidden canvas, and the
 *   library's canvas, reused, came back blank. Here the canvas is not kept:
 *   it is made when the orb is shown and thrown away when it is hidden, so
 *   there is no old one to come back empty.
 * - The still picture under it was another picture, so the change from one
 *   to the other showed. The still (`/orb.png`) is now this shader's first
 *   frame, and every time the orb starts it starts from that frame: what is
 *   seen is a picture that begins to move.
 *
 * The still stays under the canvas in both places that show the orb. It is
 * what a browser without WebGL 2 shows, and what is there for the instant
 * before the first frame.
 */
export function Orb({
  colors = ["#CADCFC", "#A0B9D1"],
  seed = 42,
  agentState = null,
  className,
}: OrbProps) {
  const holder = useRef<HTMLDivElement>(null);
  const state = useRef<AgentState>(agentState);
  useEffect(() => {
    state.current = agentState;
  }, [agentState]);

  const [first, second, third = second] = colors;
  useEffect(() => {
    const box = holder.current;
    if (!box) return;
    return draw(box, [first, second, third], seed, () => state.current);
  }, [first, second, third, seed]);

  return <div ref={holder} className={className ?? "relative h-full w-full"} />;
}

/**
 * How much of the canvas's height the circle takes: a circle of radius 3.5
 * seen from 5 away through a 75° lens, which is what the scene was. The still
 * and the frame around the orb are sized against it.
 */
const CIRCLE = 3.5 / (5 * Math.tan((75 * Math.PI) / 360));
/** Sharp enough on a phone without shading three times the pixels for it. */
const MAX_DPR = 2;
const NOISE = "/noise.png";
/**
 * How many times a second it is drawn. It moves too slowly for more to be
 * seen, and every drawing makes the browser put the page together again: at a
 * quick screen's own 120 it was most of what the page cost with nobody talking.
 */
const DRAW_HZ = 24;

/** `share` of the way at every sixtieth of a second, over `delta` seconds. */
const eased = (share: number, delta: number) => 1 - (1 - share) ** (delta * 60);

function draw(
  box: HTMLElement,
  colors: [string, string, string],
  seed: number,
  agent: () => AgentState,
): () => void {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
    powerPreference: "low-power",
  });
  if (!gl) return () => {};
  box.appendChild(canvas);

  let frame = 0;
  let stopped = false;
  let program: Uniforms | null = null;
  let texture: WebGLTexture | null = null;

  // The same numbers every start, so every start is the still's frame: the
  // clocks at zero, and the two levels already where this state holds them
  // instead of rising to it.
  let time = 0;
  let animation = 0.1;
  let [input, output] = levels(agent(), 0);
  let speed = 0.1 + (1 - (output - 1) ** 2) * 0.9;

  const image = new Image();
  image.decoding = "async";
  image.src = NOISE;

  const setUp = () => {
    program = build(gl, colors, seed);
    if (!program) return;
    texture = gl.createTexture();
    if (image.complete && image.naturalWidth > 0) upload();
  };
  const upload = () => {
    if (!texture || stopped) return;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    // As the 3D library handed it to the shader: upside down, untouched, with
    // its smaller copies, repeating both ways.
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    ready = true;
    wake();
  };
  let ready = false;
  image.addEventListener("load", upload);

  const paint = () => {
    if (!program || !ready || canvas.width === 0 || canvas.height === 0) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(program.scale, canvas.width / canvas.height / CIRCLE, 1 / CIRCLE);
    gl.uniform1f(program.edge, 2 / (CIRCLE * canvas.height));
    gl.uniform1f(program.time, time);
    gl.uniform1f(program.animation, animation);
    gl.uniform1f(program.input, input);
    gl.uniform1f(program.output, output);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  let last = 0;
  let beat = 0;
  const tick = (now: number) => {
    frame = 0;
    if (stopped) return;
    const due = Math.floor((now * DRAW_HZ) / 1000);
    if (last !== 0 && due === beat) return wake();
    beat = due;
    // A tab that was away comes back with one long frame; the orb picks up
    // where it was instead of jumping ahead.
    const delta = last === 0 ? 0 : Math.min((now - last) / 1000, 0.1);
    last = now;

    time += delta * 0.5;
    const [toInput, toOutput] = levels(agent(), time * 2);
    const level = eased(0.2, delta);
    input += (toInput - input) * level;
    output += (toOutput - output) * level;
    const toSpeed = 0.1 + (1 - (output - 1) ** 2) * 0.9;
    speed += (toSpeed - speed) * eased(0.12, delta);
    animation += delta * speed;

    paint();
    wake();
  };

  // It only runs while there is somebody to see it: not in a tab left
  // behind, not scrolled off the screen.
  let inView = true;
  const awake = () => ready && inView && !document.hidden && !stopped && !gl.isContextLost();
  const wake = () => {
    if (frame === 0 && awake()) frame = requestAnimationFrame(tick);
  };
  const rest = () => {
    if (frame !== 0) cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
  };
  const onVisibility = () => (document.hidden ? rest() : wake());
  document.addEventListener("visibilitychange", onVisibility);
  const watcher = new IntersectionObserver(([entry]) => {
    inView = entry?.isIntersecting ?? true;
    if (inView) wake();
    else rest();
  });
  watcher.observe(box);

  const sizer = new ResizeObserver(() => {
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const width = Math.round(box.clientWidth * ratio);
    const height = Math.round(box.clientHeight * ratio);
    if (width === canvas.width && height === canvas.height) return;
    canvas.width = width;
    canvas.height = height;
    // Drawn now and not on the next frame: a canvas that changes size is
    // cleared, and for one frame the orb would be gone.
    paint();
  });
  sizer.observe(box);

  // A context the browser took back while this was on screen. Saying it may
  // be given back is what lets it be, and then everything is made again.
  const onLost = (event: Event) => {
    event.preventDefault();
    rest();
    ready = false;
  };
  const onRestored = () => setUp();
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  setUp();

  return () => {
    stopped = true;
    rest();
    sizer.disconnect();
    watcher.disconnect();
    document.removeEventListener("visibilitychange", onVisibility);
    image.removeEventListener("load", upload);
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.removeEventListener("webglcontextrestored", onRestored);
    // Given back now and not when the browser gets round to it: there is a
    // limit to how many of these a page may hold.
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    canvas.remove();
  };
}

/** The two levels the shader moves with, for what the agent is doing. */
function levels(agent: AgentState, t: number): [number, number] {
  if (agent === null) return [0, 0.3];
  if (agent === "listening") return [clamp01(0.55 + Math.sin(t * 3.2) * 0.35), 0.45];
  if (agent === "talking") {
    return [
      clamp01(0.65 + Math.sin(t * 4.8) * 0.22),
      clamp01(0.75 + Math.sin(t * 3.6) * 0.22),
    ];
  }
  const base = 0.38 + 0.07 * Math.sin(t * 0.7);
  const wander = 0.05 * Math.sin(t * 2.1) * Math.sin(t * 0.37 + 1.2);
  return [clamp01(base + wander), clamp01(0.48 + 0.12 * Math.sin(t * 1.05 + 0.6))];
}

type Uniforms = {
  scale: WebGLUniformLocation | null;
  edge: WebGLUniformLocation | null;
  time: WebGLUniformLocation | null;
  animation: WebGLUniformLocation | null;
  input: WebGLUniformLocation | null;
  output: WebGLUniformLocation | null;
};

function build(
  gl: WebGL2RenderingContext,
  colors: [string, string, string],
  seed: number,
): Uniforms | null {
  const shader = (type: number, source: string) => {
    const made = gl.createShader(type);
    if (!made) return null;
    gl.shaderSource(made, source);
    gl.compileShader(made);
    return made;
  };
  const vertex = shader(gl.VERTEX_SHADER, VERTEX);
  const fragment = shader(gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  // One triangle that covers the canvas; the shader cuts the circle out.
  const corners = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, "aCorner");
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);

  const where = (name: string) => gl.getUniformLocation(program, name);
  const random = splitmix32(seed);
  gl.uniform1fv(where("uOffsets"), Float32Array.from({ length: 7 }, () => random() * Math.PI * 2));
  gl.uniform3fv(where("uColor1"), linear(colors[0]));
  gl.uniform3fv(where("uColor2"), linear(colors[1]));
  gl.uniform3fv(where("uColor3"), linear(colors[2]));
  gl.uniform1i(where("uNoiseTexture"), 0);
  gl.disable(gl.BLEND);

  return {
    scale: where("uScale"),
    edge: where("uEdge"),
    time: where("uTime"),
    animation: where("uAnimation"),
    input: where("uInputVolume"),
    output: where("uOutputVolume"),
  };
}

/**
 * A `#rrggbb` as the three numbers the shader mixes. Taken out of the screen's
 * curve, as the 3D library did, and written back without putting them in it
 * again: that is where the orb's deeper blues come from, and it is kept.
 */
function linear(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  const channel = (byte: number) => {
    const c = byte / 255;
    return c < 0.04045 ? c * 0.0773993808 : (c * 0.9478672986 + 0.0521327014) ** 2.4;
  };
  return [channel((value >> 16) & 255), channel((value >> 8) & 255), channel(value & 255)];
}

function splitmix32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x9e3779b9) | 0;
    let t = a ^ (a >>> 16);
    t = Math.imul(t, 0x21f0aaad);
    t = t ^ (t >>> 15);
    t = Math.imul(t, 0x735a2d97);
    return ((t = t ^ (t >>> 15)) >>> 0) / 4294967296;
  };
}

function clamp01(n: number) {
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

const VERTEX = /* glsl */ `#version 300 es
in vec2 aCorner;
uniform vec2 uScale;
out vec2 vAt;

void main() {
  // Where this is in the circle's own space: its edge is at a length of 1.
  vAt = aCorner * uScale;
  gl_Position = vec4(aCorner, 0.0, 1.0);
}
`;

const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;

uniform float uTime;
uniform float uAnimation;
uniform float uOffsets[7];
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform float uInputVolume;
uniform float uOutputVolume;
uniform float uEdge;
uniform sampler2D uNoiseTexture;
in vec2 vAt;
out vec4 outColor;

const float PI = 3.14159265358979323846;

// Draw a single oval with soft edges and calculate its gradient color
bool drawOval(vec2 polarUv, vec2 polarCenter, float a, float b, bool reverseGradient, float softness, out vec4 color) {
    vec2 p = polarUv - polarCenter;
    float oval = (p.x * p.x) / (a * a) + (p.y * p.y) / (b * b);

    float edge = smoothstep(1.0, 1.0 - softness, oval);

    if (edge > 0.0) {
        float gradient = reverseGradient ? (1.0 - (p.x / a + 1.0) / 2.0) : ((p.x / a + 1.0) / 2.0);
        // Flatten gradient toward middle value for more uniform appearance
        gradient = mix(0.5, gradient, 0.1);
        color = vec4(vec3(gradient), 0.85 * edge);
        return true;
    }
    return false;
}

// Map grayscale value to a 5-color ramp
vec3 colorRamp5(float grayscale, vec3 c1, vec3 c2, vec3 c3, vec3 c4, vec3 c5) {
    if (grayscale < 0.25) {
        return mix(c1, c2, grayscale * 4.0);
    } else if (grayscale < 0.5) {
        return mix(c2, c3, (grayscale - 0.25) * 4.0);
    } else if (grayscale < 0.75) {
        return mix(c3, c4, (grayscale - 0.5) * 4.0);
    } else {
        return mix(c4, c5, (grayscale - 0.75) * 4.0);
    }
}

vec2 hash2(vec2 p) {
    return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
}

// 2D noise for the ring
float noise2D(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);

    vec2 u = f * f * (3.0 - 2.0 * f);
    float n = mix(
        mix(dot(hash2(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0)),
            dot(hash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),
        mix(dot(hash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)),
            dot(hash2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x),
        u.y
    );

    return 0.5 + 0.5 * n;
}

float sharpRing(vec3 decomposed, float time) {
    float ringStart = 1.0;
    float ringWidth = 0.3;
    float noiseScale = 5.0;

    float noise = mix(
        noise2D(vec2(decomposed.x, time) * noiseScale),
        noise2D(vec2(decomposed.y, time) * noiseScale),
        decomposed.z
    );

    noise = (noise - 0.5) * 2.5;

    return ringStart + noise * ringWidth * 1.5;
}

float smoothRing(vec3 decomposed, float time) {
    float ringStart = 0.9;
    float ringWidth = 0.2;
    float noiseScale = 6.0;

    float noise = mix(
        noise2D(vec2(decomposed.x, time) * noiseScale),
        noise2D(vec2(decomposed.y, time) * noiseScale),
        decomposed.z
    );

    noise = (noise - 0.5) * 5.0;

    return ringStart + noise * ringWidth;
}

float flow(vec3 decomposed, float time) {
    return mix(
        texture(uNoiseTexture, vec2(time, decomposed.x / 2.0)).r,
        texture(uNoiseTexture, vec2(time, decomposed.y / 2.0)).r,
        decomposed.z
    );
}

void main() {
    vec2 uv = vAt;

    // Convert uv to polar coordinates
    float radius = length(uv);
    float theta = atan(uv.y, uv.x);
    if (theta < 0.0) theta += 2.0 * PI; // Normalize theta to [0, 2*PI]

    // Decomposed angle is used for sampling noise textures without seams:
    // float noise = mix(sample(decomposed.x), sample(decomposed.y), decomposed.z);
    vec3 decomposed = vec3(
        // angle in the range [0, 1]
        theta / (2.0 * PI),
        // angle offset by 180 degrees in the range [1, 2]
        mod(theta / (2.0 * PI) + 0.5, 1.0) + 1.0,
        // mixing factor between two noises
        abs(theta / PI - 1.0)
    );

    // Add noise to the angle for a flow-like distortion (reduced for flatter look)
    float noise = flow(decomposed, radius * 0.03 - uAnimation * 0.2) - 0.5;
    theta += noise * mix(0.08, 0.25, uOutputVolume);

    // Initialize the base color to white
    vec4 color = vec4(1.0, 1.0, 1.0, 1.0);

    // Original parameters for the ovals in polar coordinates
    float originalCenters[7] = float[7](0.0, 0.5 * PI, 1.0 * PI, 1.5 * PI, 2.0 * PI, 2.5 * PI, 3.0 * PI);

    // Parameters for the animated centers in polar coordinates
    float centers[7];
    for (int i = 0; i < 7; i++) {
        centers[i] = originalCenters[i] + 0.5 * sin(uTime / 20.0 + uOffsets[i]);
    }

    float a, b;
    vec4 ovalColor;

    // Check if the pixel is inside any of the ovals
    for (int i = 0; i < 7; i++) {
        float size = texture(uNoiseTexture, vec2(mod(centers[i] + uTime * 0.05, 1.0), 0.5)).r;
        a = 0.5 + size * 0.3; // Increased for more coverage
        b = size * mix(3.5, 2.5, uInputVolume); // Increased height for fuller appearance
        bool reverseGradient = (i % 2 == 1); // Reverse gradient for every second oval

        // Calculate the distance in polar coordinates
        float distTheta = min(
            abs(theta - centers[i]),
            min(
                abs(theta + 2.0 * PI - centers[i]),
                abs(theta - 2.0 * PI - centers[i])
            )
        );
        float distRadius = radius;

        float softness = 0.6; // Increased softness for flatter, less pronounced edges

        // Check if the pixel is inside the oval in polar coordinates
        if (drawOval(vec2(distTheta, distRadius), vec2(0.0, 0.0), a, b, reverseGradient, softness, ovalColor)) {
            // Blend the oval color with the existing color
            color.rgb = mix(color.rgb, ovalColor.rgb, ovalColor.a);
            color.a = max(color.a, ovalColor.a); // Max alpha
        }
    }

    // Calculate both noisy rings
    float ringRadius1 = sharpRing(decomposed, uTime * 0.1);
    float ringRadius2 = smoothRing(decomposed, uTime * 0.1);

    // Adjust rings based on input volume (reduced for flatter appearance)
    float inputRadius1 = radius + uInputVolume * 0.2;
    float inputRadius2 = radius + uInputVolume * 0.15;
    float opacity1 = mix(0.2, 0.6, uInputVolume);
    float opacity2 = mix(0.15, 0.45, uInputVolume);

    // Blend both rings
    float ringAlpha1 = (inputRadius2 >= ringRadius1) ? opacity1 : 0.0;
    float ringAlpha2 = smoothstep(ringRadius2 - 0.05, ringRadius2 + 0.05, inputRadius1) * opacity2;

    float totalRingAlpha = max(ringAlpha1, ringAlpha2);

    // Apply screen blend mode for combined rings
    vec3 ringColor = vec3(1.0); // White ring color
    color.rgb = 1.0 - (1.0 - color.rgb) * (1.0 - ringColor * totalRingAlpha);

    // 5-color ramp: dark tint → color1 → color3 → color2 → light tint
    vec3 c1 = mix(vec3(0.0), uColor1, 0.15);
    vec3 c2 = uColor1;
    vec3 c3 = uColor3;
    vec3 c4 = uColor2;
    vec3 c5 = mix(uColor2, vec3(1.0), 0.4);

    color.rgb = colorRamp5(color.r, c1, c2, c3, c4, c5);

    // The circle's own edge, a pixel wide and soft. The mesh it used to be
    // drawn on had a hard one, which showed as steps on a phone.
    color.a *= 1.0 - smoothstep(1.0 - uEdge, 1.0, radius);

    outColor = vec4(color.rgb * color.a, color.a);
}
`;
