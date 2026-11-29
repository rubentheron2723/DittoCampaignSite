import { gsap, q, SplitText } from './gsap';
import { onModeChange } from '../shared/colour-mode';
import { enter } from '../shared/motion';
import { createPaperCards, type CardPose } from '../shared/paper-cards';
import { ai } from '../content/home';
import { loadCanvasFont } from '../shared/canvas-font';

/**
 * "Practical AI that recruiters can trust", on the home page after Source / Engage / Place.
 *
 * The three capability cards are paper sheets in WebGL (see paper-cards.ts),
 * after the stat cards on tibdigital.com. The stage pins and, as you scroll,
 * the cards fly up from below the fold, curling and flipping over (their
 * printed faces show through mirrored from behind), then settle in a loose row
 * under the headline and keep floating gently.
 *
 * Without WebGL, or with reduced motion, the plain HTML cards show instead.
 */

const FACE_W = 1200;
const FACE_H = 782;
/** Faces are drawn at 2.6× a 460 × 300 card: the Figma card's type on a slightly smaller card, so it reads larger. */
const K = FACE_W / 460;
const ACCENT = 1; // the blue card

/** DM Sans: ascender 0.992em, descender 0.31em. Baseline offset of a line box of height `lh` for a `size` font. */
const baseline = (size: number, lh: number) => (lh - size * 1.302) / 2 + size * 0.992;

/** The blue card's gradient stops (position 0–1, colour): a soft light band near the top right, eased both ways. */
export const ACCENT_STOPS: [number, string][] = [
  [0, '#1a7cf5'],
  [0.12, '#0b98fb'],
  [0.24, '#03a9fe'],
  [0.38, '#0b98fb'],
  [0.58, '#1583f6'],
  [0.8, '#1b74f4'],
  [1, '#1e6ef3'],
];

