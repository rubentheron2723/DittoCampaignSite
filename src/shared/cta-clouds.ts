/**
 * Cloudy skies: the closing CTA and the Source / Engage / Place intro.
 *
 * A WebGL2 port of the Figma "Clouds" shader fill (version 3), run with the
 * settings from the Figma frames (see the presets below). Figma's runtime is
 * WebGPU-only, so the WGSL is translated line for line to GLSL and the uniform
 * mapping mirrors Figma's render(). The clouds drift slowly by advancing the
 * shader's "Phase" (evolution) over time, starting from the frame's value.
 *
 * Without WebGL2 the section keeps its CSS sky gradient.
 */

import { createBlobsPass, type BlobParams } from './footer-blobs';
import { covered } from './cover';
import { currentMode, onModeChange } from './colour-mode';

type SkyTransform = { x: number; y: number; radius: number; angle: number };
type Key<T> = { t: number; v: T };
/** Keyframed motion from a Figma frame's timeline. Times in seconds; values in Figma's control units. */
type CloudMotion = {
  duration: number;
  evolution: Key<number>[];
  transform: Key<SkyTransform>[];
  /** Playback speed relative to Figma (1 = as authored). */
  speed: number;
  /** How far the motion strays from its first keyframe (1 = as authored). */
  amount: number;
  /**
   * 'keyframes' plays the transform track as authored. 'base' keeps the frame's own static
   * transform and applies only the track's movement relative to its first keyframe, so the
   * sky looks like the Figma frame at rest.
   */
  anchor?: 'keyframes' | 'base';
};
/**
 * A steady, endless drift instead of a keyframed timeline: the view pans sideways at `x` Figma transform units per
 * second while the clouds slowly reform (`evolution`, shader phase per second). Never loops, so it never jumps.
 */
type CloudDrift = { x: number; evolution: number };
export type CloudParams = Omit<typeof SKY_ORIGINAL, 'transform'> & { transform: SkyTransform; motion?: CloudMotion; drift?: CloudDrift };

/** The first "footerpt1" frame: dense, billowy clouds. Used by the Source / Engage / Place intro. */
export const SKY_ORIGINAL = {
  cloudColor: [0.929, 0.973, 1.0],
  cloudShadowColor: [0.1176, 0.4314, 0.9529],
  sky: [
    { at: 0, color: [0.1176, 0.4314, 0.9529] },
    { at: 1, color: [0, 0.6902, 1] },
  ],
  transform: { x: 29.5724, y: 44.37, radius: 59.3623, angle: 5.4422 },
  coverage: 21,
  density: 53,
  brightness: 58,
  globalDetail: 50,
  shadingVariation: 50,
  warpAmount: 84,
  warpScale: 1,
  stretch: 8,
  evolution: 13,
};

/**
 * The closing CTA's sky (Figma 2378:1159, "cloudsBG"): the frame's own settings. Its old timeline (a pan and zoom
 * swing) is gone, so the clouds keep the frame's puffier size; they just drift slowly (see `drift`).
 */
export const SKY_CTA: CloudParams = {
  ...SKY_ORIGINAL,
  transform: { x: 29.5724, y: 44.37, radius: 67.8272, angle: 9.4504 },
  coverage: 22,
  density: 0,
  brightness: 34,
  globalDetail: 41,
  warpAmount: 12,
  warpScale: 12,
  stretch: 19,
  // A slow, serene drift: about 10px a second to the left, rising a touch, while the clouds gently reform (the
  // phase itself carries them left and up, so the pan goes the same way). No zoom or tilt, so they keep the
  // frame's puffy shape.
  drift: { x: -0.5, evolution: 0.005 },
};

/**
 * The hero frame (node 2354:146): fully stretched, heavily warped, dim streaks.
 * Same Figma timeline as the CTA, played slower still, and anchored to the
 * frame's own transform so the streaks look like the design.
 */
