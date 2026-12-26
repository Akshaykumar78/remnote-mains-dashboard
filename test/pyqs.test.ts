import { expect, it } from 'vitest';
import { pyqsOf } from '../src/lib/pyqs';
import { snap, topic } from './base';

const DAY = '2027-01-11';
it('a topic made anew keeps its past questions, also one shown under another subject', () => {
  const s = snap(DAY, { 'GS - 3/Energy, water, farming and industry/Solar energy': 2, 'GS -1/Modern History/Leaders': 2 });
  expect(topic(s, 'Solar energy').subject).toBe('Environment');
  expect(pyqsOf(topic(s, 'Solar energy')).length).toBeGreaterThan(0);
  expect(pyqsOf(topic(s, 'Leaders')).length).toBeGreaterThan(0);
});
it('a topic that has grown into its headings keeps them too', () => {
  const whole = pyqsOf(topic(snap(DAY, { 'GS-2/Polity/Judiciary': 5 }), 'Judiciary'));
  const s = snap(DAY, { 'GS-2/Polity/Judiciary/Judicial review': 25, 'GS-2/Polity/Judiciary/Appointments': 20 });
  expect(whole.length).toBeGreaterThan(10);
  expect(pyqsOf(topic(s, 'Judicial review'))).toEqual(whole);
});
