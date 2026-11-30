import { gsap, prefersReducedMotion, q, qa, ScrollSmoother, ScrollTrigger } from '../animations/gsap';
import { initMagnetic, initTilt } from '../animations/magnetic';
import type { PageId } from '../content/shared';
import { renderChrome } from './chrome';
import { hideCurtain } from './curtain';
import { hideIntro, playCloudIntro } from './intro';
import { initFooterBlobs, type BlobParams } from './footer-blobs';
import { initBlobBackdrop } from './blob-backdrop';
import { applySavedMode, initModeToggle, onModeChange } from './colour-mode';
import { HERO_BUBBLES, initCtaClouds } from './cta-clouds';
import { initFooterWave } from './wave';
import { initTypePreview } from './type-overrides';
import { initNavFooterMark } from './nav-footer-mark';
import { flagPageTransition, playPageTransition, takePageTransition } from './page-transition';
import { hidePage, liftCover, markBooted, markCoverGone } from './cover';
import { initScrollCue } from './scroll-cue';

export type BootContext = {
  reduce: boolean;
  smoother: ScrollSmoother | null;
  /** Resolves when the curtain has lifted enough for entrance animations to start. */
  revealed: Promise<void>;
};

type Options = {
  page: PageId;
  /** Builds the page's main markup. Runs after the chrome is rendered. */
  render: () => void;
  /** Wires up the page's animations. Runs after fonts are ready and the smoother exists. */
  init: (ctx: BootContext) => void;
};

export async function boot({ page, render, init }: Options) {
  const reduce = prefersReducedMotion();

  // Always start from the top on load/reload. The browser (and ScrollTrigger) would otherwise
  // restore the old scroll position before the pinned sections add their scroll length, landing
  // somewhere between sections, while the intro curtain assumes the top of the page.
  // Links to a #section still go there: the browser handles those, not restoration.
  ScrollTrigger.clearScrollMemory('manual');
  if (!window.location.hash) window.scrollTo(0, 0);
  // Light or dark mode: the reader's choice goes on before anything renders, so the page never flashes the other one.
  applySavedMode();
  initTypePreview();
  renderChrome(page);
  render();

  // Curtain first, so the page never flashes unstyled content. The landing intro plays once per visit (the tab's
  // session): on its first page. Everything after that (a link, back or forward, a reload) gets the shorter page
  // transition instead.
  const moved = takePageTransition() || cameBackOrForward() || introSeen();
  if (!moved && !reduce) markIntroSeen();
  // A page the browser prepared in the background (prerendered on hovering a link, see the pages' speculation rules) is
  // set up as usual, but its cover only plays, and its failsafes only start, once it is actually shown.
  const prerendering = (document as Document & { prerendering?: boolean }).prerendering;
  const shown = prerendering
    ? new Promise<void>((r) => document.addEventListener('prerenderingchange', () => r(), { once: true }))
    : Promise.resolve();
  const cover = shown.then(() =>
    reduce ? (hideCurtain(), hideIntro()) : moved ? playPageTransition(page) : playCloudIntro(),
  );
  // Failsafe: the cover must never stay up. If the animation stalls or throws (a blocked image, a lost WebGL context,
  // a browser shield), the page is shown anyway after a little longer than the animation would take.
  // (The transition takes 0.8 s once it starts, after up to 0.6 s for its clouds and 0.25 s of the page's set-up; the
  // landing intro about 4 s after waiting up to 4 s for its clouds.)
  const limit = moved ? 2500 : 9000;
  const revealed = Promise.race([
    cover.catch((err) => console.warn('Entry animation failed:', err)),
    shown.then(() => new Promise<void>((r) => window.setTimeout(r, limit))),
  ]);
  if (!reduce) shown.then(() => liftCoverIfStuck(limit + 500));
  // The page's animated backgrounds start as the cover lifts, not underneath it (cover.ts).
  revealed.then(liftCover);
  // And fully gone once its animation is over. They mark it themselves; this is only the backstop, well past their end
  // (the transition's motion runs 0.8 s, the landing intro's fade 0.5 s after the reveal) so slow frames, which stretch
  // an animation, don't bring set-up work back into it.
  revealed.then(() => window.setTimeout(markCoverGone, 2500));
  // The intro's white cover is up (or, with reduced motion, the page itself): the body can take its own colour.
  document.documentElement.classList.remove('booting');

  await document.fonts.ready;

  let smoother: ScrollSmoother | null = null;
  // Touch-only devices (phones, tablets without a pointer) scroll natively, with the browser's own momentum: no smoothing
  // layer. Smoothing touch on top of iOS's scroll (lightly, then on the JS thread to stop its toolbar resizing the
  // screen under it) was the root of the jitter, the black gaps and the hairlines; native scroll has none of them.
  // Desktop, and hybrids with a mouse, keep the smooth scroll.
  const native = ScrollTrigger.isTouch === 1;
  document.documentElement.classList.toggle('smooth', !reduce && !native);
  if (!reduce && !native) {
    smoother = ScrollSmoother.create({
      wrapper: '#smooth-wrapper',
      content: '#smooth-content',
      smooth: 1.1,
      effects: true,
      smoothTouch: 0.1,
      normalizeScroll: false,
    });
    smoother.paused(true);
    revealed.then(() => smoother!.paused(false));
  } else if (!reduce) {
    // Native: held still under the entry cover, as the smoother is.
    const root = document.documentElement;
    root.style.overflow = 'hidden';
    revealed.then(() => (root.style.overflow = ''));
  }
  // Keyboard focus landing off screen (tabbing down a page): the smoother glides there, rather than the browser
  // jumping its own scroll underneath it. Content still waiting to fade in then plays as it comes into view.
  if (smoother) {
    const content = q('#smooth-content')!;
    document.addEventListener('focusin', (e) => {
      const el = e.target;
      if (!(el instanceof HTMLElement) || !content.contains(el) || !el.matches(':focus-visible')) return;
      const r = el.getBoundingClientRect();
      const nav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 72;
      if (r.top < nav || r.bottom > window.innerHeight) smoother!.scrollTo(el, true, 'center center');
    });
  }

  const ctx: BootContext = { reduce, smoother, revealed };
  init(ctx);

  initMenu(ctx);
  initLinks(ctx);
  initMagnetic();
  initTilt();
  blendCtaIntoPrevious();
  initCtaClouds(reduce);
  initFooterBlobs(reduce);
  initFooterWave();
  // "Keep scrolling." while a section holds the page (only where those sections exist, i.e. with motion on).
  if (!reduce) initScrollCue();
  // Nav theming last: its triggers depend on pinned sections' final positions.
  initNavTheme(!reduce);
  // The footer's Light / Dark switch; the CTA re-blends into whatever colour the section above it takes.
  initModeToggle();
  onModeChange(() => blendCtaIntoPrevious());
  ScrollTrigger.refresh();
  markBooted();
  goToHashUnderCover(ctx);
  return ctx;
}