export const SKY_HERO: CloudParams = {
  ...SKY_ORIGINAL,
  transform: { x: 29.5724, y: 44.37, radius: 83.5277, angle: 9.8 },
  coverage: 22,
  density: 0,
  brightness: 19,
  globalDetail: 51,
  shadingVariation: 70,
  warpAmount: 100,
  warpScale: 8,
  stretch: 100,
  motion: {
    duration: 9,
    // Much slower and gentler than the CTA: a twelfth of Figma's speed (108s a pass) and half the travel.
    speed: 1 / 12,
    amount: 0.5,
    anchor: 'base',
    evolution: [
      { t: 0, v: 0 },
      { t: 9, v: 42 },
    ],
    transform: [
      { t: 0, v: { x: 29.5724, y: 44.37, radius: 102.2651, angle: -11.608 } },
      { t: 8.1304, v: { x: 158.2253, y: 44.37, radius: 120, angle: -4 } },
      { t: 9, v: { x: 160, y: 44.37, radius: 102.2651, angle: -11.608 } },
    ],
  },
};

/** The hero's Moving blobs ("bubbles"): the footer's settings with a much lower threshold, so fewer rims. */
/**
 * The hero sky in dark mode (Figma 2441:192): the same clouds and transform as SKY_HERO, recoloured. The sky runs from
 * Ditto Blue down to the dark Secondary (#0E0153) and the clouds turn coral, shadowed in Ditto Blue. Over it, in CSS:
 * a navy-to-blue radial glow (soft light, 40%) and the fade to #171717 at the foot (where light fades to white).
 */
export const SKY_HERO_DARK: CloudParams = {
  ...SKY_HERO,
  cloudColor: [0.749, 0.2706, 0.2588],
  cloudShadowColor: [0.1176, 0.4314, 0.9529],
  sky: [
    { at: 0, color: [0.1176, 0.4314, 0.9529] },
    { at: 1, color: [0.0535, 0.0054, 0.326] },
  ],
};

/**
 * The closing CTA's sky in dark mode (Figma 2441:2263): SKY_CTA's clouds in the coral accent (#F5655F), shadowed in
 * Ditto Blue, over a sky from navy at the top to Ditto Blue at the foot (where it meets the dark footer).
 */
export const SKY_CTA_DARK: CloudParams = {
  ...SKY_CTA,
  cloudColor: [0.9608, 0.3961, 0.3725],
  cloudShadowColor: [0.1176, 0.4314, 0.9529],
  sky: [
    { at: 0, color: [0.0549, 0.0039, 0.3255] },
    { at: 1, color: [0.1176, 0.4314, 0.9529] },
  ],
};

export const HERO_BUBBLES: BlobParams = {
  mode: 'Displacement',
  region: 'Edges Only',
  strength: 11,
  scale: 300,
  detail: 0,
  threshold: 4.5,
  softness: 0,
  shadow: 9,
  chromaticAberration: 59.1,
  speed: 61.7,
};

/** The hero's blobs in dark mode (Figma 2441:192): inverted along their edges, so they show as faint light rings. */
export const HERO_BUBBLES_DARK: BlobParams = { ...HERO_BUBBLES, mode: 'Invert', strength: -4 };

/** CSS-style cubic-bezier easing with endpoints (0,0) and (1,1). */
function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, s: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  return (x: number) => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < x) lo = mid;
      else hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}
const figmaEase = cubicBezier(0.5, 0, 0.5, 1);

/** Value of a keyframe track at time `t`, eased between the surrounding keys. */
function sampleTrack<T>(keys: Key<T>[], t: number, mix: (a: T, b: T, k: number) => T): T {
  if (t <= keys[0].t) return keys[0].v;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    if (t <= b.t) return mix(a.v, b.v, figmaEase((t - a.t) / (b.t - a.t)));
  }
  return keys[keys.length - 1].v;
}
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerpTransform = (a: SkyTransform, b: SkyTransform, k: number): SkyTransform => ({
  x: lerp(a.x, b.x, k),
  y: lerp(a.y, b.y, k),
  radius: lerp(a.radius, b.radius, k),
  angle: lerp(a.angle, b.angle, k),
});

/** How fast the clouds evolve, in shader phase units per second. */
const DRIFT = 0.012;
/** The clouds are soft, so they render below screen resolution (canvas pixels per CSS pixel). */
const RENDER_SCALE = 0.75;

