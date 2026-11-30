import { errors, form } from '../content/sign-in';
import { esc } from '../shared/mark';
import { q } from '../animations/gsap';

/** The form pieces shared by sign in, reset password and every step of create account. */

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
    q('.sfield__error', f)!.textContent = message || ok;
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
      q('.sfield__error', f)!.textContent = message;
      f.classList.add('is-invalid');
      input(name).setAttribute('aria-invalid', 'true');
      input(name).focus();
    },
    all() {
      names.forEach((name) => touched.add(name));
      const bad = names.filter((name) => !validate(name));
      if (bad.length) {
        const first = input(bad[0]);
        // A dropdown's value is hidden: focus its button.
        (first.type === 'hidden' ? q<HTMLElement>('.select__button', first.closest('[data-select]')!)! : first).focus();
      }
      return !bad.length;
    },
    reset() {
      touched.clear();
      names.forEach((name) => {
        const f = q(`[data-field="${name}"]`, el)!;
        q('.sfield__error', f)!.textContent = '';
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