/**
 * Arriving on a link to a #section (Home's "See every feature" → /product#features): the browser scrolls there before
 * the pinned sections add their scroll length, so it lands short. Go there again after every layout pass while the
 * entry cover is up, and once more as it lifts.
 */
function goToHashUnderCover(ctx: BootContext) {
  const hash = window.location.hash;
  if (hash.length < 2) return;
  let target: Element | null = null;
  try { target = document.querySelector(hash); } catch { return; }
  if (!target) return;
  // Scrolling can itself set off a refresh: never from inside one.
  let busy = false;
  const go = () => {
    if (busy) return;
    busy = true;
    try {
      if (ctx.smoother) ctx.smoother.scrollTo(target, false, 'top 0px');
      else window.scrollTo(0, target!.getBoundingClientRect().top + window.scrollY);
    } finally {
      busy = false;
    }
  };
  const onRefresh = () => window.requestAnimationFrame(go);
  go();
  ScrollTrigger.addEventListener('refresh', onRefresh);
  ctx.revealed.then(() => {
    ScrollTrigger.removeEventListener('refresh', onRefresh);
    go();
  });
}

/** Hides the entry cover if it's still up a beat after the animation should have finished with it. */
function liftCoverIfStuck(after: number) {
  window.setTimeout(() => {
    const intro = q('#intro');
    if (!intro || getComputedStyle(intro).display === 'none') return;
    // Plain timers and a CSS fade, not GSAP: if the animation stalled because frames aren't running, a tween would
    // stall with it.
    gsap.killTweensOf(intro);
    intro.style.transition = 'opacity 0.4s ease';
    intro.style.opacity = '0';
    window.setTimeout(() => {
      hideIntro();
      intro.style.transition = '';
    }, 450);
  }, after);
}

/** True when this load came from the browser's back or forward buttons. */
function cameBackOrForward() {
  const entry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  return entry?.type === 'back_forward';
}

