/** Everything about this plan that is a decision rather than code. */

/** The knowledge base the dashboard works on. */
export const MAINS_FINAL = '6b2d45f926e5e7d341bfb352';
/** Its folders GS 1, GS 2, GS 3 and Ethics: any one of them shows that this base is open. */
export const GS_FOLDERS = ['mxdckgHLh5MvndjIj', '4PhHNfVh34SVLpxwF', 'kOtoJixqm1mBI1c2M', 'xIBwBOXLflJV5Rq0J'];
/** Folder pages also get their look in the older Mains base. Nothing happens anywhere else. */
export const LOOK_KBS = ['6a9b90e323a04cb8a69a0355', MAINS_FINAL];

export const PLAN = {
  /** The Monday of the week these cards were first practised. */
  start: '2026-12-21',
  exam: '2027-06-01',
  /** Past questions to write each day, from this day on. */
  writeFrom: '2027-01-01',
  answers: 10,
  /** A folder with more cards than this is planned heading by heading. */
  topicMax: 40,
  /** Cards are timed from this many reviews on; until then one minute each. */
  timedReviews: 50,
};

/** RemNote saves the last answer a moment after it was given. */
export const SETTLE_MS = 700;

/** The three lengths of a day. Half is revision, half is new. */
export const SIZES = { 'Show up': 20, 'Step up': 40, 'All in': 50 } as const;
export type Size = keyof typeof SIZES;
export const USUAL: Size = 'All in';

/** New cards come from these in equal parts; GS 4 only when it is chosen. */
export const DAILY = ['GS 1', 'GS 2', 'GS 3'];
export const PAPERS = [...DAILY, 'GS 4'];

export type Tier = 'must' | 'should' | 'light';
/** Subjects UPSC sets, with the order in which their topics are read. */
export interface Subject {
  name: string;
  paper: string;
  tier: Tier | 'asked';
  match: RegExp;
}
/** 'asked': should when a topic was asked in at least two different years, otherwise light. */
export const SUBJECTS: Subject[] = [
  { name: 'Polity', paper: 'GS 2', tier: 'must', match: /polity/i },
  { name: 'Governance', paper: 'GS 2', tier: 'must', match: /governance/i },
  { name: 'Social Justice', paper: 'GS 2', tier: 'must', match: /social justice/i },
  { name: 'Ethics', paper: 'GS 4', tier: 'must', match: /ethics/i },
  { name: 'Society', paper: 'GS 1', tier: 'should', match: /society/i },
  { name: 'Geography', paper: 'GS 1', tier: 'asked', match: /geography/i },
  { name: 'History', paper: 'GS 1', tier: 'asked', match: /history|art (&|and) culture/i },
  { name: 'Internal Security', paper: 'GS 3', tier: 'asked', match: /internal security/i },
  { name: 'Agriculture', paper: 'GS 3', tier: 'asked', match: /agriculture/i },
  { name: 'Disaster Management', paper: 'GS 3', tier: 'asked', match: /disaster/i },
  { name: 'Economy', paper: 'GS 3', tier: 'asked', match: /econom/i },
  { name: 'Environment', paper: 'GS 3', tier: 'asked', match: /environment/i },
  { name: 'Science and Technology', paper: 'GS 3', tier: 'asked', match: /science|s ?& ?t\b/i },
  { name: 'International Relations', paper: 'GS 2', tier: 'asked', match: /international relations/i },
];
export const subjectOf = (name: string): Subject | undefined => SUBJECTS.find((s) => s.match.test(name));
