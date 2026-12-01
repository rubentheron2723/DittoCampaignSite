import { almost, business, done, errors, intro, otp, steps, team } from '../content/sign-in';
import { appUrl } from '../content/shared';
import { citiesOf } from '../content/cities';
import { navLogoSvg } from '../shared/nav-logo';
import { esc } from '../shared/mark';
import { initSelects, selectHtml, type Option } from '../shared/select';
import { gsap, q, qa } from '../animations/gsap';
import { busy, checker, EMAIL, field, say } from './sign-in-fields';

/**
 * Create account, after its first form (sign-in.ts): confirm the email with a code (Figma 2477:6942), the business's
 * details (2477:6891), invite the team (2478:8018), then done (2478:8226). Nothing is sent yet (content/sign-in.ts).
 *
 * Moving on from the code, the white side grows over most of the sky: the code's fields fade out, the left side's words
 * fade out and come back as "Almost there.", the logo glides to its new place, the business fields fade in as the white
 * grows, and the tracker fades in at the top with a tick drawn for each finished step, one after another. Back plays
 * it the other way. Team is the same size as business (its fields just fade), and done grows the white over the whole
 * screen, then flies through the finished steps one at a time (About's "We think independently." zoom, on Figma's
 * timings) to the way in.
 */
type Step = 'account' | 'otp' | 'business' | 'team' | 'done';
/** Steps on the wide white (the tracker shows on these). */
const WIDE: Step[] = ['business', 'team'];
/** How many steps the tracker shows as done on each. */
const TICKS: Partial<Record<Step, number>> = { business: 2, team: 3 };

/** How far the white has grown: 0 to 1 over most of the screen (business, team), then 0 to 1 over all of it (done). */
export const layout = { wide: 0, full: 0 };

/**
 * The white panel's width (px) for a page `vw` wide: Figma's 657 at first (45.625% of 1440), two thirds of the screen
 * (960 of 1440, at most 1040) when wide, the whole screen when done.
 */
export function panelWidth(vw: number) {
  // Past 1440 wide, everything sits in from the edges by a fifth of the extra (sign-in.css's --signin-inset).
  const inset = Math.max(0, (vw - 1440) / 5);
  const narrowW = Math.min(657, vw * 0.45625) + inset;
  const wideW = Math.max(narrowW, Math.min((vw * 2) / 3, 1040) + inset);
  const w = narrowW + (wideW - narrowW) * layout.wide;
  return { narrowW, w: w + (vw - w) * layout.full };
}

/** Figma's circled tick (Phosphor's CheckCircle): the ring, and the check drawn along its length when done. */
const tick = (cls: string) =>
  `<svg class="tick ${cls}" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><circle class="tick__ring" cx="8" cy="8" r="6.6" fill="none" stroke-width="1.5"/><path class="tick__mark" d="M5.25 8.25l1.85 1.85 3.65-3.85" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/></svg>`;

/** Every country, named in English, A to Z (from the browser's own names). */
const CODES =
  'AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW';
function countries(): Option[] {
  const codes = CODES.split(' ');
  try {
    const names = new Intl.DisplayNames(['en'], { type: 'region' });
    return codes
      .map((c) => ({ value: c, label: names.of(c) ?? c }))
      .filter((o) => o.label !== o.value)
      .sort((a, b) => a.label.localeCompare(b.label));
  } catch {
    return codes.map((c) => ({ value: c, label: c }));
  }
}

/** "r****@dit***jobs", as Figma shows the address the code went to. */
function masked(email: string) {
  const [local, domain = ''] = email.split('@');
  const name = domain.split('.')[0];
  const shown = name.length > 7 ? `${name.slice(0, 3)}***${name.slice(-4)}` : `${name.slice(0, 1)}***`;
  return `${local.slice(0, 1)}****@${shown}`;
}

/** The tracker: on the left under "Almost there.", the steps one under another (shown from the business details on). */
export function trackerHtml() {
  return `<ol class="sprog" aria-label="${esc(steps.label)}" hidden>
    ${steps.items.map((s, i) => `<li class="sprog__item" data-i="${i}">${tick('sprog__icon')}<span>${esc(s)}</span><span class="sr-only sprog__state"></span></li>`).join('')}
  </ol>`;
}