// Back or forward to a page the browser kept in its back/forward cache: it comes back exactly as it was left, under the
// white cover it faded to on the way out, so uncover it with the page transition (or just lift the cover).
window.addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  takePageTransition(); // a flag from leaving this page belongs to the page we left for
  const page = document.body.dataset.page as PageId | undefined;
  if (prefersReducedMotion() || !page) hideIntro();
  else playPageTransition(page);
});

/* ---------- CTA join ---------- */
/** Re-blends the CTA into the section above it, after that section's colour changes (light and dark mode). */
export const refreshCtaJoin = () => blendCtaIntoPrevious();

/**
 * Removes the edge between the closing CTA and the section above it.
 * - Light sections: the section's own background now ends in the CTA's top
 *   white (#FEFEFE), so it flows straight into the Figma white haze.
 * - Dark sections: the CTA's top fade starts in the section's navy and fades
 *   straight into the sky (and the nav keeps its dark style there).
 */
function blendCtaIntoPrevious() {
  const cta = q('.cta');
  const prev = cta?.previousElementSibling as HTMLElement | null;
  if (!cta || !prev) return;
  // Measured afresh (a page switching between light and dark mode calls this again): undo the last blend first.
  prev.style.backgroundImage = '';
  cta.classList.remove('cta--from-dark');
  cta.style.removeProperty('--cta-from');
  cta.dataset.theme = 'light';
  const style = getComputedStyle(prev);
  // The last colour of a background gradient is the colour at the bottom edge.
  const colours = style.backgroundImage.match(/rgba?\([^)]*\)/g);
  const colour = colours?.[colours.length - 1] ?? style.backgroundColor;
  const [r, g, b, a = 1] = (colour.match(/[\d.]+/g) ?? []).map(Number);
  if (r === undefined || a === 0) return;
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (luminance < 0.5) {
    cta.style.setProperty('--cta-from', `rgb(${r}, ${g}, ${b})`);
    cta.classList.add('cta--from-dark');
    cta.dataset.theme = 'dark';
    return;
  }
  // Swap the gradient's last stop (or the flat colour) for the CTA's white.
  const white = 'rgb(254, 254, 254)';
  if (colours?.length) {
    const img = style.backgroundImage;
    const at = img.lastIndexOf(colours[colours.length - 1]);
    prev.style.backgroundImage = img.slice(0, at) + white + img.slice(at + colours[colours.length - 1].length);
  } else {
    prev.style.backgroundImage = `linear-gradient(${colour}, ${white})`;
  }
}

/* ---------- Nav theming ---------- */
function initNavTheme(animate: boolean) {
  const nav = q('#nav')!;
  ScrollTrigger.create({ start: 'top -60', end: 'max', onToggle: (self) => nav.classList.toggle('nav--solid', self.isActive) });

  // Out of the way while reading: the nav slides up as you scroll down and comes back as soon as you scroll up.
  // Always shown near the top of the page and while the menu is open. A few pixels of slack stop it flickering.
  // Phones and tablets keep it: their nav is just the logo, "Book a demo" and the menu button, and folding it (the
  // frosted glass first) left those floating over the text. There it stays, on its glass, once the page has scrolled.
  const SHOW_ABOVE = 120;
  const SLACK = 6;
  const phone = window.matchMedia('(max-width: 900px)');
  phone.addEventListener('change', () => phone.matches && nav.classList.remove('nav--away'));
  let lastY = 0;
  ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate: (self) => {
      const y = self.scroll();
      if (phone.matches || y < SHOW_ABOVE || document.body.classList.contains('menu-open')) nav.classList.remove('nav--away');
      else if (y - lastY > SLACK) nav.classList.add('nav--away');
      else if (lastY - y > SLACK) nav.classList.remove('nav--away');
      else return; // within the slack: keep the reference point until the move is clear
      lastY = y;
    },
  });

  const lightSections = qa('[data-theme="light"]');
  // Declared before creating triggers: one can fire onToggle immediately (e.g. reloading mid-page).
  let triggers: ScrollTrigger[] = [];
  let fades: ScrollTrigger[] = [];
  // The hero's foot fades into the page (#FEFEFE, or #171717 in dark mode), so once the nav is over that fade it takes
  // the section look rather than the hero's: in light mode the white logo and menu button otherwise sat on the white
  // fade (all but invisible) until the next section arrived; in dark mode the white "Book a demo" sat over the dark one.
  const sync = () => nav.classList.toggle('nav--on-light', triggers.some((t) => t.isActive) || fades.some((t) => t.isActive));
  triggers = lightSections.map((s) => ScrollTrigger.create({ trigger: s, start: 'top 40px', end: 'bottom 40px', onToggle: sync }));
  const hero = q('main > [data-theme="dark"]:first-child');
  if (hero) fades = [ScrollTrigger.create({ trigger: hero, start: () => `bottom-=${hero.offsetHeight * 0.2} 40px`, end: 'bottom 40px', invalidateOnRefresh: true, onToggle: sync })];
  onModeChange(sync);
  // Initial state (before any scroll event).
  sync();

  // Get out of the way once the footer is (nearly) fully in view. If the footer is taller than the
  // space below the nav, hide it as soon as the footer reaches the nav instead.
  // With motion, the logomark flies down into the footer's instead (nav-footer-mark.ts).
  const footer = q('.footer');
  if (footer && !(animate && initNavFooterMark())) {
    ScrollTrigger.create({
      trigger: footer,
      start: () => (footer.offsetHeight > window.innerHeight - nav.offsetHeight ? `top ${nav.offsetHeight}px` : 'bottom-=40px bottom'),
      invalidateOnRefresh: true,
      // Enter/leave-back only: the trigger "leaves" at the very end of the page, where the nav must stay hidden.
      onEnter: () => nav.classList.add('nav--hidden'),
      onLeaveBack: () => nav.classList.remove('nav--hidden'),
    });
  }
}

