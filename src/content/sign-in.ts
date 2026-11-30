import { appUrl } from './shared';

/** Sign-in page copy (Figma 2385:1678 default, 2385:1037 active, 2385:862 errors). */
export const intro = {
  titleOne: 'Recruitment.',
  titleTwo: 'Running at scale.',
  body: 'The operating system behind high-performing recruitment teams.',
};

export const form = {
  title: 'Sign in',
  subtitle: 'Access your Ditto workspace.',
  email: { label: 'Work Email', placeholder: 'you@company.com' },
  password: { label: 'Password', placeholder: 'Enter your password', show: 'Show', hide: 'Hide' },
  remember: 'Remember me',
  forgot: 'Forgot Password?',
  submit: 'Sign in',
  submitting: 'Signing in…',
  newHere: 'New to Ditto?',
  register: 'Create an account',
};

/** Reset password: the work email, then the emailed code and a new password, then done. */
export const reset = {
  request: {
    title: 'Reset password',
    subtitle: 'Enter your work email and we’ll send you a verification code.',
    submit: 'Send code',
    submitting: 'Sending…',
  },
  verify: {
    title: 'Check your email',
    subtitle: 'We sent a verification code to',
    code: { label: 'Verification code', placeholder: '6-digit code' },
    password: { label: 'New password', placeholder: 'At least 8 characters' },
    confirm: { label: 'Confirm new password', placeholder: 'Type it again' },
    submit: 'Reset password',
    submitting: 'Resetting…',
    resend: 'Send a new code',
    resent: 'New code sent',
  },
  done: {
    title: 'Password updated',
    subtitle: 'You can now sign in with your new password.',
    submit: 'Sign in',
  },
  back: 'Back to sign in',
};

/** Create an account: name and surname, work email, and a password typed twice. */
export const register = {
  title: 'Create account',
  subtitle: 'Set up your Ditto workspace.',
  firstName: { label: 'Name', placeholder: 'Jane' },
  lastName: { label: 'Surname', placeholder: 'Smith' },
  confirm: { label: 'Confirm password', placeholder: 'Type it again' },
  password: { label: 'Password', placeholder: 'At least 8 characters' },
  /** The agreement checkbox before "Create account": its words around the two links (which open in a new tab). */
  terms: { before: 'I agree to Ditto’s', terms: 'Terms of Service', and: 'and', privacy: 'Privacy Policy', after: '.' },
  submit: 'Create account',
  submitting: 'Creating account…',
  haveAccount: 'Already have an account?',
  signIn: 'Sign in',
};

/**
 * Create account's later steps (Figma 2477:6942, 2477:6891, 2478:8018, 2478:8226): confirm the email with a code, the
 * business's details, invite the team, then done. The tracker at the top names the four steps.
 */
export const steps = {
  label: 'Account setup',
  items: ['Account details', 'Email Confirmation', 'Business Details', 'Invite your team'],
};

/** The left side's words from the business details on (the white has grown over most of the sky). */
/** (The line breaks where Figma's does, so "high-performing" stays whole.) */
export const almost = { title: 'Almost there.', body: 'The operating system behind\nhigh-performing recruitment teams.' };

export const otp = {
  title: 'Confirming your email',
  sentTo: 'We’ve sent a 6-digit code to',
  label: 'Verification code',
  digit: (n: number) => `Digit ${n} of 6`,
  expires: 'Code expires in',
  expired: 'This code has expired. Resend a new one below.',
  /** How long a code lasts (minutes). */
  minutes: 15,
  resendAsk: 'Didn’t receive the code?',
  resend: 'Resend code.',
  resent: 'New code sent',
  submit: 'Confirm',
  submitting: 'Confirming…',
};

export const business = {
  title: 'Business details',
  subtitle: 'Tell us about the business behind this account',
  company: 'Company Information',
  name: { label: 'Business Name', placeholder: 'Acme Recruitment' },
  website: { label: 'Business Website', placeholder: 'www.acme.com' },
  country: { label: 'Country', placeholder: 'Select country' },
  city: { label: 'City', placeholder: 'Select country first', choose: 'Select city', other: 'Other', otherPlaceholder: 'Type your city' },
  compliance: 'Compliance and Finance',
  registration: { label: 'Business Registration Number', placeholder: 'Optional' },
  tax: { label: 'Business Tax Number', placeholder: 'Optional' },
  financeName: { label: 'Finance Contact Person', placeholder: 'Optional' },
  financeEmail: { label: 'Finance Contact Email', placeholder: 'Optional' },
  back: 'Back',
  submit: 'Confirm',
};

export const team = {
  title: 'Invite your team',
  subtitle: 'Add the people who should have access to Ditto. You can invite as many users as you need.',
  skip: 'Skip this step',
  heading: 'Add a team member',
  firstName: { label: 'First Name', placeholder: 'Jane' },
  lastName: { label: 'Last Name', placeholder: 'Doe' },
  email: { label: 'Email address', placeholder: 'jane@company.com' },
  add: '+ User',
  save: 'Save user',
  added: (n: number) => `${n} user${n === 1 ? '' : 's'} added`,
  note: 'These users will receive an email invite to join your Ditto workspace.',
  edit: 'Edit',
  remove: 'Remove',
  back: 'Back',
  submit: 'Finish',
};

/** The end (Figma 2482:2): the words, each step ticked off in turn, then the way in. */
export const done = {
  steps: [
    { title: 'Account details', status: 'Completed' },
    { title: 'Email Confirmation', status: 'Verified' },
    { title: 'Business Details', status: 'Completed' },
    { title: 'Invite your team members', status: 'Completed' },
  ],
  /** The team step's status when it was skipped. */
  skipped: 'Skipped',
  title: 'Everything has been configured.',
  body: 'You can now launch Ditto and start scaling your business!',
  launch: 'Launch Ditto',
};

export const errors = {
  email: 'You must enter a valid email',
  businessName: 'Enter your business name',
  website: 'Enter your business website (like www.acme.com)',
  country: 'Choose your country',
  city: 'Choose your city',
  duplicate: 'This person is already on the list',
  otp: 'Enter the 6-digit code from the email',
  password: 'Password is too short - must be at least 8 chars.',
  firstName: 'Enter your name',
  lastName: 'Enter your surname',
  /** Invite your team: the person being added, not you. */
  theirFirstName: 'Enter their first name',
  theirLastName: 'Enter their last name',
  confirm: 'Passwords don’t match',
  match: 'Passwords match',
  code: 'Enter the 6-digit code from the email',
  terms: 'Agree to the Terms of Service and Privacy Policy to continue',
};

export const PASSWORD_MIN = 8;

/**
 * Where the details go. Sign in posts straight to the app, which does the work; the marketing site never handles a
 * password itself. All of these are assumptions until the app team confirms them. Reset password and create account's
 * steps (account, email code, business, team) have no endpoints yet, so they run on the page without sending anything;
 * the last step's "Launch Ditto" opens the app. (`register` is kept for when create account is wired up.)
 */
export const endpoints = {
  signIn: `${appUrl}/login`,
  register: `${appUrl}/register`,
};

/** The three screens' addresses (one page, sign-in.html, with reset-password.html and register.html as entries). */
export const routes = { signin: '/sign-in', reset: '/reset-password', register: '/register' } as const;
