import '../styles/base.css';
import '../styles/sign-in.css';

import { endpoints, errors, form, intro, PASSWORD_MIN, register, reset, routes } from '../content/sign-in';
import { boot } from '../shared/boot';
import { esc } from '../shared/mark';
import { navLogoSvg } from '../shared/nav-logo';
import { HERO_BUBBLES, initClouds, SKY_HERO } from '../shared/cta-clouds';
import { gsap, q, qa } from '../animations/gsap';
import { busy, checker, EMAIL, field, say } from './sign-in-fields';
import { initRegister, layout, panelWidth, stepsHtml, trackerHtml } from './register';

/**
 * Sign in (Figma 2385:1678, with the active and error states in 2385:1037 and 2385:862): the home hero's sky on the
 * left, fading to white under the form on the right. One screen, no nav or footer; the logo leads home.
 *
 * Three views share it, swapped in place and each with its own address: sign in (/sign-in), reset password
 * (/reset-password) and create account (/register). Sign in checks its fields, then posts to the app
 * (content/sign-in.ts). Reset password and create account have no endpoints yet, so their steps run on the page
 * without sending anything: reset's email, then code and new password, then done; create account's form, then the
 * steps in register.ts (email code, business details, team, done).
 */
type View = keyof typeof routes;
const TITLES: Record<View, string> = { signin: 'Ditto | Sign in', reset: 'Ditto | Reset password', register: 'Ditto | Create account' };

const go = (view: View, label: string, cls = 'sform__link') => `<a class="${cls}" href="${routes[view]}" data-go="${view}">${esc(label)}</a>`;