/* ---------- Links: hash scroll + page transitions ---------- */
function initLinks(ctx: BootContext) {
  // Fetch a page as soon as a link to it is pointed at or focused, so it's ready by the time it's clicked.
  const fetched = new Set<string>([window.location.pathname]);
  const prefetch = (e: Event) => {
    const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href]');
    if (!a || a.target === '_blank') return;
    const url = new URL(a.href, window.location.href);
    if (url.origin !== window.location.origin || fetched.has(url.pathname)) return;
    fetched.add(url.pathname);
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.href = url.pathname;
    document.head.appendChild(link);
  };
  document.addEventListener('pointerover', prefetch, { passive: true });
  document.addEventListener('focusin', prefetch);
  document.addEventListener('touchstart', prefetch, { passive: true });

  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href]');
    if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const url = new URL(a.href, window.location.href);
    if (url.origin !== window.location.origin) return;

    const samePage = url.pathname.replace(/\.html$/, '') === window.location.pathname.replace(/\.html$/, '');
    if (samePage && url.hash) {
      const target = document.querySelector(url.hash);
      if (!target) return;
      e.preventDefault();
      closeMenu();
      if (ctx.smoother) ctx.smoother.scrollTo(target, true, 'top 0px');
      else target.scrollIntoView({ behavior: ctx.reduce ? 'auto' : 'smooth' });
      return;
    }
    if (samePage && !url.hash) {
      e.preventDefault();
      closeMenu();
      ctx.smoother ? ctx.smoother.scrollTo(0, true) : window.scrollTo({ top: 0, behavior: ctx.reduce ? 'auto' : 'smooth' });
      return;
    }
    if (ctx.reduce) return; // plain navigation
    // The browser goes there itself: usually to a page it has already prepared on hover (speculation rules), which
    // shows at once with its cover up and plays the sweep straight away.
    flagPageTransition();
  });
}

/* ---------- Landing intro, once per visit ---------- */
const INTRO_KEY = 'ditto:intro-seen';
/** Whether this tab's visit has already played the landing intro. */
function introSeen() {
  try {
    return sessionStorage.getItem(INTRO_KEY) === '1';
  } catch {
    return false; // Storage blocked: play it.
  }
}
function markIntroSeen() {
  try {
    sessionStorage.setItem(INTRO_KEY, '1');
  } catch {
    /* Storage blocked: it plays again next time, as before. */
  }
}

/* ---------- Mobile menu ---------- */
let menuTl: gsap.core.Timeline | null = null;
let menuOpen = false;

/** The menu's Moving blobs: the hero's, with Figma's threshold for this frame (27.5). */
const MENU_BLOBS: BlobParams = { ...HERO_BUBBLES, threshold: 27.5 };

let menuReduce = false;

