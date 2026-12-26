/** Study days as 'YYYY-MM-DD'. A day ends at 4 am, so a late night still counts for the evening it began in. */
const DAY = 86_400_000;
const ENDS_AT = 4;
const pad = (n: number) => String(n).padStart(2, '0');

export function dayOf(ms: number): string {
  const d = new Date(ms - ENDS_AT * 3_600_000);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
const utc = (day: string) => Date.parse(`${day}T00:00:00Z`);
export const addDays = (day: string, n: number): string => new Date(utc(day) + Math.round(n) * DAY).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string): number => Math.round((utc(to) - utc(from)) / DAY);
/** 0 = Monday … 6 = Sunday */
export const weekday = (day: string): number => (new Date(utc(day)).getUTCDay() + 6) % 7;
export const mondayOf = (day: string): string => addDays(day, -weekday(day));
/** The last moment of a study day. */
export function endOf(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d + 1, ENDS_AT).getTime() - 1;
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const longDate = (day: string, year = false): string => {
  const [y, m, d] = day.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}${year ? ` ${y}` : ''}`;
};
/** '' when never */
export const ago = (day: string, today: string): string => {
  if (!day) return '';
  const n = daysBetween(day, today);
  return n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`;
};
