/** Calendar days are 'YYYY-MM-DD' in the phone's own time zone. */
export type Day = string;

const two = (n: number) => String(n).padStart(2, '0');
export const dayOf = (d: Date): Day => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

/** The moment a clock time such as '21:30' happens on a day. */
export function at(day: Day, time = '00:00'): Date {
  const [y, m, d] = day.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, min);
}

export function addDays(day: Day, n: number): Day {
  const d = at(day, '12:00');
  d.setDate(d.getDate() + n);
  return dayOf(d);
}

export const weekday = (day: Day) => at(day, '12:00').getDay();
export const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && dayOf(at(s, '12:00')) === s;
