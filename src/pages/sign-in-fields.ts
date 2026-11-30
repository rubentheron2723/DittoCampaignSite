import { errors, form } from '../content/sign-in';
import { esc } from '../shared/mark';
import { gsap, q } from '../animations/gsap';

/** The form pieces shared by sign in, reset password and every step of create account. */

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const still = window.matchMedia('(prefers-reduced-motion: reduce)');

/**
 * Sets a field's message (error, or "Passwords match"). One appearing or going opens or closes its line smoothly (its
 * height, and the gap before it, then the words fade), so the form around it glides rather than jumps: it's centred
 * on the page, so a line arriving at once shifted everything by half a line in a single frame. `instant` for clearing a
 * form that's being left.
 */
export function say(p: HTMLElement, text: string, instant = false) {
  const now = p.dataset.say ?? p.textContent ?? '';
  if (now === text) return;
  p.dataset.say = text;
  if (instant || still.matches) {
    gsap.killTweensOf(p);
    gsap.set(p, { clearProps: 'height,marginTop,opacity,overflow' });
    p.textContent = text;
    return;
  }
  // The gap the line brings with it (its container's), opened and closed with it.
  const gap = -(parseFloat(getComputedStyle(p.parentElement!).rowGap) || 0);
  if (text && now) {
    // One message for another: just the words.
    p.textContent = text;
    gsap.fromTo(p, { opacity: 0.35 }, { opacity: 1, duration: 0.25, ease: 'power1.out', overwrite: true, clearProps: 'opacity' });
    return;
  }
  if (text) {
    p.textContent = text;
    gsap.fromTo(
      p,
      { height: 0, marginTop: gap, opacity: 0, overflow: 'hidden' },
      { height: 'auto', marginTop: 0, opacity: 1, duration: 0.4, ease: 'power3.out', overwrite: true, clearProps: 'height,marginTop,opacity,overflow' },
    );
    return;
  }
  gsap.to(p, {
    height: 0, marginTop: gap, opacity: 0, overflow: 'hidden', duration: 0.3, ease: 'power2.inOut', overwrite: true,
    onComplete: () => {
      p.textContent = '';
      gsap.set(p, { clearProps: 'height,marginTop,opacity,overflow' });
    },
  });
}

/** One labelled glass field; `show` adds the Show / Hide button for a password. */
export function field(id: string, name: string, label: string, placeholder: string, type: string, extra = '', show = false) {
  return `<div class="sfield" data-field="${name}">
    <label class="sfield__label" for="${id}">${esc(label)}</label>
    <div class="sfield__box">
      <input class="sfield__input" id="${id}" name="${name}" type="${type}" placeholder="${esc(placeholder)}" aria-describedby="${id}-error" ${extra} />
      ${show ? `<button class="sfield__show" type="button" aria-controls="${id}" aria-pressed="false">${esc(form.password.show)}</button>` : ''}
    </div>
    <p class="sfield__error" id="${id}-error"></p>
  </div>`;
}

/**
 * A form's checks: each field's own (a message when it's wrong, '' when right). A field is checked as you leave it
 * (once it has something in it), and from then on as you type; everything is checked on submit. A password and its
 * confirmation are checked together: the confirmation as soon as it's as long as the password, again whenever the
 * password changes, and "Passwords match" shows once they do. Returns whether it all passed (focusing the first field
 * that didn't). A dropdown (shared/select.ts) is checked when it changes.
 */
export function checker(el: HTMLElement, checks: Record<string, () => string>) {
  const input = (name: string) => q<HTMLInputElement>(`[data-field="${name}"] :is(.sfield__input, .select__input)`, el)!;
  const names = Object.keys(checks);
  const touched = new Set<string>();
  const paired = names.includes('password') && names.includes('confirm');
  const validate = (name: string) => {
    const message = checks[name]();
    const f = q(`[data-field="${name}"]`, el)!;
    const ok = !message && name === 'confirm' && paired && input('confirm').value ? errors.match : '';
    say(q('.sfield__error', f)!, message || ok);
    f.classList.toggle('is-invalid', !!message);
    f.classList.toggle('is-ok', !!ok);
    input(name).setAttribute('aria-invalid', String(!!message));
    return !message;
  };
  names.forEach((name) => {
    const i = input(name);
    if (i.type === 'hidden') {
      i.addEventListener('change', () => {
        touched.add(name);
        validate(name);
      });
      return;
    }
    i.addEventListener('blur', () => {
      if (!i.value) return;
      touched.add(name);
      validate(name);
    });
    i.addEventListener('input', () => {
      // The confirmation is checked once it's as long as the password (not a mismatch at every letter before that).
      if (name === 'confirm' && paired && i.value.length >= input('password').value.length) touched.add(name);
      if (touched.has(name)) validate(name);
      // A changed password re-checks a confirmation already typed.
      if (name === 'password' && paired && (touched.has('confirm') || input('confirm').value)) {
        if (input('confirm').value.length >= i.value.length) touched.add('confirm');
        if (touched.has('confirm')) validate('confirm');
      }
    });
  });
  return {
    input,
    /** Shows a message on one field from outside its own check (e.g. "already on the list"). */
    fail(name: string, message: string) {
      const f = q(`[data-field="${name}"]`, el)!;
      say(q('.sfield__error', f)!, message);
      f.classList.add('is-invalid');
      input(name).setAttribute('aria-invalid', 'true');
      input(name).focus();
    },
    all() {
      names.forEach((name) => touched.add(name));
      const bad = names.filter((name) => !validate(name));
      if (bad.length) {
        const first = input(bad[0]);
        // A dropdown's value is hidden: focus its button (or the field's own typing box).
        const control = first.type === 'hidden' ? q<HTMLElement>('.select__button:not(:disabled), .sfield__input:not([type="hidden"])', first.closest('[data-field]')!) : first;
        control?.focus();
      }
      return !bad.length;
    },
    reset() {
      touched.clear();
      names.forEach((name) => {
        const f = q(`[data-field="${name}"]`, el)!;
        say(q('.sfield__error', f)!, '', true);
        f.classList.remove('is-invalid', 'is-ok');
        input(name).removeAttribute('aria-invalid');
      });
    },
  };
}

/**
 * A submit button's busy state, restored if the page comes back from the back/forward cache. (`is-busy` keeps a
 * gated button blue while it's disabled for the wait.)
 */
export function busy(button: HTMLButtonElement, label: string) {
  const was = button.textContent;
  button.disabled = true;
  button.classList.add('is-busy');
  button.textContent = label;
  const restore = () => {
    button.disabled = false;
    button.classList.remove('is-busy');
    button.textContent = was;
  };
  window.addEventListener('pageshow', (ev) => ev.persisted && restore(), { once: true });
  return restore;
}