const VERTEX = `#version 300 es
out vec2 vUv;
void main() {
  vec2 positions[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
  vec2 p = positions[gl_VertexID];
  // Top-left origin, like Figma's quad.
  vUv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;

uniform vec3 uCloudColor;
uniform vec3 uCloudShadowColor;
uniform vec3 uSky0;
uniform vec3 uSky1;
uniform vec2 uSkyP;
uniform vec2 uGlobalPos;
uniform float uGlobalZoom;
uniform float uEvolution;
uniform float uGlobalDetail;
uniform float uCoverage;
uniform float uDensity;
uniform float uBrightness;
uniform float uShadingVariation;
uniform float uWarpAmount;
uniform float uWarpScale;
uniform float uStretch;
uniform float uCloudRotation;
uniform vec2 uDims;
// Parting (0 = none): a clear sweep runs from the bottom-left corner to the top-right, pushing
// the clouds ahead of it, and the sky flattens to uFlat.
uniform float uPart;
// A white fade drawn into the sky, so the bubbles pass distorts it too: x = start, y = end (0-1 along the axis),
// z = axis (0 = left to right, 1 = top to bottom), w = on.
uniform vec4 uFade;
// What the fade runs into: the page's white (#FEFEFE), or #171717 in dark mode.
uniform vec3 uFadeTo;
uniform vec3 uFlat;

in vec2 vUv;
out vec4 outColor;

vec2 hash2(vec2 p) {
  vec2 q = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return -1.0 + 2.0 * fract(sin(q) * 43758.5453123);
}

float noise(vec2 p) {
  const float K1 = 0.366025404;
  const float K2 = 0.211324865;
  vec2 i = floor(p + (p.x + p.y) * K1);
  vec2 a = p - i + (i.x + i.y) * K2;
  vec2 o = a.x > a.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec2 b = a - o + K2;
  vec2 c = a - 1.0 + 2.0 * K2;
  vec3 h = max(0.5 - vec3(dot(a, a), dot(b, b), dot(c, c)), vec3(0.0));
  vec3 n = h * h * h * h * vec3(dot(a, hash2(i)), dot(b, hash2(i + o)), dot(c, hash2(i + 1.0)));
  return dot(n, vec3(70.0));
}

vec2 rotateScale(vec2 v) {
  return vec2(1.6 * v.x + 1.2 * v.y, -1.2 * v.x + 1.6 * v.y);
}

mat2 rot2(float a) {
  float s = sin(a);
  float c = cos(a);
  return mat2(c, s, -s, c);
}

float field(vec2 uv0, int octaves, float startW, float decay, bool ridged, float t) {
  vec2 v = uv0;
  float total = 0.0;
  float w = startW;
  for (int i = 0; i < 8; i++) {
    if (i >= octaves) break;
    float s = noise(v);
    if (ridged) s = abs(s);
    total += w * s;
    v = rotateScale(v) + t;
    w *= decay;
  }
  return total;
}

vec2 fieldPair(vec2 uv0, int octaves, vec2 startW, vec2 decay, float t) {
  vec2 v = uv0;
  vec2 total = vec2(0.0);
  vec2 w = startW;
  for (int i = 0; i < 8; i++) {
    if (i >= octaves) break;
    float s = noise(v);
    total += w * vec2(s, abs(s));
    v = rotateScale(v) + t;
    w *= decay;
  }
  return total;
}

vec2 applyGlobal(vec2 uvA, float aspect) {
  vec2 centerOff = vec2(0.5 * aspect, 0.5);
  vec2 v = (uvA - centerOff) * uGlobalZoom + centerOff;
  return v + uGlobalPos;
}

vec2 applyLayer(vec2 uvA, float aspect, float rotDeg) {
  vec2 centerOff = vec2(0.5 * aspect, 0.5);
  return rot2(radians(rotDeg)) * (uvA - centerOff) + centerOff;
}

vec2 applyStretch(vec2 uvA, float aspect, float stretch) {
  vec2 centerOff = vec2(0.5 * aspect, 0.5);
  vec2 pp = uvA - centerOff;
  pp.x /= stretch;
  return pp + centerOff;
}

float cloudDensity(vec2 uv) {
  float cd = clamp(uGlobalDetail, 0.4, 1.4);
  float cloudT = uEvolution;
  const float cs = 1.56;
  float q = 0.0;
  if (uWarpAmount != 0.0) q = field(uv * cs * uWarpScale, 7, 0.1, 0.4, false, 0.0);
  vec2 fields = fieldPair(uv * cs - (q * uWarpAmount - cloudT), 8, vec2(0.7, 0.8), vec2(0.6 * cd, 0.7 * cd), cloudT);
  float f = fields.x;
  float r = fields.y;
  f = f * (r + f);
  return uCoverage + uDensity * f * r;
}

vec3 skyGradient(float t) {
  if (t <= uSkyP.x) return uSky0;
  if (t <= uSkyP.y) return mix(uSky0, uSky1, clamp((t - uSkyP.x) / max(uSkyP.y - uSkyP.x, 0.0001), 0.0, 1.0));
  return uSky1;
}

void main() {
  vec2 p = vUv;
  float aspect = uDims.x / uDims.y;
  vec2 baseA = p * vec2(aspect, 1.0);
  // Parting: shift the sampling so the clouds drift toward the top-right, ahead of the sweep.
  baseA -= vec2(aspect, -1.0) * (uPart * uPart * 0.18);
  vec2 g = applyGlobal(baseA, aspect);
  vec2 gs = applyStretch(g, aspect, uStretch);
  vec2 cloudUV = applyLayer(gs, aspect, uCloudRotation);

  float cd = clamp(uGlobalDetail, 0.4, 1.4);
  float cloudT = uEvolution;
  float cloudT2 = uEvolution * 2.0;
  float cloudT3 = uEvolution * 3.0;
  const float cs = 1.56;
  float wa = uWarpAmount;

  float q = 0.0;
  if (wa != 0.0) q = field(cloudUV * cs * uWarpScale, 7, 0.1, 0.4, false, 0.0);

  vec2 fields = fieldPair(cloudUV * cs - (q * wa - cloudT), 8, vec2(0.7, 0.8), vec2(0.6 * cd, 0.7 * cd), cloudT);
  float f = fields.x;
  float r = fields.y;
  f = f * (r + f);

  float c = field(cloudUV * cs * 2.0 - (q * wa - cloudT2), 7, 0.4, 0.6 * cd, false, cloudT2);
  float c1 = field(cloudUV * cs * 3.0 - (q * wa - cloudT3), 7, 0.4, 0.6 * cd, true, cloudT3);
  c += c1;

  float fd = uCoverage + uDensity * f * r;

  float sunRad = radians(140.0);
  vec2 sunDir = vec2(cos(sunRad), sin(sunRad));
  float dLit = cloudDensity(cloudUV + sunDir * 0.15);
  float diffuse = clamp((fd - dLit) / (uDensity * 0.15 + 0.001), 0.0, 1.0);

  vec3 sky = mix(skyGradient(p.y), uFlat, smoothstep(0.0, 0.7, uPart));
  float shading = clamp(uBrightness + uShadingVariation * c + 0.15 * diffuse, 0.0, 1.0);
  vec3 cloud = mix(uCloudShadowColor, uCloudColor, shading);

  // The sky is opaque, so Figma's alpha blend reduces to a straight mix.
  float blend = clamp(fd + c, 0.0, 1.0);
  // Clear everything behind a diagonal front moving from bottom-left (0) to top-right (1).
  float diag = (p.x + (1.0 - p.y)) * 0.5;
  float front = uPart * 1.5 - 0.3;
  blend *= smoothstep(front, front + 0.25, diag);
  vec3 col = mix(sky, cloud, blend);
  float along = uFade.z < 0.5 ? p.x : p.y;
  col = mix(col, uFadeTo, uFade.w * clamp((along - uFade.x) / max(uFade.y - uFade.x, 0.0001), 0.0, 1.0));
  outColor = vec4(col, 1.0);
}`;

