// Progress numbers derived from the replayed cards.

import { KNOWN_STABILITY_DAYS, cardStatus } from "./model.js";
import { addDays, dayKey, dayStart } from "./time.js";

/** Words only: past and sentence cards are not counted. */
export function countByStatus(cards) {
  const counts = { new: 0, learning: 0, known: 0 };
  for (const card of cards.values()) if (card.kind === "word") counts[cardStatus(card)]++;
  return counts;
}

/** Map of "YYYY-MM-DD" → number of reviews that day. */
export function reviewsPerDay(cards) {
  const perDay = new Map();
  for (const card of cards.values()) {
    for (const r of card.reviews) perDay.set(dayKey(r.at), (perDay.get(dayKey(r.at)) ?? 0) + 1);
  }
  return perDay;
}

/** Consecutive days with at least one review, ending today (or yesterday). */
export function streak(perDay, now) {
  let day = dayStart(now);
  if (!perDay.has(dayKey(day))) day = addDays(day, -1); // today not done yet
  let n = 0;
  while (perDay.has(dayKey(day))) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

/** Known words at the end of each of the last `days` days: [{ day, known }], oldest first. */
export function knownOverTime(cards, now, days = 90) {
  const ends = [];
  for (let i = days - 1; i >= 0; i--) ends.push(addDays(dayStart(now), -i + 1));
  const known = new Array(days).fill(0);
  for (const card of cards.values()) {
    if (card.kind !== "word") continue;
    let r = 0;
    let stability = 0;
    ends.forEach((end, i) => {
      while (r < card.reviews.length && card.reviews[r].at < end) stability = card.reviews[r++].stability;
      if (stability >= KNOWN_STABILITY_DAYS) known[i]++;
    });
  }
  return ends.map((end, i) => ({ day: dayKey(end - 1), known: known[i] }));
}

/** Cards due on the day after `now`. */
export function dueTomorrow(cards, now) {
  const start = addDays(dayStart(now), 1);
  const end = addDays(start, 1);
  let n = 0;
  for (const c of cards.values()) if (c.due >= start && c.due < end) n++;
  return n;
}