function render() {
  document.getElementById('main')!.innerHTML = `
  <section class="signin" data-theme="light">
    <div class="signin__bg" aria-hidden="true">
      <canvas class="signin__sky"></canvas>
      <div class="signin__fade"></div>
    </div>

    <div class="signin__intro">
      <a class="signin__logo" href="/" aria-label="Ditto home">${navLogoSvg()}</a>
      <h1 class="signin__headline"><span>${esc(intro.titleOne)}</span><span>${esc(intro.titleTwo)}</span></h1>
      <p class="signin__lede">${esc(intro.body)}</p>
      ${trackerHtml()}
    </div>

    <div class="signin__panel">
      <div class="sview" data-view="signin">
        <form class="sform" id="signin-form" method="post" action="${endpoints.signIn}" novalidate>
          <h2 class="sform__title" tabindex="-1">${esc(form.title)}</h2>
          <p class="sform__sub">${esc(form.subtitle)}</p>
          ${field('signin-email', 'email', form.email.label, form.email.placeholder, 'email', 'inputmode="email" autocomplete="username" required')}
          ${field('signin-password', 'password', form.password.label, form.password.placeholder, 'password', `autocomplete="current-password" required minlength="${PASSWORD_MIN}"`, true)}
          <div class="sform__row">
            <label class="scheck">
              <input class="scheck__input" type="checkbox" name="remember" value="1" />
              <span class="scheck__box" aria-hidden="true"></span>
              <span>${esc(form.remember)}</span>
            </label>
            ${go('reset', form.forgot, 'sform__forgot')}
          </div>
          <button class="sform__submit" type="submit">${esc(form.submit)}</button>
          <p class="sform__alt">${esc(form.newHere)} ${go('register', form.register)}</p>
        </form>
      </div>

      <div class="sview" data-view="reset" hidden>
        <form class="sform" id="reset-request" novalidate>
          <h2 class="sform__title" tabindex="-1">${esc(reset.request.title)}</h2>
          <p class="sform__sub">${esc(reset.request.subtitle)}</p>
          ${field('reset-email', 'email', form.email.label, form.email.placeholder, 'email', 'inputmode="email" autocomplete="username" required')}
          <div class="sform__actions">
            ${go('signin', reset.back, 'sform__ghost')}
            <button class="sform__submit" type="submit">${esc(reset.request.submit)}</button>
          </div>
        </form>
        <form class="sform" id="reset-verify" novalidate hidden>
          <h2 class="sform__title" tabindex="-1">${esc(reset.verify.title)}</h2>
          <p class="sform__sub">${esc(reset.verify.subtitle)} <strong class="sform__email" id="reset-sent-to"></strong></p>
          ${field('reset-code', 'code', reset.verify.code.label, reset.verify.code.placeholder, 'text', 'inputmode="numeric" autocomplete="one-time-code" maxlength="6" required')}
          ${field('reset-password', 'password', reset.verify.password.label, reset.verify.password.placeholder, 'password', `autocomplete="new-password" required minlength="${PASSWORD_MIN}"`, true)}
          ${field('reset-confirm', 'confirm', reset.verify.confirm.label, reset.verify.confirm.placeholder, 'password', 'autocomplete="new-password" required', true)}
          <p class="sform__alt"><button type="button" class="sform__link" id="reset-resend">${esc(reset.verify.resend)}</button><span class="sform__note" id="reset-resent" aria-live="polite"></span></p>
          <div class="sform__actions">
            ${go('signin', reset.back, 'sform__ghost')}
            <button class="sform__submit" type="submit">${esc(reset.verify.submit)}</button>
          </div>
        </form>
        <div class="sform" id="reset-done" hidden>
          <h2 class="sform__title" tabindex="-1">${esc(reset.done.title)}</h2>
          <p class="sform__sub">${esc(reset.done.subtitle)}</p>
          <div class="sform__actions">${go('signin', reset.done.submit, 'sform__submit')}</div>
        </div>
      </div>

      <div class="sview" data-view="register" hidden>
        <form class="sform sform--long" id="register-form" novalidate>
          <h2 class="sform__title" tabindex="-1">${esc(register.title)}</h2>
          <p class="sform__sub">${esc(register.subtitle)}</p>
          <div class="sform__pair">
            ${field('register-first', 'firstName', register.firstName.label, register.firstName.placeholder, 'text', 'autocomplete="given-name" required')}
            ${field('register-last', 'lastName', register.lastName.label, register.lastName.placeholder, 'text', 'autocomplete="family-name" required')}
          </div>
          ${field('register-email', 'email', form.email.label, form.email.placeholder, 'email', 'inputmode="email" autocomplete="email" required')}
          ${field('register-password', 'password', register.password.label, register.password.placeholder, 'password', `autocomplete="new-password" required minlength="${PASSWORD_MIN}"`, true)}
          ${field('register-confirm', 'confirm', register.confirm.label, register.confirm.placeholder, 'password', 'autocomplete="new-password" required', true)}
          <div class="sterms" data-terms>
            <label class="scheck scheck--terms">
              <input class="scheck__input" id="register-terms" type="checkbox" name="terms" value="1" required aria-describedby="register-terms-error" />
              <span class="scheck__box" aria-hidden="true"></span>
              <span>${esc(register.terms.before)} <a class="sterms__link" href="/terms" target="_blank" rel="noopener">${esc(register.terms.terms)}</a> ${esc(register.terms.and)} <a class="sterms__link" href="/privacy" target="_blank" rel="noopener">${esc(register.terms.privacy)}</a>${esc(register.terms.after)}</span>
            </label>
            <p class="sfield__error" id="register-terms-error"></p>
          </div>
          <button class="sform__submit" type="submit">${esc(register.submit)}</button>
          <p class="sform__alt">${esc(register.haveAccount)} ${go('signin', register.signIn)}</p>
        </form>
        ${stepsHtml()}
      </div>
    </div>
  </section>`;
}