function compile(gl: WebGL2RenderingContext) {
  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader compile failed');
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'program link failed');
  return program;
}

export function initCtaClouds(reduce: boolean) {
  const section = document.querySelector<HTMLElement>('.cta');
  const canvas = section?.querySelector<HTMLCanvasElement>('.cta__sky');
  // Drifts while on screen; still with reduced motion.
  // (Dark mode switches it to SKY_CTA_DARK: see darkSky.)
  if (section && canvas) initClouds(section, canvas, 'cta--sky', reduce, SKY_CTA);
}

/**
 * Runs the cloud sky in `canvas`, sized to the canvas's own box. `host` gets
 * `readyClass` once the first frame is drawn (and loses it if WebGL is lost),
 * so its CSS can keep a fallback until then.
 */
export type Clouds = {
  setPart: (amount: number) => void;
  /** Recolours the sky (light and dark mode share the clouds' shape) and, with bubbles, switches their settings. */
  setLook: (params: CloudParams, bubbles?: BlobParams) => void;
  /** Draws a frame now (when the loop isn't running), e.g. after the fade's stops have moved. */
  redraw: () => void;
};
export type SkyOptions = {
  /** Run the Moving blobs effect over the sky ("bubbles"); intensity < 1 makes them subtler than Figma. */
  bubbles?: { params: BlobParams; intensity: number };
  /**
   * Let the sky respond to the pointer while it's over `host`: how far it pans (Figma transform
   * units) and tilts (degrees) with the pointer at the section's edge. Negative values move it away
   * from the pointer, like turning your head to look across the sky. `lag` is the easing time
   * constant in seconds (higher = slower, smoother).
   */
  follow?: { x: number; y: number; angle: number; lag: number };
  /**
   * Fade the sky to white (#FEFEFE) inside the shader, before the bubbles, so they ripple across the fade as Figma's
   * frame-wide effect does. Read every frame: [start, end] as fractions along the axis, and the axis.
   */
  fade?: () => { from: number; to: number; axis: 'x' | 'y' } | null;
};
const running = new WeakMap<HTMLCanvasElement, Clouds>();

