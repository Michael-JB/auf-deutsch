// Calendar helpers. A "learning day" starts at 4am local time (as in Anki),
// so a late-night session still counts towards the day you started it.

import { DAY_MS } from "./fsrs.js";

const ROLLOVER_HOUR = 4;

/** Start (ms) of the learning day containing `ms`. */
export function dayStart(ms) {
  const d = new Date(ms);
  if (d.getHours() < ROLLOVER_HOUR) d.setDate(d.getDate() - 1);
  d.setHours(ROLLOVER_HOUR, 0, 0, 0);
  return d.getTime();
}

/** `ms` shifted by whole calendar days (DST-safe). */
export function addDays(ms, days) {
  const d = new Date(ms);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

/** "YYYY-MM-DD" of the learning day containing `ms`. */
export function dayKey(ms) {
  const d = new Date(dayStart(ms));
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Whole learning days from `a` to `b`. */
export function daysBetween(a, b) {
  return Math.round((dayStart(b) - dayStart(a)) / DAY_MS);
}