function initForms(animate: boolean, onStart: (p: { first: string; last: string; email: string }) => void) {
  // Show / Hide on every password field.
  qa<HTMLButtonElement>('.sfield__show').forEach((show) => {
    const input = document.getElementById(show.getAttribute('aria-controls')!) as HTMLInputElement;
    show.addEventListener('click', () => {
      const visible = input.type === 'password';
      input.type = visible ? 'text' : 'password';
      show.textContent = visible ? form.password.hide : form.password.show;
      show.setAttribute('aria-pressed', String(visible));
      input.focus();
    });
  });

  // Sign in: posts to the app once the email and password look right.
  const signin = q<HTMLFormElement>('#signin-form')!;
  const signinCheck = checker(signin, {
    email: () => (EMAIL.test(signinCheck.input('email').value.trim()) ? '' : errors.email),
    password: () => (signinCheck.input('password').value.length >= PASSWORD_MIN ? '' : errors.password),
  });
  signin.addEventListener('submit', (e) => {
    if (!signinCheck.all()) return void e.preventDefault();
    busy(q<HTMLButtonElement>('.sform__submit', signin)!, form.submitting);
  });

  // Register: once every field is right, the passwords match and the terms are agreed, on to the email code.
  const reg = q<HTMLFormElement>('#register-form')!;
  const regCheck = checker(reg, {
    firstName: () => (regCheck.input('firstName').value.trim() ? '' : errors.firstName),
    lastName: () => (regCheck.input('lastName').value.trim() ? '' : errors.lastName),
    email: () => (EMAIL.test(regCheck.input('email').value.trim()) ? '' : errors.email),
    password: () => (regCheck.input('password').value.length >= PASSWORD_MIN ? '' : errors.password),
    confirm: () => (regCheck.input('confirm').value === regCheck.input('password').value && regCheck.input('confirm').value ? '' : errors.confirm),
  });
  // The agreement: checked on submit, and cleared as soon as it's ticked.
  const terms = q<HTMLInputElement>('#register-terms', reg)!;
  const termsBox = q<HTMLElement>('[data-terms]', reg)!;
  const termsOk = (show: boolean) => {
    const ok = terms.checked;
    if (show || ok) {
      say(q('.sfield__error', termsBox)!, ok ? '' : errors.terms);
      termsBox.classList.toggle('is-invalid', !ok);
      terms.setAttribute('aria-invalid', String(!ok));
    }
    return ok;
  };
  terms.addEventListener('change', () => termsOk(false));
  reg.addEventListener('submit', (e) => {
    const fieldsOk = regCheck.all();
    const agreed = termsOk(true);
    if (fieldsOk && !agreed) terms.focus();
    e.preventDefault();
    if (!fieldsOk || !agreed) return;
    const restore = busy(q<HTMLButtonElement>('.sform__submit', reg)!, register.submitting);
    gsap.delayedCall(animate ? 0.6 : 0, () => {
      restore();
      const v = (n: string) => regCheck.input(n).value.trim();
      onStart({ first: v('firstName'), last: v('lastName'), email: v('email') });
    });
  });

  // Reset password, on the page: email, then code and new password, then done.
  const request = q<HTMLFormElement>('#reset-request')!;
  const verify = q<HTMLFormElement>('#reset-verify')!;
  const done = q<HTMLElement>('#reset-done')!;
  const step = (from: HTMLElement, to: HTMLElement) => {
    from.hidden = true;
    to.hidden = false;
    if (animate) gsap.fromTo(qa(':scope > *', to), { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.7, ease: 'expo.out', stagger: 0.04 });
    q<HTMLElement>('.sform__title', to)?.focus({ preventScroll: true });
  };
  const requestCheck = checker(request, {
    email: () => (EMAIL.test(requestCheck.input('email').value.trim()) ? '' : errors.email),
  });
  request.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!requestCheck.all()) return;
    const restore = busy(q<HTMLButtonElement>('.sform__submit', request)!, reset.request.submitting);
    q('#reset-sent-to')!.textContent = requestCheck.input('email').value.trim();
    gsap.delayedCall(animate ? 0.9 : 0, () => {
      restore();
      step(request, verify);
    });
  });
  const verifyCheck = checker(verify, {
    code: () => (/^\d{6}$/.test(verifyCheck.input('code').value.trim()) ? '' : errors.code),
    password: () => (verifyCheck.input('password').value.length >= PASSWORD_MIN ? '' : errors.password),
    confirm: () => (verifyCheck.input('confirm').value === verifyCheck.input('password').value && verifyCheck.input('confirm').value ? '' : errors.confirm),
  });
  verify.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!verifyCheck.all()) return;
    const restore = busy(q<HTMLButtonElement>('.sform__submit', verify)!, reset.verify.submitting);
    gsap.delayedCall(animate ? 0.9 : 0, () => {
      restore();
      step(verify, done);
    });
  });
  // "Forgot Password?" brings the email already typed on Sign in (so it isn't typed twice), unless one's already here.
  // (On the window, capturing: the view switch takes the link's click at the document and stops it there.)
  window.addEventListener('click', (e) => {
    if (!(e.target as Element).closest('#signin-form .sform__forgot')) return;
    const typed = q<HTMLInputElement>('#signin-email')!.value.trim();
    const mine = requestCheck.input('email');
    if (typed && !mine.value) mine.value = typed;
  }, true);
  const resent = q('#reset-resent')!;
  q('#reset-resend')!.addEventListener('click', () => {
    resent.textContent = reset.verify.resent;
    gsap.delayedCall(4, () => (resent.textContent = ''));
  });

  /** Back to the reset's first step, cleared (on leaving it, so it starts afresh next time). */
  const resetReset = () => {
    [request, verify].forEach((f) => f.reset());
    requestCheck.reset();
    verifyCheck.reset();
    resent.textContent = '';
    request.hidden = false;
    verify.hidden = true;
    done.hidden = true;
  };
  return resetReset;
}

