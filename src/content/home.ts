/**
 * Home copy, from brief v2.2 section 3.3, set into the existing sections (no new sections, labels or buttons).
 */

export const hero = {
  lineOne: 'Recruitment.',
  lineTwo: 'Running at scale.',
  /** The brief's one sub, split across the hero's two lines. "Microsoft Copilot" in full on its first mention. */
  subhead: 'The ATS and CRM recruitment teams use to find candidates, manage clients and make placements.',
  support: ['With AI built in, and now inside Claude, ChatGPT and Microsoft Copilot.'],
  primary: 'Book a demo',
  secondary: 'View pricing',
};

/** Second section (Figma node 2364:777): the headline, and the angled marquee under it. */
export const system = {
  lineOne: 'Everything recruiters do.',
  lineTwo: 'Running inside one system.',
  body: 'Candidates, clients, jobs, email, calendar, pipelines, reporting and revenue in one place. No spreadsheets on the side. No second system to keep in sync.',
  loop: 'Source. Engage. Place.',
};

export type Act = {
  id: 'source' | 'engage' | 'place';
  number: string;
  label: string;
  headline: string;
  paragraphs: string[];
  chips: string[];
};

export const acts: Act[] = [
  {
    id: 'source',
    number: '01',
    label: 'Source',
    headline: 'Find the right candidate in the database you already have.',
    paragraphs: [
      'Most recruitment databases become graveyards of old CVs.',
      'Ditto keeps every profile current and searchable, with an AI summary and a full history of every call, email and submission. Paste a client’s job spec and Scout, Ditto’s agentic AI search, finds the people who fit, even when their CVs use different words.',
    ],
    chips: ['Agentic AI search', '1-click job ads', 'All job boards', 'Smart qualifiers', 'Editable matching'],
  },
  {
    id: 'engage',
    number: '02',
    label: 'Engage',
    headline: 'Keep every candidate moving.',
    paragraphs: [
      'Placements are won or lost between first contact and final decision.',
      'Email, calendar, interviews, notes and pipeline stages live in one workflow the whole team can see. AI scores applicants against the job, drafts outreach and summarises profiles, so recruiters spend their time on conversations.',
    ],
    chips: ['Custom pipelines', 'Google + Microsoft', 'Talent pools', 'Branded CVs', 'Built-in sales CRM'],
  },
  {
    id: 'place',
    number: '03',
    label: 'Place',
    headline: 'See how work turns into revenue.',
    paragraphs: [
      'A placement is the result of hundreds of small actions.',
      'Ditto connects pipeline activity to placements, fees and targets, per recruiter and per team. Owners and managers see what is working without asking for a report.',
    ],
    chips: ['Faster placements', 'Advertising ROI', 'Financial reporting', 'Team targets', 'After-care'],
  },
];

export const ai = {
  title: 'Practical AI that recruiters can trust',
  description: 'Ditto uses AI where it saves time: search, matching, job ads and summaries. You review and decide at every step.',
  cards: [
    {
      title: 'Find the right people',
      copy: 'Scout searches your database by what you mean, not only keywords. CVs are parsed on upload and applicants scored against each job.',
    },
    {
      title: 'Writing done for you',
      copy: 'Job ads from a brief, candidate summaries your way, smart rewriting for any message, and meeting notes added to the candidate.',
    },
    {
      title: 'Run Ditto from your AI tools',
      copy: 'With MCP, Claude, ChatGPT and Copilot read and write in Ditto. Custom reports, team metrics, bulk scheduling and more.',
    },
  ],
  /** Under the cards: the full list is on the Product page's Source / Engage / Place features. */
  cta: 'See every feature',
};

export const cta = {
  lineOne: 'Ready to run your desk',
  lineTwo: 'on Ditto?',
  copy: 'Book a guided demo and watch a job spec become a shortlist.',
  button: 'Book a demo',
};

export const footer = {
  tagline: 'Source. Engage. Place. One platform.',
  links: ['Product', 'Pricing', 'About', 'FAQ', 'Contact', 'Terms'],
  legal: `© ${new Date().getFullYear()} Ditto. All rights reserved.`,
};