/** Draws one card face (2D canvas → WebGL texture), set as in the Figma section (node 2364:692). */
/** A colour token's current value (light or dark mode). */
const token = (name: string, fallback: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

/**
 * Draws a card face. `c` is reused when redrawing (once the canvas font has loaded); `family` is that font, DM Sans at
 * the site's optical size, so the faces carry the same type as the HTML cards (.aicard in home.css).
 */
function drawFace(index: number, title: string, copy: string, family = "'DM Sans', sans-serif", c = document.createElement('canvas')) {
  c.width = FACE_W;
  c.height = FACE_H;
  const ctx = c.getContext('2d')!;
  const accent = index === ACCENT;
  ctx.beginPath();
  ctx.roundRect(0, 0, FACE_W, FACE_H, 24 * K);
  if (accent) {
    // Figma's angle and colours (linear-gradient 246.83deg, #1E6EF3 / #00B0FF), laid out as CSS does. Figma jumps
    // from deep to light blue within 5% of the card, which reads as a hard band; here the light peaks near the
    // top right and eases out over the whole card instead. Keep in step with .aicard:nth-child(2) in home.css.
    const ang = (246.83 * Math.PI) / 180;
    const dx = Math.sin(ang);
    const dy = -Math.cos(ang);
    const half = (Math.abs(FACE_W * dx) + Math.abs(FACE_H * dy)) / 2;
    const g = ctx.createLinearGradient(FACE_W / 2 - dx * half, FACE_H / 2 - dy * half, FACE_W / 2 + dx * half, FACE_H / 2 + dy * half);
    ACCENT_STOPS.forEach(([at, colour]) => g.addColorStop(at, colour));
    ctx.fillStyle = g;
  } else {
    // The card and its type from the colour tokens (white and Ink; in dark mode #2E2E2E and white).
    ctx.fillStyle = token('--color-card', '#ffffff');
  }
  ctx.fill();

  const ink = accent ? '#ffffff' : token('--color-text', '#171717');
  const pad = 40 * K;
  const spacing = (em: number, size: number) => {
    if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${em * size}px`;
  };
  ctx.textBaseline = 'alphabetic';

  // Big index, top left: 84/88 bold.
  const num = 84 * K;
  ctx.fillStyle = accent ? '#ffffff' : '#00b0ff';
  ctx.font = `700 ${num}px ${family}`;
  spacing(-0.04, num);
  ctx.fillText(String(index + 1).padStart(2, '0'), pad, pad + baseline(num, 88 * K));

  // Title (24/28 bold) and copy (20/24 regular), 20 apart, set against the bottom padding.
  const greedy = (text: string, maxW: number) => {
    const lines: string[] = [];
    let line = '';
    for (const w of text.split(' ')) {
      const next = line ? `${line} ${w}` : w;
      if (ctx.measureText(next).width > maxW && line) {
        lines.push(line);
        line = w;
      } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  };
  // Balanced, as text-wrap: balance: the narrowest measure that still takes as few lines, so no line is left short.
  const wrap = (text: string, maxW: number) => {
    const n = greedy(text, maxW).length;
    if (n < 2) return greedy(text, maxW);
    let lo = maxW / 2;
    let hi = maxW;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      if (greedy(text, mid).length > n) lo = mid;
      else hi = mid;
    }
    return greedy(text, hi);
  };
  const maxW = FACE_W - pad * 2;
  const tSize = 24 * K;
  const tLh = 28 * K;
  const cSize = 20 * K;
  const cLh = 24 * K;
  ctx.font = `400 ${cSize}px ${family}`;
  spacing(-0.04, cSize);
  const copyLines = wrap(copy, maxW);
  const copyTop = FACE_H - pad - copyLines.length * cLh;
  ctx.fillStyle = ink;
  copyLines.forEach((l, i) => ctx.fillText(l, pad, copyTop + i * cLh + baseline(cSize, cLh)));
  ctx.font = `700 ${tSize}px ${family}`;
  spacing(-0.04, tSize);
  const titleLines = wrap(title, maxW);
  const titleTop = copyTop - 20 * K - titleLines.length * tLh;
  titleLines.forEach((l, i) => ctx.fillText(l, pad, titleTop + i * tLh + baseline(tSize, tLh)));
  return c;
}

/**
 * Lays the resting cards out in the space under the headline and copy, so they never cover them.
 * Measures in CSS pixels and converts to world units (the screen is 2 units tall at z = 0, y up).
 * Wide screens: a row centred on the screen, 100 px under the copy, cards 16 px apart on a 1440 frame and up to
 * 500 px wide; narrower so the row fits between the page margins (the headline's), or if the screen is too short.
 * Narrow screens: a fanned stack, each card nearer than the last so they never cut into each other.
 */
function layout(canvas: HTMLCanvasElement, head: HTMLElement, foot: HTMLElement | null) {
  const box = canvas.getBoundingClientRect();
  const W = Math.max(1, box.width);
  const H = Math.max(1, box.height);
  const aspect = W / H;
  const toX = (px: number) => ((px - W / 2) * 2) / H;
  const toY = (px: number) => 1 - (2 * px) / H;
  const unit = (px: number) => (2 * px) / H;
  const hr = head.getBoundingClientRect();
  // On phones the copy can run a little past the head's own box, so measure its lowest line there.
  const hb =
    aspect >= 1.1 ? hr : { left: hr.left, bottom: Math.max(hr.bottom, ...Array.from(head.children, (c) => c.getBoundingClientRect().bottom)) };
  const ratio = FACE_H / FACE_W;
  // Room for "See every feature" at the stage's foot, with a gap above it.
  const fr = foot?.getBoundingClientRect();
  const bottomPad = fr && fr.height ? box.bottom - fr.top + Math.max(16, H * 0.02) : Math.max(32, H * 0.06);

  if (aspect >= 1.1) {
    const s = W / 1440;
    const top = hb.bottom - box.top + Math.min(64, Math.max(32, 64 * s));
    const gap = 16 * s;
    const margin = hb.left - box.left;
    // Tilts and bends make a card read a little taller than its face.
    const cw = Math.min(480 * s, (W - 2 * margin - 2 * gap) / 3, (H - bottomPad - top) / (ratio * 1.04));
    const ch = cw * ratio;
    // Centred: the middle card sits on the screen's centre line.
    const left = (W - (3 * cw + 2 * gap)) / 2;
    const y = toY(top + ch / 2);
    const tilt = [
      { ry: 5, rz: 1, bend: 0.18, curl: 0.12 },
      { ry: -2, rz: -0.6, bend: 0.14, curl: 0.1 },
      { ry: -6, rz: -1.2, bend: 0.2, curl: 0.14 },
    ];
    const poses: Partial<CardPose>[] = tilt.map((t, i) => ({ x: toX(left + cw / 2 + i * (cw + gap)), y, z: 0, rx: -4, ...t, shadow: 1 }));
    return { size: { w: unit(cw), h: unit(ch) }, poses, slots: null };
  }
  // Narrow: a deck under the copy, as wide as the margins allow (or as tall as the space allows).
  // The front card is fully shown; the two behind peek out above it. Scrolling then lifts the
  // front card away and the next moves forward, so every card is read whole (see initAI).
  const peek = Math.max(8, Math.min(14, H * 0.016));
  const top = hb.bottom - box.top + Math.max(24, H * 0.03);
  const margin = Math.max(16, hb.left - box.left);
  // Bends and tilts make a card read a little taller than its face.
  const cw = Math.max(120, Math.min(W - margin * 2, (H - bottomPad - top - peek * 2) / (ratio * 1.08)));
  const ch = cw * ratio;
  const slot = (n: number): Partial<CardPose> => ({
    x: 0,
    y: toY(top + (2 - n) * peek + ch / 2),
    z: 0.12 - n * 0.06,
    rx: -4,
    ry: [0, 3, -3][n],
    rz: [0, -1.6, 1.8][n],
    bend: 0.12,
    curl: 0.08,
    shadow: 1,
  });
  const slots = [slot(0), slot(1), slot(2)];
  return { size: { w: unit(cw), h: unit(ch) }, poses: slots, slots };
}

/**
 * Narrow screens: a card leaving the deck is swiped off to the side, turning and curling as it
 * goes, level with the deck so it never passes over the copy. `front` is the deck's front slot.
 */
const exitPose = (i: number, front: Partial<CardPose>): Partial<CardPose> => {
  const side = i === 0 ? -1 : 1;
  return { ...front, x: side * 1.7, y: (front.y ?? 0) + 0.06, z: 0.3, ry: side * -28, rz: side * 12, bend: 0.45, curl: 0.35, shadow: 0 };
};

/** Where each card starts: far below and behind, tumbling, curled tight, back-side up. */
const startPose = (i: number): Partial<CardPose> => ({
  x: (i - 1) * 0.7,
  y: -2.6,
  z: -2.2 - i * 0.4,
  rx: -75,
  ry: 200 - i * 50,
  rz: (i - 1) * 35,
  bend: 2.4,
  curl: 1.6,
  alpha: 1,
  shadow: 0,
});

/** Mid-flight: rushing past nearer the camera, mid-flip and edge-on. */
const midPose = (i: number): Partial<CardPose> => ({
  x: (1 - i) * 0.35,
  y: -0.55 + i * 0.05,
  z: 0.9 - i * 0.15,
  rx: 18,
  ry: 95 - i * 15,
  rz: (1 - i) * 14,
  bend: 1.1,
  curl: 0.8,
  shadow: 0,
});

export function initAI(animate: boolean) {
  const section = q('.ai')!;
  const stage = q('.ai__stage', section)!;
  const canvas = q<HTMLCanvasElement>('.ai__canvas', section)!;

  if (animate) {
    const split = SplitText.create('.ai__title', { type: 'lines,words', mask: 'lines', linesClass: 'split-line' });
    gsap.from(split.words, {
      yPercent: 110,
      autoAlpha: 0,
      duration: 1,
      ease: 'expo.out',
      stagger: 0.05,
      scrollTrigger: enter(section, 'top 70%'),
    });
    gsap.from('.ai__desc', {
      y: 24,
      autoAlpha: 0,
      stagger: 0.1,
      scrollTrigger: enter(section, 'top 65%'),
    });
  }

  if (!animate) return () => {};

  const faces = ai.cards.map((c, i) => drawFace(i, c.title, c.copy));
  // Show the canvas first so the renderer measures its real size.
  section.classList.add('ai--3d');
  const head = q('.ai__head', section)!;
  const foot = q('.ai__foot', section);
  const cards = createPaperCards(canvas, faces, () => layout(canvas, head, foot).size);
  if (!cards) {
    section.classList.remove('ai--3d');
    return () => {};
  }
  if (import.meta.env.DEV) (window as unknown as { __aiCards: typeof cards }).__aiCards = cards; // for checking frames in dev
  // Drawn first in the page's DM Sans so the cards are never blank; redrawn in DM Sans at the site's optical size (16)
  // once it has loaded, so the faces match the design system's type instead of the variable font's display cut.
  let faceFamily: string | undefined;
  loadCanvasFont().then((family) => {
    if (!family.startsWith("'DM Sans Canvas'")) return;
    faceFamily = family;
    ai.cards.forEach((c, i) => drawFace(i, c.title, c.copy, family, faces[i]));
    cards.refreshFaces();
  });
  // Light or dark mode: the faces drawn again in the new card colours.
  onModeChange(() => {
    ai.cards.forEach((c, i) => drawFace(i, c.title, c.copy, faceFamily, faces[i]));
    cards.refreshFaces();
  });

  // Pose values are functions, re-read on refresh, so the cards always fit under the copy.
  const KEYS = ['x', 'y', 'z', 'rx', 'ry', 'rz', 'bend', 'curl', 'shadow'] as const;
  const live = (pick: (l: ReturnType<typeof layout>) => Partial<CardPose>) =>
    Object.fromEntries(
      KEYS.map((k) => [
        k,
        () => {
          const l = layout(canvas, head, foot);
          Object.assign(cards.size, l.size);
          return pick(l)[k] ?? 0;
        },
      ]),
    );

  // Same split as layout(): wide screens get the row, narrow ones the deck.
  const mm = gsap.matchMedia();
  mm.add({ wide: '(min-aspect-ratio: 11/10)', narrow: '(max-aspect-ratio: 10999/10000)' }, (ctx) => {
    const { narrow } = ctx.conditions as { narrow: boolean };
    cards.poses.forEach((p, i) => Object.assign(p, startPose(i)));

    // Narrow: after landing, two more steps, each lifting the front card off the deck.
    const STEP = 0.5;
    const steps = narrow ? cards.poses.length - 1 : 0;
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: stage,
        start: 'top top',
        // Phones and portrait tablets step through the deck one card at a time: 2.2 screens, not 3.
        end: narrow ? '+=220%' : '+=180%',
        pin: true,
        scrub: 1.2,
        invalidateOnRefresh: true,
        // Measure this pin before the triggers that use the whole section (nav theme, reveals) measure it.
        refreshPriority: 1,
      },
    });
    cards.poses.forEach((p, i) => {
      const at = i * 0.12;
      tl.to(p, { ...midPose(i), duration: 0.4, ease: 'power1.in' }, at).to(p, { ...live((l) => l.poses[i]), duration: 0.45, ease: 'power3.out' }, at + 0.4);
    });
    const landed = 0.97;
    for (let k = 0; k < steps; k++) {
      const at = landed + 0.15 + k * STEP;
      tl.to(cards.poses[k], { ...live((l) => exitPose(k, l.slots?.[0] ?? l.poses[k])), duration: STEP * 0.8, ease: 'power2.in' }, at);
      // The cards behind move up one place in the deck.
      for (let j = k + 1; j < cards.poses.length; j++) {
        const to = j - k - 1;
        tl.to(cards.poses[j], { ...live((l) => l.slots?.[to] ?? l.poses[j]), duration: STEP * 0.7, ease: 'power2.inOut' }, at + STEP * 0.25);
      }
    }
    // A short hold before the pin releases.
    tl.to({}, { duration: 0.12 }, steps ? landed + 0.15 + steps * STEP : 0.85);
  });

  return () => {
    section.classList.remove('ai--3d');
  };
}