/** The three views: swapped in place, each with its own address (and back / forward between them). */
function initViews(animate: boolean, onLeaveReset: () => void, onLeaveRegister: () => void) {
  const views = qa<HTMLElement>('.sview');
  const viewOf = (path: string): View => {
    const p = path.replace(/\.html$/, '').replace(/\/$/, '');
    return (Object.keys(routes) as View[]).find((v) => routes[v] === p) ?? 'signin';
  };
  let current = viewOf(location.pathname);
  const show = (view: View, focus: boolean) => {
    const from = views.find((v) => v.dataset.view === current)!;
    const to = views.find((v) => v.dataset.view === view)!;
    if (current === 'reset' && view !== 'reset') onLeaveReset();
    if (current === 'register' && view !== 'register') onLeaveRegister();
    current = view;
    document.title = TITLES[view];
    if (from !== to) {
      from.hidden = true;
      to.hidden = false;
    }
    if (animate) gsap.fromTo(qa('.sform:not([hidden]) > *', to), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'expo.out', stagger: 0.04 });
    if (focus) q<HTMLElement>('.sform:not([hidden]) .sform__title', to)?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  };
  // The page opened on its own address: that view (no animation; the page's entrance plays).
  views.forEach((v) => (v.hidden = v.dataset.view !== current));
  document.title = TITLES[current];

  document.addEventListener(
    'click',
    (e) => {
      const a = (e.target as Element).closest<HTMLAnchorElement>('a[data-go]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
      // Ours, not boot's link handler (which would load it as a new page).
      e.preventDefault();
      e.stopPropagation();
      const view = a.dataset.go as View;
      if (view === current && view !== 'reset') return;
      history.pushState({ view }, '', routes[view]);
      show(view, true);
    },
    true,
  );
  window.addEventListener('popstate', () => show(viewOf(location.pathname), true));
}

const narrow = window.matchMedia('(max-width: 900px)');

/**
 * Narrow screens stack the white intro over the form, so the sky's white fade runs top to bottom, across the whole gap
 * between them: clear just under the intro's last line, fully white just above the form's title, wherever the form
 * starts (it moves with the screen's height and
 * with the form shown: sign in, create account, reset). A fixed share of the page's height put the form's black title
 * on the blue on some screens.
 */
