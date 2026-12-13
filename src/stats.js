// Progress numbers derived from the replayed cards.

import { KNOWN_STABILITY_DAYS, cardStatus } from "./model.js";
import { addDays, dayKey, dayStart } from "./time.js";

export function countByStatus(cards) {
  const counts = { new: 0, learning: 0, known: 0, hidden: 0 };
  for (const card of cards.values()) counts[cardStatus(card)]++;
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

/**
 * Number of known words at the end of each of the last `days` days, oldest
 * first: [{ day: "YYYY-MM-DD", known }].
 */
export function knownOverTime(cards, now, days = 90) {
  const ends = [];
  for (let i = days - 1; i >= 0; i--) ends.push(addDays(dayStart(now), -i + 1));
  const known = new Array(days).fill(0);
  for (const card of cards.values()) {
    if (card.hidden || !card.reviews.length) continue;
    let r = 0;
    let stability = 0;
    ends.forEach((end, i) => {
      while (r < card.reviews.length && card.reviews[r].at < end) stability = card.reviews[r++].stability;
      if (stability >= KNOWN_STABILITY_DAYS) known[i]++;
    });
  }
  return ends.map((end, i) => ({ day: dayKey(end - 1), known: known[i] }));
}

/** Share of "good" answers among reviews of already-seen cards in the window. */
export function recallRate(cards, now, days = 30) {
  const since = addDays(dayStart(now), -days + 1);
  let good = 0;
  let total = 0;
  for (const card of cards.values()) {
    for (const r of card.reviews) {
      if (r.at < since || r.result === "intro" || r.result === "known") continue;
      total++;
      if (r.result === "good") good++;
    }
  }
  return total ? good / total : null;
}

/** Share of correct article taps in the window. */
export function articleAccuracy(cards, now, days = 30) {
  const since = addDays(dayStart(now), -days + 1);
  let right = 0;
  let total = 0;
  for (const card of cards.values()) {
    for (const r of card.reviews) {
      if (r.at < since || !r.article) continue;
      total++;
      if (r.article === card.word.article) right++;
    }
  }
  return total ? right / total : null;
}

/** Cards due on each of the next `days` days, starting tomorrow. */
export function forecast(cards, now, days = 7) {
  const out = [];
  for (let i = 1; i <= days; i++) {
    const start = addDays(dayStart(now), i);
    const end = addDays(start, 1);
    let n = 0;
    for (const c of cards.values()) if (!c.hidden && c.due >= start && c.due < end) n++;
    out.push({ day: dayKey(start), due: n });
  }
  return out;
}
