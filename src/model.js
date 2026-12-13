// The learning state is never stored: it is rebuilt by replaying the event log
// on top of the seed word list. This keeps the full history, makes merging two
// devices a set union, and means the scheduler can change and simply replay.
//
// Event shapes (all have `id`, a unique string, and `at`, ms since epoch):
//   { type: "add",    card, word }          a word captured by you
//   { type: "edit",   card, word }          changed fields of a card's word
//   { type: "hide",   card } / { type: "unhide", card }
//   { type: "review", card, result, article? }
//        result:  "intro"  first time seen, shown with the answer
//                 "again"  forgot (or got the article wrong)
//                 "good"   remembered
//                 "known"  "I already know this" on a new card
//        article: the article tapped for a noun, kept for stats

import * as fsrs from "./fsrs.js";
import { DAY_MS } from "./fsrs.js";
import { addDays, dayStart } from "./time.js";

export const KNOWN_STABILITY_DAYS = 21;

const GRADE_FOR_RESULT = {
  intro: fsrs.Grade.AGAIN,
  again: fsrs.Grade.AGAIN,
  good: fsrs.Grade.GOOD,
  known: fsrs.Grade.EASY,
};

export const compareEvents = (a, b) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** When a card should next be shown, given its memory state. */
export function dueAt(memory, retention) {
  const days = fsrs.intervalDays(memory.stability, retention);
  if (days < 1) return memory.lastReview + days * DAY_MS;
  return addDays(dayStart(memory.lastReview), Math.round(days));
}

function newCard(id, word, extra) {
  return {
    id,
    word,
    hidden: false,
    memory: null, // fsrs state, null until first review
    due: null,
    firstReviewAt: null,
    reviews: [], // [{ at, result, article?, stability }]
    ...extra,
  };
}

/**
 * @param {Array} seedWords entries of data/words.json, in priority order
 * @param {Array} events    the merged event log, any order
 * @returns {Map<string, Card>}
 */
export function buildCards(seedWords, events, { retention = 0.9 } = {}) {
  const cards = new Map();
  seedWords.forEach((word, rank) => {
    const { id, ...fields } = word;
    cards.set(id, newCard(id, fields, { source: "seed", rank, addedAt: null }));
  });

  for (const e of [...events].sort(compareEvents)) {
    if (e.type === "add") {
      if (!cards.has(e.card)) {
        cards.set(e.card, newCard(e.card, { ...e.word }, { source: "captured", rank: null, addedAt: e.at }));
      }
      continue;
    }
    const card = cards.get(e.card);
    if (!card) continue; // e.g. a seed word that was later removed from the list
    switch (e.type) {
      case "edit":
        card.word = { ...card.word, ...e.word };
        break;
      case "hide":
        card.hidden = true;
        break;
      case "unhide":
        card.hidden = false;
        break;
      case "review": {
        const grade = GRADE_FOR_RESULT[e.result];
        if (!grade) break;
        card.memory = fsrs.review(card.memory, grade, e.at);
        card.due = dueAt(card.memory, retention);
        card.firstReviewAt ??= e.at;
        card.reviews.push({
          at: e.at,
          result: e.result,
          article: e.article,
          stability: card.memory.stability,
        });
        break;
      }
    }
  }
  return cards;
}

/** A card can be practised once it has an English prompt and German answer. */
export const isComplete = (card) => Boolean(card.word.en && card.word.de);

export const isKnown = (card) => (card.memory?.stability ?? 0) >= KNOWN_STABILITY_DAYS;

export function cardStatus(card) {
  if (card.hidden) return "hidden";
  if (!card.memory) return "new";
  return isKnown(card) ? "known" : "learning";
}

/** Cards not yet seen, in the order they should be introduced. */
export function newCardOrder(cards) {
  const fresh = [...cards.values()].filter((c) => !c.hidden && !c.memory && isComplete(c));
  // Words you captured come first: you met them in real life, so they matter.
  const captured = fresh.filter((c) => c.source === "captured").sort((a, b) => a.addedAt - b.addedAt);
  const seed = fresh.filter((c) => c.source === "seed").sort((a, b) => a.rank - b.rank);
  return [...captured, ...seed];
}

/**
 * The cards to practise now: everything due, plus today's allowance of new
 * cards spread evenly through the reviews.
 */
export function buildSession(cards, now, { newPerDay = 10 } = {}) {
  const active = [...cards.values()].filter((c) => !c.hidden && isComplete(c));
  const due = active
    .filter((c) => c.memory && c.due <= now)
    .sort(
      (a, b) =>
        fsrs.retrievability((now - a.memory.lastReview) / DAY_MS, a.memory.stability) -
        fsrs.retrievability((now - b.memory.lastReview) / DAY_MS, b.memory.stability),
    );

  const today = dayStart(now);
  const introducedToday = active.filter((c) => c.firstReviewAt >= today).length;
  const fresh = newCardOrder(cards).slice(0, Math.max(0, newPerDay - introducedToday));

  // Interleave: one new card after every `gap` reviews.
  const session = [];
  const gap = fresh.length ? Math.max(1, Math.floor(due.length / fresh.length)) : Infinity;
  let reviews = 0;
  for (const card of due) {
    session.push(card);
    if (++reviews % gap === 0 && fresh.length) session.push(fresh.shift());
  }
  return [...session, ...fresh];
}