/** The steps after the first form. */
export function stepsHtml() {
  const otpHtml = `<form class="sform sform--step" id="register-otp" novalidate hidden>
    <h2 class="sform__title" tabindex="-1">${esc(otp.title)}</h2>
    <p class="sform__sub">${esc(otp.sentTo)} <strong class="sform__masked" id="otp-to"></strong></p>
    <p class="sotp__timer" id="otp-timer"></p>
    <div class="sotp" role="group" aria-labelledby="otp-label" aria-describedby="otp-error">
      <span class="sr-only" id="otp-label">${esc(otp.label)}</span>
      ${Array.from({ length: 6 }, (_, i) => `<input class="sotp__digit" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="${i ? 'off' : 'one-time-code'}" aria-label="${esc(otp.digit(i + 1))}" />`).join('')}
    </div>
    <p class="sfield__error" id="otp-error"></p>
    <p class="sform__alt sform__alt--start">${esc(otp.resendAsk)} <button type="button" class="sform__link" id="otp-resend">${esc(otp.resend)}</button><span class="sform__note" id="otp-resent" aria-live="polite"></span></p>
    <button class="sform__submit sform__submit--gate" type="submit" disabled>${esc(otp.submit)}</button>
  </form>`;

  const country = `<div class="sfield" data-field="country">
    <span class="sfield__label" id="biz-country-label">${esc(business.country.label)}</span>
    ${selectHtml('country', countries(), { labelledBy: 'biz-country-label', placeholder: business.country.placeholder })}
    <p class="sfield__error" id="biz-country-error"></p>
  </div>`;
  const businessHtml = `<form class="sform sform--step sform--wide" id="register-business" novalidate hidden>
    <h2 class="sform__title" tabindex="-1">${esc(business.title)}</h2>
    <p class="sform__sub">${esc(business.subtitle)}</p>
    <h3 class="sform__group">${esc(business.company)}</h3>
    <div class="sform__grid">
      ${field('biz-name', 'businessName', business.name.label, business.name.placeholder, 'text', 'autocomplete="organization" required')}
      ${field('biz-website', 'website', business.website.label, business.website.placeholder, 'text', 'inputmode="url" autocomplete="url" required')}
      ${country}
      <div class="sfield" data-field="city">
        <span class="sfield__label" id="biz-city-label">${esc(business.city.label)}</span>
        <input type="hidden" class="sfield__input" id="biz-city" name="city" aria-describedby="biz-city-error" />
        <div class="scity"></div>
        <p class="sfield__error" id="biz-city-error"></p>
      </div>
    </div>
    <h3 class="sform__group">${esc(business.compliance)}</h3>
    <div class="sform__grid">
      ${field('biz-reg', 'registration', business.registration.label, business.registration.placeholder, 'text', 'autocomplete="off"')}
      ${field('biz-tax', 'tax', business.tax.label, business.tax.placeholder, 'text', 'autocomplete="off"')}
      ${field('biz-finance-name', 'financeName', business.financeName.label, business.financeName.placeholder, 'text', 'autocomplete="off"')}
      ${field('biz-finance-email', 'financeEmail', business.financeEmail.label, business.financeEmail.placeholder, 'email', 'inputmode="email" autocomplete="off"')}
    </div>
    <div class="sform__actions sform__actions--split">
      <button type="button" class="sform__ghost" data-back>${esc(business.back)}</button>
      <button class="sform__submit sform__submit--gate" type="submit" disabled>${esc(business.submit)}</button>
    </div>
  </form>`;

  const teamHtml = `<form class="sform sform--step sform--wide" id="register-team" novalidate hidden>
    <button type="button" class="sform__skip" data-skip>${esc(team.skip)}</button>
    <h2 class="sform__title" tabindex="-1">${esc(team.title)}</h2>
    <p class="sform__sub">${esc(team.subtitle)}</p>
    <h3 class="sform__group">${esc(team.heading)}</h3>
    <div class="sform__grid">
      ${field('team-first', 'firstName', team.firstName.label, team.firstName.placeholder, 'text', 'autocomplete="off"')}
      ${field('team-last', 'lastName', team.lastName.label, team.lastName.placeholder, 'text', 'autocomplete="off"')}
      ${field('team-email', 'email', team.email.label, team.email.placeholder, 'email', 'inputmode="email" autocomplete="off"')}
      <div class="sfield sfield--action"><span class="sfield__label" aria-hidden="true">&nbsp;</span><button type="button" class="sform__submit sform__submit--gate sform__add" disabled>${esc(team.add)}</button></div>
    </div>
    <div class="steam" hidden>
      <h3 class="sform__group" id="team-count" aria-live="polite"></h3>
      <p class="steam__note">${esc(team.note)}</p>
      <ul class="steam__list"></ul>
    </div>
    <div class="sform__actions sform__actions--split">
      <button type="button" class="sform__ghost" data-back>${esc(team.back)}</button>
      <button class="sform__submit sform__submit--gate" type="submit" disabled>${esc(team.submit)}</button>
    </div>
  </form>`;

  const doneHtml = `<div class="sdone" id="register-done" hidden>
    <div class="sdone__inner">
      <span class="sdone__logo">${navLogoSvg()}</span>
      <div class="sdone__text">
        <h2 class="sdone__heading" tabindex="-1">${esc(done.title)}</h2>
        <p class="sdone__body">${esc(done.body)}</p>
      </div>
      <ul class="sdone__list" aria-label="${esc(steps.label)}">
        ${steps.items.map((s) => `<li class="sdone__item">${tick('sdone__tick')}<span>${esc(s)}</span><span class="sdone__state sr-only"></span></li>`).join('')}
      </ul>
      <a class="sform__submit sform__submit--gate sdone__launch" href="${appUrl}">${esc(done.launch)}</a>
    </div>
  </div>`;

  return otpHtml + businessHtml + teamHtml + doneHtml;
}

