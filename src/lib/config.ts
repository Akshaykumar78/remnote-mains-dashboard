/** Everything about this plan that is a decision rather than code. */

/** The knowledge base the dashboard and planner work on. */
export const MAINS_FINAL = '6b2d45f926e5e7d341bfb352';
/** Folder pages also get their look in the older Mains base. Nothing happens anywhere else. */
export const LOOK_KBS = ['6a9b90e323a04cb8a69a0355', MAINS_FINAL];

export type Tier = 'must' | 'should' | 'light';
export const TIERS: Tier[] = ['must', 'should', 'light'];
export const TIER_NAME: Record<Tier, string> = { must: 'Must', should: 'Should', light: 'Light' };

export type Size = 'short' | 'normal' | 'long';
/** Cards in one day, revision included. */
export const SIZES: Record<Size, number> = { short: 10, normal: 50, long: 75 };

export const PLAN = {
  exam: '2027-06-01',
  /** Share of a day kept for new cards: 30 of 50. */
  newShare: 0.6,
  /** Share of the new cards that goes to Must topics while there is room for everything. */
  mustShare: 0.7,
  /** Share of the revision that weak Must cards may take while other topics wait for their turn. */
  weakShare: 0.3,
  daysPerWeek: 5,
  /** Before the exam: no new cards, only Must and weak ones. */
  finalDays: 10,
  /** Cards expected in the base once every subject is in. */
  target: 3000,
  /** After this many days without a card, the first day back is half a day. */
  restartAfter: 4,
  /** The study rate is measured, not assumed, from this many days into the plan. */
  measureAfter: 14,
  /** A folder with more cards than this is planned heading by heading. */
  topicMax: 40,
  /** Share of a topic's cards that must be strong for the topic to count as strong. */
  strongShare: 0.8,
  /** Cards are timed from this many reviews on; until then one minute each. */
  timedReviews: 50,
};

/** Subjects UPSC sets, with their marks a year (average of 2022 to 2026) and where they start in the plan. */
export interface Subject {
  name: string;
  paper: string;
  marks: number;
  tier: Tier | 'asked';
  match: RegExp;
}
/** 'asked': Should when a topic was asked in at least two different years, otherwise Light. */
export const SUBJECTS: Subject[] = [
  { name: 'Polity', paper: 'GS 2', marks: 118, tier: 'must', match: /polity/i },
  { name: 'Governance', paper: 'GS 2', marks: 43, tier: 'must', match: /governance/i },
  { name: 'Social Justice', paper: 'GS 2', marks: 39, tier: 'must', match: /social justice/i },
  { name: 'Ethics', paper: 'GS 4', marks: 250, tier: 'must', match: /ethics/i },
  { name: 'Society', paper: 'GS 1', marks: 83, tier: 'should', match: /society/i },
  { name: 'Geography', paper: 'GS 1', marks: 89, tier: 'asked', match: /geography/i },
  { name: 'History', paper: 'GS 1', marks: 75, tier: 'asked', match: /history|art (&|and) culture/i },
  { name: 'Internal Security', paper: 'GS 3', marks: 50, tier: 'asked', match: /internal security/i },
  { name: 'Agriculture', paper: 'GS 3', marks: 47, tier: 'asked', match: /agriculture/i },
  { name: 'Disaster Management', paper: 'GS 3', marks: 15, tier: 'asked', match: /disaster/i },
  { name: 'Economy', paper: 'GS 3', marks: 52, tier: 'asked', match: /econom/i },
  { name: 'Environment', paper: 'GS 3', marks: 49, tier: 'asked', match: /environment/i },
  { name: 'Science and Technology', paper: 'GS 3', marks: 40, tier: 'asked', match: /science|s ?& ?t\b/i },
  { name: 'International Relations', paper: 'GS 2', marks: 49, tier: 'asked', match: /international relations/i },
];
export const subjectOf = (name: string): Subject | undefined => SUBJECTS.find((s) => s.match.test(name));