function initMenu(ctx: BootContext) {
  menuReduce = ctx.reduce;
  const toggle = q<HTMLButtonElement>('#menu-toggle')!;
  const menu = q('#menu')!;
  const links = qa('.menu__links a', menu);
  const foot = q('.menu__foot', menu)!;

  // Closed, it's out of the layout (display: none), so its blobs stop drawing; they start on the first opening.
  gsap.set(menu, { autoAlpha: 0, display: 'none' });
  menuTl = gsap
    .timeline({ paused: true, defaults: { ease: 'expo.out' } })
    .set(menu, { autoAlpha: 1, display: 'flex' })
    .fromTo('.menu__bg', { clipPath: 'circle(0% at calc(100% - 40px) 36px)' }, { clipPath: 'circle(150% at calc(100% - 40px) 36px)', duration: 0.9, ease: 'expo.inOut' }, 0)
    // Each link's letters rise into their mask in turn, one link after the next.
    .from(qa('.menu__char', menu), { yPercent: 115, duration: 0.8, stagger: 0.014 }, 0.3)
    .from(foot, { y: 20, autoAlpha: 0, duration: 0.6 }, 0.55);
  // Fully closed: out of the layout again, so the blobs' canvas stops drawing (they only draw while on screen).
  menuTl.eventCallback('onReverseComplete', () => gsap.set(menu, { display: 'none' }));
  if (ctx.reduce) menuTl.duration(0.01);

  // Hover wave (pointer devices): plays through once, even if the pointer leaves mid-way.
  links.forEach((link) => {
    const last = qa<HTMLElement>('.menu__char', link).at(-1);
    if (!last || ctx.reduce) return;
    link.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && link.classList.add('is-waving'));
    last.addEventListener('animationend', () => link.classList.remove('is-waving'));
  });

  menuSmoother = ctx.smoother;
  toggle.addEventListener('click', () => (menuOpen ? closeMenu() : openMenu()));
  window.addEventListener('keydown', (e) => e.key === 'Escape' && closeMenu());
  // Widened past the phone layout (the menu is hidden there): close it, or the page stays locked.
  window.matchMedia('(min-width: 901px)').addEventListener('change', (e) => e.matches && closeMenu());
}

let menuSmoother: ScrollSmoother | null = null;
/** The page behind the open menu: not scrollable, not reachable by Tab or a screen reader. */
let pausedBefore = false;
function lockPage(lock: boolean) {
  const page = q('#smooth-wrapper');
  if (page) page.inert = lock;
  if (!menuSmoother) return;
  // Leave the scroll as it was found: something else (a held stage) may have paused it already.
  if (lock) {
    pausedBefore = menuSmoother.paused();
    menuSmoother.paused(true);
  } else if (!pausedBefore) menuSmoother.paused(false);
}

let menuFx = false;
let pageHold: gsap.core.Tween | null = null;
function openMenu() {
  if (!menuFx) {
    menuFx = true;
    const menu = q('#menu')!;
    // Shown first, so the canvas has its size when the backdrop measures it.
    gsap.set(menu, { display: 'flex' });
    // (In dark mode it switches to light rings on #171717 by itself: see initBlobBackdrop.)
    initBlobBackdrop(menu, q<HTMLCanvasElement>('.menu__fx', menu)!, 'menu--fx', MENU_BLOBS, [255, 255, 255], menuReduce, 0.6, 60, true);
  }
  menuOpen = true;
  document.body.classList.add('menu-open');
  const toggle = q('#menu-toggle');
  toggle?.setAttribute('aria-expanded', 'true');
  toggle?.setAttribute('aria-label', 'Close menu');
  q('#menu')?.setAttribute('aria-hidden', 'false');
  lockPage(true);
  menuTl?.timeScale(1).play();
  // Once the panel covers the page (its circle has opened), the page's own effects hold still underneath.
  pageHold?.kill();
  pageHold = gsap.delayedCall(0.9, () => menuOpen && hidePage(true));
  // Focus goes into the menu (to its first link) once it has opened far enough to be seen.
  gsap.delayedCall(0.35, () => menuOpen && q<HTMLElement>('#menu .menu__links a')?.focus({ preventScroll: true }));
}

export function closeMenu() {
  if (!menuOpen) return;
  menuOpen = false;
  document.body.classList.remove('menu-open');
  const toggle = q<HTMLElement>('#menu-toggle');
  toggle?.setAttribute('aria-expanded', 'false');
  toggle?.setAttribute('aria-label', 'Open menu');
  const menu = q('#menu');
  menu?.setAttribute('aria-hidden', 'true');
  // Focus was in the menu: back to the button that opened it.
  if (menu?.contains(document.activeElement)) toggle?.focus({ preventScroll: true });
  lockPage(false);
  // And draw again as the circle closes, so the page is live by the time it shows.
  pageHold?.kill();
  hidePage(false);
  menuTl?.timeScale(1.6).reverse();
}
