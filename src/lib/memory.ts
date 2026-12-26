/** How well a card is likely to be remembered: FSRS, the model RemNote schedules with, at its default weights. */
import { daysBetween } from './days';

export const NAMES = ['Forgot', 'Partially recalled', 'Recalled with effort', 'Easily recalled'];
export const SHORT = ['Forgot', 'Partial', 'Effort', 'Easy'];
/** RemNote's score -> 0 Forgot … 3 Easily recalled */
const GRADE: Record<string, number> = { 0: 0, 0.5: 1, 1: 2, 1.5: 3 };
export const gradeOf = (score: number): number => GRADE[score] ?? 0;

export interface Mem {
  /** stability in days */
  S: number;
  /** difficulty, 1 to 10 */
  D: number;
  /** the last answer, 0 to 3 */
  g: number;
  /** last study day */
  last: string;
}
const w = [0.4072, 1.1829, 3.1262, 15.4722, 7.2102, 0.5316, 1.0651, 0.0234, 1.616, 0.1544, 1.0824, 1.9813, 0.0953, 0.2975, 2.2042, 0.2407, 2.9466];
const startD = (g: number) => Math.min(10, Math.max(1, w[4] - Math.exp(w[5] * (g - 1)) + 1));

/** The chance, 0 to 1, that the card is still remembered on `day`. */
export const recall = (m: Mem, day: string): number => (1 + ((19 / 81) * Math.max(0, daysBetween(m.last, day))) / m.S) ** -0.5;

export function answer(m: Mem | null, grade: number, day: string): Mem {
  const g = grade + 1;
  if (!m) return { S: w[g - 1], D: startD(g), g: grade, last: day };
  const r = recall(m, day);
  const S =
    g === 1
      ? Math.min(m.S, w[11] * m.D ** -w[12] * ((m.S + 1) ** w[13] - 1) * Math.exp(w[14] * (1 - r)))
      : m.S * (1 + Math.exp(w[8]) * (11 - m.D) * m.S ** -w[9] * (Math.exp(w[10] * (1 - r)) - 1) * (g === 2 ? w[15] : g === 4 ? w[16] : 1));
  const D = w[7] * startD(4) + (1 - w[7]) * (m.D - (w[6] * (g - 3) * (10 - m.D)) / 9);
  return { S: Math.max(S, 0.1), D: Math.min(10, Math.max(1, D)), g: grade, last: day };
}