type Opts = {
  animate: boolean;
  /** Whether the screen stacks the intro over the form (the white doesn't grow sideways there). */
  stacked: () => boolean;
  /** Called whenever `layout` changes, so the sky's fade follows. */
  onLayout: () => void;
};

export function initRegister({ animate, stacked, onLayout }: Opts) {
  const section = q('.signin')!;
  const panel = q('.signin__panel')!;
  const view = q<HTMLElement>('.sview[data-view="register"]')!;
  const tracker = q<HTMLOListElement>('.signin__intro .sprog')!;
  const logo = q('.signin__logo')!;
  const headline = q('.signin__headline')!;
  const lede = q('.signin__lede')!;
  const forms: Record<Step, HTMLElement> = {
    account: q('#register-form')!,
    otp: q('#register-otp')!,
    business: q('#register-business')!,
    team: q('#register-team')!,
    done: q('#register-done')!,
  };
  let current: Step = 'account';
  let moving: gsap.core.Timeline | null = null;
  let person = { first: '', last: '', email: '' };

  /* ---------- Layout: the white's width, and the words on the left ---------- */
  const applyLayout = () => {
    if (!layout.wide && !layout.full) section.style.removeProperty('--panel');
    else section.style.setProperty('--panel', `${panelWidth(section.clientWidth).w}px`);
    onLayout();
  };
  new ResizeObserver(() => (layout.wide || layout.full) && applyLayout()).observe(section);

  const setIntro = (compact: boolean) => {
    section.classList.toggle('signin--compact', compact);
    headline.innerHTML = compact ? `<span>${esc(almost.title)}</span>` : `<span>${esc(intro.titleOne)}</span><span>${esc(intro.titleTwo)}</span>`;
    lede.textContent = compact ? almost.body : intro.body;
  };

  /** The fade units of a step: each field and line, the grids' cells one by one. */
  const units = (el: HTMLElement) =>
    el.id === 'register-done' ? [] : qa(':scope > :not(.sform__grid, [hidden]), :scope > .sform__grid > *', el);

  /* ---------- Tracker ---------- */
  /** Ticks (or unticks) one step: on, its check draws in after a little pop, `delay` s from now. */
  const drawTick = (li: HTMLElement, on: boolean, play: boolean, delay = 0) => {
    const mark = q('.tick__mark', li)!;
    const svg = q('.tick', li)!;
    if (!play || !animate) {
      li.classList.toggle('is-done', on);
      gsap.set(mark, { strokeDashoffset: on ? 0 : 1 });
      return;
    }
    if (!on) {
      li.classList.remove('is-done');
      gsap.to(mark, { strokeDashoffset: 1, duration: 0.25, ease: 'power2.in' });
      return;
    }
    gsap.delayedCall(delay, () => li.classList.add('is-done'));
    gsap.fromTo(svg, { scale: 0.55 }, { scale: 1, duration: 0.7, ease: 'back.out(2.6)', delay, clearProps: 'transform' });
    gsap.fromTo(mark, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.45, ease: 'power2.out', delay: delay + 0.12 });
  };
  const trackItems = qa<HTMLLIElement>('.sprog__item', tracker);
  /** Ticks the first `n` steps; newly ticked ones draw in turn, `stagger` apart. */
  const setTicks = (n: number, play: boolean) => {
    let k = 0;
    trackItems.forEach((li, i) => {
      const on = i < n;
      const was = li.classList.contains('is-done');
      q('.sprog__state', li)!.textContent = on ? ` (${done.steps[i].status})` : '';
      if (i === n) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
      if (on === was && play) return;
      drawTick(li, on, play, on ? k++ * 0.14 : 0);
    });
  };

  /* ---------- Moving between steps ---------- */
  /** Holds the forms at a set width while the white resizes, so they don't reflow under the fade. */
  const holdWidth = (px: number | null) => {
    if (px === null) {
      view.style.removeProperty('width');
      view.style.removeProperty('margin-left');
      view.style.removeProperty('flex');
      return;
    }
    view.style.width = `${px}px`;
    view.style.marginLeft = 'auto';
    view.style.flex = 'none';
  };
  /** The forms' width once the white is `wide` (and `full`) across. */
  const contentWidth = (wide: number, full: number) => {
    const keep = { ...layout };
    Object.assign(layout, { wide, full });
    const w = panelWidth(section.clientWidth).w;
    Object.assign(layout, keep);
    const cs = getComputedStyle(panel);
    return w - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  };

  const focusTitle = (el: HTMLElement) => q<HTMLElement>('.sform__title, .sdone__heading', el)?.focus({ preventScroll: true });

  function goTo(next: Step, back = false) {
    if (next === current) return;
    moving?.progress(1);
    const prev = current;
    current = next;
    const from = forms[prev];
    const to = forms[next];
    const crossing = WIDE.includes(prev) !== WIDE.includes(next) && next !== 'done';
    const toDone = next === 'done';
    const trackerIn = !!TICKS[next] && !TICKS[prev];
    const trackerOut = !TICKS[next] && !!TICKS[prev];
    const side = !stacked();
    // Back to the code from the business details: a fresh clock (the code's been confirmed).
    if (next === 'otp') startTimer(false);

    if (!animate) {
      from.hidden = true;
      to.hidden = false;
      layout.wide = WIDE.includes(next) || toDone ? 1 : 0;
      layout.full = toDone ? 1 : 0;
      applyLayout();
      if (crossing || toDone) setIntro(WIDE.includes(next) || toDone);
      section.classList.toggle('signin--done', toDone);
      tracker.hidden = !TICKS[next];
      setTicks(TICKS[next] ?? 0, false);
      if (toDone) playDone();
      window.scrollTo({ top: 0 });
      focusTitle(to);
      return;
    }

    const out = units(from);
    const incoming = units(to);
    const introText = [headline, lede];
    const tl = gsap.timeline({
      onComplete: () => {
        holdWidth(null);
        moving = null;
      },
    });
    moving = tl;

    // Out: the step's fields, and the left side's words if they change.
    if (side && (crossing || toDone)) holdWidth(view.getBoundingClientRect().width);
    if (out.length) tl.to(out, { autoAlpha: 0, y: back ? 16 : -16, duration: 0.35, ease: 'power2.in', stagger: 0.012 }, 0);
    if (crossing) tl.to(introText, { autoAlpha: 0, y: -10, duration: 0.3, ease: 'power2.in' }, 0);
    if (toDone) tl.to([logo, ...introText], { autoAlpha: 0, y: -10, duration: 0.35, ease: 'power2.in' }, 0);
    if (trackerOut) tl.to(tracker, { autoAlpha: 0, y: -10, duration: 0.3, ease: 'power2.in' }, 0);
    if (TICKS[next] && TICKS[prev]) tl.add(() => setTicks(TICKS[next]!, true), 0.25);

    // The white grows (or shrinks back), starting as the fields leave.
    if (crossing) tl.to(layout, { wide: WIDE.includes(next) ? 1 : 0, duration: 1.15, ease: 'expo.inOut', onUpdate: applyLayout }, 0.12);
    if (toDone) tl.to(layout, { full: 1, duration: 1.1, ease: 'expo.inOut', onUpdate: applyLayout }, 0.3);

    // Swap: the new step in place (still invisible), the logo carried from where it was to its new place.
    tl.add(() => {
      window.scrollTo({ top: 0 });
      const first = logo.getBoundingClientRect();
      from.hidden = true;
      to.hidden = false;
      gsap.set(out, { clearProps: 'transform,opacity,visibility' });
      gsap.set(incoming, { autoAlpha: 0, y: back ? -20 : 24 });
      if (trackerIn) {
        tracker.hidden = false;
        setTicks(0, false);
        gsap.set(tracker, { autoAlpha: 0, y: -10 });
      }
      if (trackerOut) tracker.hidden = true;
      if (crossing) {
        setIntro(WIDE.includes(next));
        gsap.set(introText, { autoAlpha: 0, y: 12 });
        const last = logo.getBoundingClientRect();
        gsap.fromTo(logo, { x: first.left - last.left, y: first.top - last.top }, { x: 0, y: 0, duration: 1, ease: 'expo.inOut', clearProps: 'transform' });
      }
      if (side && (crossing || toDone)) holdWidth(contentWidth(WIDE.includes(next) || toDone ? 1 : 0, toDone ? 1 : 0));
      if (toDone) {
        section.classList.add('signin--done');
        playDone();
      }
      focusTitle(to);
    }, 0.36);

    // In: the new fields as the white grows, then the tracker and its ticks, then the left side's new words.
    if (incoming.length) tl.to(incoming, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'expo.out', stagger: 0.035, clearProps: 'transform,opacity,visibility' }, crossing ? 0.62 : 0.42);
    if (trackerIn) {
      tl.to(tracker, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'expo.out', clearProps: 'transform,opacity,visibility' }, 0.7);
      tl.add(() => setTicks(TICKS[next]!, true), 0.85);
    }
    if (crossing) tl.to(introText, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'expo.out', stagger: 0.06, clearProps: 'transform,opacity,visibility' }, 0.85);
  }

  /* ---------- Email code ---------- */
  const otpForm = forms.otp as HTMLFormElement;
  const digits = qa<HTMLInputElement>('.sotp__digit', otpForm);
  const otpBox = q('.sotp', otpForm)!;
  const otpError = q('#otp-error')!;
  const otpSubmit = q<HTMLButtonElement>('.sform__submit', otpForm)!;
  const timer = q('#otp-timer')!;
  let expiresAt = 0;
  let ticker = 0;
  const code = () => digits.map((d) => d.value).join('');
  const expired = () => Date.now() >= expiresAt;
  const syncOtp = () => {
    const full = /^\d{6}$/.test(code());
    otpSubmit.disabled = !full || expired();
    if (full) {
      say(otpError, '');
      otpBox.classList.remove('is-invalid');
    }
  };
  const showTime = () => {
    const left = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
    const gone = left === 0;
    timer.classList.toggle('is-expired', gone);
    timer.textContent = gone ? otp.expired : `${otp.expires} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    if (gone) {
      stopTimer();
      syncOtp();
    }
  };
  function stopTimer() {
    window.clearInterval(ticker);
    ticker = 0;
  }
  /** A fresh code: the clock back to 15:00 (`clear` empties the boxes too). */
  function startTimer(clear: boolean) {
    if (!clear && ticker) return;
    stopTimer();
    expiresAt = Date.now() + otp.minutes * 60_000;
    if (clear) digits.forEach((d) => (d.value = ''));
    showTime();
    ticker = window.setInterval(showTime, 1000);
    syncOtp();
  }
  const pop = (d: HTMLInputElement) => animate && gsap.fromTo(d, { scale: 1.08 }, { scale: 1, duration: 0.45, ease: 'back.out(3)', clearProps: 'transform' });
  /** Spreads digits typed, pasted or autofilled across the boxes from `at`; returns the box after the last. */
  const spread = (at: number, text: string) => {
    let i = at;
    for (const ch of text.replace(/\D/g, '')) {
      if (i > 5) break;
      digits[i].value = ch;
      pop(digits[i]);
      i++;
    }
    return i;
  };
  digits.forEach((d, i) => {
    d.addEventListener('focus', () => d.select());
    // One key: that digit here, then on to the next box.
    d.addEventListener('beforeinput', (e) => {
      if (e.inputType !== 'insertText' || !e.data || e.data.length !== 1) return;
      e.preventDefault();
      if (!/\d/.test(e.data)) return;
      d.value = e.data;
      pop(d);
      if (i < 5) digits[i + 1].focus();
      syncOtp();
    });
    // Anything else (autofill, a keyboard's suggestion): spread it.
    d.addEventListener('input', () => {
      const raw = d.value;
      d.value = '';
      const nextBox = spread(i, raw);
      digits[Math.min(nextBox, 5)].focus();
      syncOtp();
    });
    d.addEventListener('paste', (e) => {
      e.preventDefault();
      const nextBox = spread(i, e.clipboardData?.getData('text') ?? '');
      digits[Math.min(nextBox, 5)].focus();
      syncOtp();
    });
    d.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !d.value && i > 0) {
        e.preventDefault();
        digits[i - 1].value = '';
        digits[i - 1].focus();
        syncOtp();
      } else if (e.key === 'ArrowLeft' && i > 0) {
        e.preventDefault();
        digits[i - 1].focus();
      } else if (e.key === 'ArrowRight' && i < 5) {
        e.preventDefault();
        digits[i + 1].focus();
      }
    });
    d.addEventListener('keyup', (e) => e.key === 'Backspace' && syncOtp());
  });
  const resent = q('#otp-resent')!;
  q('#otp-resend')!.addEventListener('click', () => {
    startTimer(true);
    say(otpError, '');
    otpBox.classList.remove('is-invalid');
    resent.textContent = otp.resent;
    gsap.delayedCall(4, () => (resent.textContent = ''));
    digits[0].focus();
  });
  otpForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code())) {
      say(otpError, errors.otp);
      otpBox.classList.add('is-invalid');
      return;
    }
    const restore = busy(otpSubmit, otp.submitting);
    stopTimer();
    gsap.delayedCall(animate ? 0.7 : 0, () => {
      restore();
      syncOtp();
      goTo('business');
    });
  });

  /* ---------- Business details ---------- */
  const biz = forms.business as HTMLFormElement;
  initSelects(biz, animate);
  const bizSubmit = q<HTMLButtonElement>('button[type="submit"]', biz)!;
  /*
   * City: a dropdown of the chosen country's cities (content/cities.ts) ending in "Other", which opens a box to type
   * one in (a country with no list would get the box straight away); none chosen, a disabled dropdown. Rebuilt whenever the
   * country changes. Whatever's chosen or typed lands in #biz-city, which the checks read.
   */
  const city = q<HTMLInputElement>('#biz-city')!;
  const cityHost = q('.scity', biz)!;
  const OTHER = '__other';
  const otherBox = (shown: boolean) =>
    `<div class="sfield__box scity__other"${shown ? '' : ' hidden'}><input class="sfield__input scity__input" type="text" placeholder="${esc(business.city.otherPlaceholder)}" autocomplete="address-level2" aria-labelledby="biz-city-label" aria-describedby="biz-city-error" /></div>`;
  const setCity = (v: string) => {
    if (city.value === v) return;
    city.value = v;
    city.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const renderCity = (code = '') => {
    const names = code ? citiesOf(code) : [];
    if (code && !names.length) cityHost.innerHTML = otherBox(true);
    else {
      const options = names.map((n) => ({ value: n, label: n }));
      if (code) options.push({ value: OTHER, label: business.city.other });
      cityHost.innerHTML =
        selectHtml('citySelect', options, { labelledBy: 'biz-city-label', placeholder: code ? business.city.choose : business.city.placeholder }) +
        (code ? otherBox(false) : '');
      if (!code) q<HTMLButtonElement>('.select__button', cityHost)!.disabled = true;
      else initSelects(cityHost, animate);
    }
    // Cleared quietly (no "Choose your city" the moment a country is picked); Confirm updates.
    if (city.value) {
      city.value = '';
      syncBiz();
    }
  };
  cityHost.addEventListener('change', (e) => {
    // Only the dropdown's choice: the typing box fires its own change as you leave it, which isn't a choice (taking it
    // for one hid the box, and with it everything under City).
    if (!(e.target as Element).matches('.select__input')) return;
    const picked = (e.target as HTMLInputElement).value;
    const box = q<HTMLElement>('.scity__other', cityHost);
    const typed = q<HTMLInputElement>('.scity__input', cityHost);
    if (!box || !typed) return void setCity(picked);
    const other = picked === OTHER;
    if (box.hidden === other) {
      box.hidden = !other;
      if (other) {
        if (animate) gsap.fromTo(box, { autoAlpha: 0, y: -8 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'expo.out', clearProps: 'transform,opacity,visibility' });
        typed.focus();
      }
    }
    setCity(other ? typed.value.trim() : picked);
  });
  cityHost.addEventListener('input', (e) => {
    if ((e.target as Element).matches('.scity__input')) setCity((e.target as HTMLInputElement).value.trim());
  });
  renderCity();
  const bizCheck = checker(biz, {
    businessName: () => (bizCheck.input('businessName').value.trim() ? '' : errors.businessName),
    website: () => (/^(https?:\/\/)?[^\s./]+(\.[^\s./]+)+(\/\S*)?$/i.test(bizCheck.input('website').value.trim()) ? '' : errors.website),
    country: () => (bizCheck.input('country').value ? '' : errors.country),
    city: () => (city.value.trim() ? '' : errors.city),
    // Optional: checked only once something's typed.
    financeEmail: () => {
      const v = bizCheck.input('financeEmail').value.trim();
      return !v || EMAIL.test(v) ? '' : errors.email;
    },
  });
  const required = ['businessName', 'website', 'country', 'city'];
  const syncBiz = () => (bizSubmit.disabled = !required.every((n) => bizCheck.input(n).value.trim()));
  biz.addEventListener('input', syncBiz);
  biz.addEventListener('change', syncBiz);
  // The city's choices follow the country.
  bizCheck.input('country').addEventListener('change', () => renderCity(bizCheck.input('country').value));
  q('[data-back]', biz)!.addEventListener('click', () => goTo('otp', true));
  biz.addEventListener('submit', (e) => {
    e.preventDefault();
    if (bizCheck.all()) goTo('team');
  });

  /* ---------- Invite your team ---------- */
  const teamForm = forms.team as HTMLFormElement;
  const teamCheck = checker(teamForm, {
    firstName: () => (teamCheck.input('firstName').value.trim() ? '' : errors.theirFirstName),
    lastName: () => (teamCheck.input('lastName').value.trim() ? '' : errors.theirLastName),
    email: () => (EMAIL.test(teamCheck.input('email').value.trim()) ? '' : errors.email),
  });
  const addButton = q<HTMLButtonElement>('.sform__add', teamForm)!;
  const finish = q<HTMLButtonElement>('button[type="submit"]', teamForm)!;
  const roster = q('.steam', teamForm)!;
  const list = q('.steam__list', teamForm)!;
  const count = q('#team-count')!;
  const people: { first: string; last: string; email: string }[] = [];
  const addInputs = ['firstName', 'lastName', 'email'].map((n) => teamCheck.input(n));
  const addReady = () => !!(addInputs[0].value.trim() && addInputs[1].value.trim() && EMAIL.test(addInputs[2].value.trim()));
  const syncTeam = () => {
    addButton.disabled = !addReady();
    finish.disabled = !people.length;
  };
  addInputs.forEach((i) => i.addEventListener('input', syncTeam));

  const row = (p: (typeof people)[number]) => {
    const li = document.createElement('li');
    li.className = 'steam__row';
    li.innerHTML = `${tick('steam__tick is-done')}<span class="steam__who"><span class="steam__name"></span><span class="steam__email"></span></span>
      <span class="steam__btns"><button type="button" class="steam__btn" data-edit>${esc(team.edit)}</button><button type="button" class="steam__btn" data-remove>${esc(team.remove)}</button></span>`;
    q('.steam__name', li)!.textContent = `${p.first} ${p.last}`;
    q('.steam__email', li)!.textContent = p.email;
    q('[data-edit]', li)!.setAttribute('aria-label', `${team.edit} ${p.first} ${p.last}`);
    q('[data-remove]', li)!.setAttribute('aria-label', `${team.remove} ${p.first} ${p.last}`);
    return li;
  };
  const syncRoster = () => {
    count.textContent = team.added(people.length);
    const show = people.length > 0;
    if (show && roster.hidden) {
      roster.hidden = false;
      if (animate) gsap.fromTo(roster, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.7, ease: 'expo.out', clearProps: 'transform,opacity,visibility' });
    } else if (!show) roster.hidden = true;
    syncTeam();
  };
  const addPerson = () => {
    if (!teamCheck.all()) return;
    const p = { first: addInputs[0].value.trim(), last: addInputs[1].value.trim(), email: addInputs[2].value.trim() };
    const taken = [person.email, ...people.map((x) => x.email)].some((x) => x.toLowerCase() === p.email.toLowerCase());
    if (taken) return teamCheck.fail('email', errors.duplicate);
    people.push(p);
    const li = row(p);
    list.append(li);
    if (animate) gsap.fromTo(li, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'expo.out', clearProps: 'transform,opacity,visibility' });
    addInputs.forEach((i) => (i.value = ''));
    teamCheck.reset();
    addButton.textContent = team.add;
    syncRoster();
    addInputs[0].focus();
  };
  addButton.addEventListener('click', addPerson);
  // Enter in the three fields adds the person (not Finish).
  addInputs.forEach((i) =>
    i.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      addPerson();
    }),
  );
  const drop = (li: HTMLElement, then?: () => void) => {
    const i = qa('.steam__row', list).indexOf(li);
    people.splice(i, 1);
    const finishUp = () => {
      li.remove();
      syncRoster();
      then?.();
    };
    if (!animate) return finishUp();
    gsap.to(li, { autoAlpha: 0, height: 0, paddingTop: 0, paddingBottom: 0, marginTop: -12, duration: 0.35, ease: 'power2.inOut', onComplete: finishUp });
  };
  list.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('.steam__btn');
    if (!b) return;
    const li = b.closest<HTMLElement>('.steam__row')!;
    if (b.hasAttribute('data-remove')) {
      drop(li, () => (people.length ? q<HTMLElement>('.steam__btn', list) : addInputs[0])?.focus());
      return;
    }
    // Edit: back into the fields to change and add again.
    const p = people[qa('.steam__row', list).indexOf(li)];
    [p.first, p.last, p.email].forEach((v, k) => (addInputs[k].value = v));
    addButton.textContent = team.save;
    drop(li, () => {
      syncTeam();
      addInputs[0].focus();
    });
  });
  q('[data-back]', teamForm)!.addEventListener('click', () => goTo('business', true));
  q('[data-skip]', teamForm)!.addEventListener('click', () => goTo('done'));
  teamForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (people.length) goTo('done');
  });

  /* ---------- Done ---------- */
  const doneEl = forms.done;
  const doneItems = qa<HTMLElement>('.sdone__item', doneEl);
  const doneHead = qa<HTMLElement>('.sdone__logo, .sdone__heading, .sdone__body', doneEl);
  const launch = q<HTMLElement>('.sdone__launch', doneEl)!;
  let doneTl: gsap.core.Timeline | null = null;
  /**
   * Figma 2482:2: the logo, "Everything has been configured." and its line fade in, then the four steps (unticked),
   * then each is ticked off in turn, first to last, and last the button rises and turns on (its grey-to-blue fade).
   * A skipped team step says so beside it.
   */
  function playDone() {
    const skipped = !people.length;
    doneItems.forEach((li, i) => {
      const state = q('.sdone__state', li)!;
      const skip = i === 3 && skipped;
      state.textContent = skip ? done.skipped : `(${done.steps[i].status})`;
      state.className = skip ? 'sdone__state' : 'sdone__state sr-only';
    });
    doneTl?.kill();
    if (!animate) {
      doneItems.forEach((li) => drawTick(li, true, false));
      return;
    }
    doneItems.forEach((li) => drawTick(li, false, false));
    launch.classList.add('is-off');
    gsap.set([...doneHead, ...doneItems, launch], { autoAlpha: 0, y: 16 });
    const tickFrom = 1.05;
    const gap = 0.38;
    const end = tickFrom + doneItems.length * gap;
    doneTl = gsap
      .timeline({ delay: 0.75, defaults: { ease: 'expo.out', duration: 0.9 } })
      .to(doneHead, { autoAlpha: 1, y: 0, stagger: 0.08, clearProps: 'transform,opacity,visibility' }, 0)
      .to(doneItems, { autoAlpha: 1, y: 0, stagger: 0.06, clearProps: 'transform,opacity,visibility' }, 0.4);
    doneItems.forEach((li, i) => doneTl!.add(() => drawTick(li, true, true), tickFrom + i * gap));
    doneTl
      .to(launch, { autoAlpha: 1, y: 0, clearProps: 'transform,opacity,visibility' }, end + 0.05)
      .add(() => launch.classList.remove('is-off'), end + 0.3);
  }

  /** Back to the first form, cleared (on leaving create account, so it starts afresh next time). */
  function resetAll() {
    moving?.kill();
    moving = null;
    doneTl?.kill();
    stopTimer();
    Object.values(forms).forEach((f) => {
      f.hidden = f !== forms.account;
      if (f instanceof HTMLFormElement && f !== forms.account) f.reset();
      gsap.set(units(f), { clearProps: 'transform,opacity,visibility' });
    });
    [bizCheck, teamCheck].forEach((c) => c.reset());
    people.length = 0;
    list.innerHTML = '';
    roster.hidden = true;
    city.value = '';
    renderCity();
    addButton.textContent = team.add;
    syncBiz();
    syncTeam();
    say(otpError, '', true);
    otpBox.classList.remove('is-invalid');
    tracker.hidden = true;
    setTicks(0, false);
    gsap.set([tracker, logo, headline, lede, ...doneHead, ...doneItems, launch], { clearProps: 'transform,opacity,visibility' });
    Object.assign(layout, { wide: 0, full: 0 });
    applyLayout();
    holdWidth(null);
    setIntro(false);
    section.classList.remove('signin--done');
    current = 'account';
  }

  return {
    /** The first form passed: on to the code, sent to `email`. */
    start(p: { first: string; last: string; email: string }) {
      person = p;
      q('#otp-to')!.textContent = masked(p.email);
      startTimer(true);
      goTo('otp');
    },
    reset: resetAll,
    get step() {
      return current;
    },
  };
}