function stackedFade() {
  const section = q('.signin')!.getBoundingClientRect();
  const h = section.height || 1;
  // The intro's last line: create account's tracker under the words once it shows, else the words.
  const tracker = q<HTMLElement>('.signin__intro .sprog');
  const lede = (tracker && !tracker.hidden ? tracker : q('.signin__lede')!).getBoundingClientRect();
  // The top of whichever form is showing (the others are hidden): its title, or the team step's "Skip this step" above
  // it; the panel's top if none is laid out yet.
  const title = qa<HTMLElement>('.signin__panel :is(.sform__skip, .sform__title)').find((t) => t.offsetParent);
  const top = (title ?? q('.signin__panel')!).getBoundingClientRect().top;
  const to = (top - section.top - 8) / h;
  const from = Math.min((lede.bottom - section.top + 4) / h, to - 0.02);
  return { from, to, axis: 'y' as const };
}

boot({
  page: 'signin',
  render,
  init: ({ reduce, revealed }) => {
    const section = q('.signin')!;
    /**
     * The sky's white fade. Side by side: Figma's, clear at 18.7% across to #FEFEFE at 54.4%, its end moving with the
     * white panel's edge as create account's later steps grow it (and a little shorter, as in Figma 2477:6891), over
     * the whole screen at the end. Stacked: top to bottom (stackedFade), all white at the end.
     */
    const fadeNow = () => {
      if (narrow.matches) {
        const f = stackedFade();
        const k = layout.full;
        return { from: f.from + (-0.3 - f.from) * k, to: f.to * (1 - k), axis: 'y' as const };
      }
      const vw = section.clientWidth || 1;
      const { narrowW, w } = panelWidth(vw);
      const to = 0.54444 - (w - narrowW) / vw;
      return { from: to - (0.35729 - 0.05729 * layout.wide), to, axis: 'x' as const };
    };
    const clouds = initClouds(section, q<HTMLCanvasElement>('.signin__sky')!, 'signin--sky', reduce, SKY_HERO, {
      // Figma runs Moving blobs over the whole frame at full strength, after the sky's white fade.
      bubbles: { params: HERO_BUBBLES, intensity: 1 },
      fade: fadeNow,
    });
    // The CSS copy of the fade (shown until the sky's first frame) follows the same stops.
    const cssFade = q<HTMLElement>('.signin__fade')!;
    const syncCssFade = () => {
      if (!narrow.matches && !layout.wide && !layout.full) return void (cssFade.style.background = '');
      const { from, to, axis } = fadeNow();
      cssFade.style.background = `linear-gradient(${axis === 'x' ? 90 : 180}deg, transparent ${(from * 100).toFixed(2)}%, var(--color-bg-join) ${(to * 100).toFixed(2)}%)`;
    };
    syncCssFade();
    new ResizeObserver(syncCssFade).observe(section);
    const registerFlow = initRegister({
      animate: !reduce,
      stacked: () => narrow.matches,
      onLayout: () => {
        syncCssFade();
        clouds?.redraw();
      },
    });
    const resetReset = initForms(!reduce, (p) => registerFlow.start(p));
    initViews(!reduce, resetReset, () => registerFlow.reset());
    if (reduce) return;

    const intro = qa('.signin__logo, .signin__headline span, .signin__lede');
    const fields = qa('.sview:not([hidden]) .sform:not([hidden]) > *');
    gsap.set([...intro, ...fields], { autoAlpha: 0, y: 30 });
    revealed.then(() => {
      gsap
        .timeline({ defaults: { ease: 'expo.out', duration: 1.1 } })
        .to(intro, { autoAlpha: 1, y: 0, stagger: 0.07 }, 0)
        .to(fields, { autoAlpha: 1, y: 0, stagger: 0.05 }, 0.15);
    });
  },
});
