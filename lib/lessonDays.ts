/**
 * The lesson days the server creates for these settings: from the start date for `months` months,
 * odd = Mon/Wed/Fri, even = Tue/Thu/Sat, everyday = Mon-Fri or Mon-Sat. Dates are YYYY-MM-DD.
 */
export function lessonDays(start: string, months: number, parity: 'odd' | 'even' | 'everyday', weekdays?: 'mon-fri' | 'mon-sat') {
  const wanted = parity === 'odd' ? [1, 3, 5] : parity === 'even' ? [2, 4, 6] : weekdays === 'mon-fri' ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6];
  const [y, m, d] = start.split('-').map(Number);
  // Same day next months, held at the month's last day (31 Jan + 1 month = 28 Feb).
  const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  const end = Date.UTC(y, m - 1 + months, Math.min(d, last));
  const out: string[] = [];
  for (let t = Date.UTC(y, m - 1, d); t < end; t += 86_400_000) {
    const day = new Date(t);
    if (wanted.includes(day.getUTCDay())) out.push(day.toISOString().slice(0, 10));
  }
  return out;
}