/**
 * A sky's dark mode version: the Figma dark frames' own settings where there are some (the heroes, the closing CTA),
 * otherwise the same clouds recoloured as the dark hero's (Ditto Blue into navy, coral clouds).
 */
export function darkSky(p: CloudParams): CloudParams {
  if (p === SKY_HERO) return SKY_HERO_DARK;
  if (p === SKY_CTA) return SKY_CTA_DARK;
  return { ...p, cloudColor: SKY_HERO_DARK.cloudColor, cloudShadowColor: SKY_HERO_DARK.cloudShadowColor, sky: SKY_HERO_DARK.sky };
}

/** Blobs in dark mode: inverted along their edges (faint light rings); the heroes' own settings for HERO_BUBBLES. */
export function darkBlobs(p: BlobParams): BlobParams {
  return p === HERO_BUBBLES ? HERO_BUBBLES_DARK : { ...p, mode: 'Invert' };
}

export function initClouds(
  host: HTMLElement,
  canvas: HTMLCanvasElement,
  readyClass: string,
  reduce: boolean,
  params: CloudParams = SKY_ORIGINAL,
  opts: SkyOptions = {},
): Clouds | null {
  const existing = running.get(canvas);
  if (existing) return existing; // already running (matchMedia can re-run section setup)
  // Light or dark mode (shared/colour-mode.ts): the sky starts in the page's mode and follows the switch.
  const lightLook = params;
  const lightBubbles = opts.bubbles?.params;
  if (currentMode() === 'dark') {
    params = darkSky(params);
    if (opts.bubbles) opts = { ...opts, bubbles: { ...opts.bubbles, params: darkBlobs(opts.bubbles.params) } };
  }
  const section = host;
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });
  if (!gl) return null;

  let program: WebGLProgram;
  try {
    program = compile(gl);
  } catch (err) {
    console.warn('Clouds disabled:', err);
    return null;
  }

  const p = params;
  const loc = (n: string) => gl.getUniformLocation(program, n);
  const vao = gl.createVertexArray();
  gl.useProgram(program);
  // Static uniforms, mapped exactly as Figma's render() does.
  gl.uniform3fv(loc('uCloudColor'), p.cloudColor);
  gl.uniform3fv(loc('uCloudShadowColor'), p.cloudShadowColor);
  gl.uniform3fv(loc('uSky0'), p.sky[0].color);
  gl.uniform3fv(loc('uSky1'), p.sky[1].color);
  gl.uniform2f(loc('uSkyP'), p.sky[0].at, p.sky[1].at);
  const posLoc = loc('uGlobalPos');
  const zoomLoc = loc('uGlobalZoom');
  const rotationLoc = loc('uCloudRotation');
  // Pointer follow: `aim` is where the pointer is (-0.5..0.5 across the section), `lean` eases toward it.
  const aim = { x: 0, y: 0 };
  const lean = { x: 0, y: 0 };
  const reach = opts.follow ?? { x: 0, y: 0, angle: 0, lag: 1 };
  const setTransform = (t: SkyTransform) => {
    const x = t.x + lean.x * reach.x;
    const y = t.y + lean.y * reach.y;
    gl.uniform2f(posLoc, -((x - 50) / 100), -((y - 50) / 100));
    gl.uniform1f(zoomLoc, 0.2 + (1 - t.radius / 100) * 2.8);
    gl.uniform1f(rotationLoc, -(t.angle + lean.x * reach.angle));
  };
  setTransform(p.transform);
  gl.uniform1f(loc('uGlobalDetail'), 0.5 + (p.globalDetail / 100) * 0.8);
  gl.uniform1f(loc('uCoverage'), -0.2 + (p.coverage / 100) * 1.2);
  gl.uniform1f(loc('uDensity'), 1 + (p.density / 100) * 19);
  gl.uniform1f(loc('uBrightness'), p.brightness / 100);
  gl.uniform1f(loc('uShadingVariation'), p.shadingVariation / 100);
  gl.uniform1f(loc('uWarpAmount'), (p.warpAmount / 100) * 3);
  gl.uniform1f(loc('uWarpScale'), 0.1 + (p.warpScale / 100) * 1.9);
  gl.uniform1f(loc('uStretch'), 1 + (p.stretch / 100) * 5);
  const evolutionLoc = loc('uEvolution');
  const partLoc = loc('uPart');
  gl.uniform3f(loc('uFlat'), 0, 0.6902, 1); // #00B0FF
  let part = 0;
  const dimsLoc = loc('uDims');
  const fadeLoc = loc('uFade');
  const fadeToLoc = loc('uFadeTo');
  const setFadeTo = (dark: boolean) => (dark ? gl.uniform3f(fadeToLoc, 23 / 255, 23 / 255, 23 / 255) : gl.uniform3f(fadeToLoc, 254 / 255, 254 / 255, 254 / 255));
  setFadeTo(currentMode() === 'dark');
  const baseEvolution = -5 + (p.evolution / 100) * 10;

  // With bubbles, the sky renders into a texture that the blobs pass then distorts onto the screen.
  const bubbles = opts.bubbles ? createBlobsPass(gl, opts.bubbles.params, opts.bubbles.intensity) : null;
  const skyTex = bubbles ? gl.createTexture() : null;
  const skyFbo = bubbles ? gl.createFramebuffer() : null;

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width * RENDER_SCALE));
    const h = Math.max(1, Math.round(rect.height * RENDER_SCALE));
    if (w === canvas.width && h === canvas.height) return;
    canvas.width = w;
    canvas.height = h;
    if (bubbles && skyTex && skyFbo) {
      gl.bindTexture(gl.TEXTURE_2D, skyTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, skyFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, skyTex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      bubbles.resize(w, h);
    }
  };

  const follow = !!opts.follow && !reduce;
  if (follow) {
    host.addEventListener('pointermove', (e) => {
      const r = host.getBoundingClientRect();
      aim.x = (e.clientX - r.left) / r.width - 0.5;
      aim.y = (e.clientY - r.top) / r.height - 0.5;
    });
    host.addEventListener('pointerleave', () => {
      aim.x = 0;
      aim.y = 0;
    });
  }

  const start = performance.now();
  let last = start;
  const render = (now: number) => {
    const t = reduce ? 0 : (now - start) / 1000;
    if (follow) {
      // Ease toward the pointer with a time constant, so the drift is equally smooth at any frame rate.
      const k = 1 - Math.exp(-Math.min(0.1, (now - last) / 1000) / reach.lag);
      lean.x += (aim.x - lean.x) * k;
      lean.y += (aim.y - lean.y) * k;
    }
    last = now;
    gl.bindFramebuffer(gl.FRAMEBUFFER, skyFbo);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    if (p.motion) {
      // Play the Figma timeline forward then back, so the loop never jumps.
      const { duration: d, speed, amount, transform: tTrack, evolution: eTrack } = p.motion;
      const cycle = (t * speed) % (2 * d);
      const time = cycle < d ? cycle : 2 * d - cycle;
      // Scale each value's distance from the first keyframe by `amount`.
      const moved = lerpTransform(tTrack[0].v, sampleTrack(tTrack, time, lerpTransform), amount);
      if (p.motion.anchor === 'base') {
        const k0 = tTrack[0].v;
        setTransform({
          x: p.transform.x + moved.x - k0.x,
          y: p.transform.y + moved.y - k0.y,
          radius: p.transform.radius + moved.radius - k0.radius,
          angle: p.transform.angle + moved.angle - k0.angle,
        });
      } else {
        setTransform(moved);
      }
      gl.uniform1f(evolutionLoc, -5 + (lerp(eTrack[0].v, sampleTrack(eTrack, time, lerp), amount) / 100) * 10);
    } else if (p.drift) {
      setTransform({ ...p.transform, x: p.transform.x + t * p.drift.x });
      gl.uniform1f(evolutionLoc, baseEvolution + t * p.drift.evolution);
    } else {
      gl.uniform1f(evolutionLoc, baseEvolution + t * DRIFT);
    }
    gl.uniform2f(dimsLoc, canvas.width, canvas.height);
    const fade = opts.fade?.();
    gl.uniform4f(fadeLoc, fade?.from ?? 0, fade?.to ?? 1, fade?.axis === 'y' ? 1 : 0, fade ? 1 : 0);
    gl.uniform1f(partLoc, part);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (bubbles && skyTex) bubbles.draw(skyTex, now, reduce);
  };

  // Animate only while the section is on screen.
  let raf = 0;
  let visible = false;
  const loop = (now: number) => {
    // Held still under the entry cover (see cover.ts); it resumes as the cover lifts.
    if (covered(kick)) return void (raf = 0);
    render(now);
    raf = visible && !reduce ? requestAnimationFrame(loop) : 0;
  };
  const kick = () => {
    if (!raf) raf = requestAnimationFrame(loop);
  };

  new ResizeObserver(() => {
    // Resizing clears the canvas, so redraw straight away rather than flash blank for a frame.
    resize();
    render(performance.now());
    kick();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) kick();
  }).observe(canvas);

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    section.classList.remove(readyClass);
  });

  resize();
  render(performance.now());
  section.classList.add(readyClass);

  const clouds: Clouds = {
    setPart(amount) {
      if (amount === part) return;
      part = amount;
      // The draw loop picks this up while animating; draw now when it isn't running.
      if (!raf) render(performance.now());
    },
    setLook(next, bubbleParams) {
      gl.useProgram(program);
      gl.uniform3fv(loc('uCloudColor'), next.cloudColor);
      gl.uniform3fv(loc('uCloudShadowColor'), next.cloudShadowColor);
      gl.uniform3fv(loc('uSky0'), next.sky[0].color);
      gl.uniform3fv(loc('uSky1'), next.sky[1].color);
      gl.uniform2f(loc('uSkyP'), next.sky[0].at, next.sky[1].at);
      if (bubbleParams) bubbles?.setParams(bubbleParams);
      if (!raf) render(performance.now());
    },
    redraw() {
      if (!raf) render(performance.now());
    },
  };
  running.set(canvas, clouds);
  onModeChange((mode) => {
    gl.useProgram(program);
    setFadeTo(mode === 'dark');
    if (mode === 'dark') clouds.setLook(darkSky(lightLook), lightBubbles && darkBlobs(lightBubbles));
    else clouds.setLook(lightLook, lightBubbles);
  });
  return clouds;
}
