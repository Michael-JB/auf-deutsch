// The learning state is never stored: it is rebuilt by replaying the event log
// on top of the word list. This keeps the full history, makes merging two
// devices a set union, and means the scheduler can change and simply replay.
//
// Events (all have `id`, a unique string, `at`, ms since epoch, and `device`):
//   { type: "review", card, result, person? }
//        result:  "again" (forgot) | "good" (remembered)
//        person:  the person asked for a verb or past card (ich, du, …)
//   { type: "undo", review }   takes back the review with that id
// Event types and cards from earlier versions (add, hide, the old grammar
// cards) are ignored.

import * as fsrs from "./fsrs.js";
import { DAY_MS } from "./fsrs.js";
import { addDays, dayStart } from "./time.js";

export const KNOWN_STABILITY_DAYS = 21;

const GRADE_FOR_RESULT = {
  again: fsrs.Grade.AGAIN,
  good: fsrs.Grade.GOOD,
  // Written by the first version of the app.
  intro: fsrs.Grade.AGAIN,
  known: fsrs.Grade.EASY,
};

export const compareEvents = (a, b) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** When a card should next be shown, given its memory state. */
export function dueAt(memory, retention) {
  const days = fsrs.intervalDays(memory.stability, retention);
  if (days < 1) return memory.lastReview + days * DAY_MS;
  return addDays(dayStart(memory.lastReview), Math.round(days));
}

/**
 * @param {Array} entries all cards in teaching order, as made by allCards() in cards.js
 * @param {Array} events the merged event log, any order
 * @returns {Map<string, Card>}
 */
export function buildCards(entries, events, { retention = 0.9 } = {}) {
  const cards = new Map();
  entries.forEach(({ id, kind = "word", requires = [], ...word }, rank) => {
    cards.set(id, { id, kind, word, requires, rank, memory: null, due: null, firstReviewAt: null, reviews: [] });
  });

  const undone = new Set(events.filter((e) => e.type === "undo").map((e) => e.review));
  for (const e of [...events].sort(compareEvents)) {
    const card = cards.get(e.card);
    if (!card || e.type !== "review" || !GRADE_FOR_RESULT[e.result] || undone.has(e.id)) continue;
    // Right on first sight means you knew it already: schedule it as Easy.
    const grade = !card.memory && e.result === "good" ? fsrs.Grade.EASY : GRADE_FOR_RESULT[e.result];
    card.memory = fsrs.review(card.memory, grade, e.at);
    card.due = dueAt(card.memory, retention);
    card.firstReviewAt ??= e.at;
    card.reviews.push({ at: e.at, result: e.result, stability: card.memory.stability });
  }
  return cards;
}

export function cardStatus(card) {
  if (!card.memory) return "new";
  return card.memory.stability >= KNOWN_STABILITY_DAYS ? "known" : "learning";
}

export const NEW_PER_DAY = 20;
const NEW_EVERY = 5; // while reviews are due, every fifth card is new

/**
 * The next card to practise. Due cards come first, least likely remembered
 * first, but every fifth card of the day is new, up to NEW_PER_DAY new cards
 * a day. New cards alternate between the next word and the next practice
 * card (a past form or a sentence). A practice card is ready once every card
 * it requires has been practised; ready ones come in the order allCards()
 * gives. Null when there is nothing left for today.
 */
export function nextCard(cards, now) {
  const all = [...cards.values()];
  const today = dayStart(now);
  const newToday = all.filter((c) => c.firstReviewAt >= today).length;
  const reviewsToday = all.reduce((n, c) => n + c.reviews.filter((r) => r.at >= today).length, 0);

  const recall = (c) => fsrs.retrievability((now - c.memory.lastReview) / DAY_MS, c.memory.stability);
  const due = all.filter((c) => c.memory && c.due <= now).sort((a, b) => recall(a) - recall(b))[0];
  const fresh = newToday < NEW_PER_DAY ? newCard(cards, all) : null;
  if (due && fresh && (reviewsToday + 1) % NEW_EVERY === 0) return fresh;
  return due ?? fresh ?? null;
}

function newCard(cards, all) {
  const fresh = all.filter((c) => !c.memory);
  const word = fresh.filter((c) => c.kind === "word").sort((a, b) => a.rank - b.rank)[0];
  const practice = fresh
    .filter((c) => c.kind !== "word" && c.requires.every((id) => cards.get(id).memory))
    .sort((a, b) => a.rank - b.rank)[0];

  const last = all.filter((c) => c.memory).sort((a, b) => b.firstReviewAt - a.firstReviewAt)[0];
  const practiceTurn = last?.kind === "word";
  return (practiceTurn ? practice ?? word : word ?? practice) ?? null;
}
