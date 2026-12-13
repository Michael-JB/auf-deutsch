// The learning state is never stored: it is rebuilt by replaying the event log
// on top of the word list. This keeps the full history, makes merging two
// devices a set union, and means the scheduler can change and simply replay.
//
// Events (all have `id`, a unique string, `at`, ms since epoch, and `device`):
//   { type: "review", card, result, article?, person? }
//        result:  "again" (forgot, or a wrong tap) | "good" (remembered)
//        article: the form tapped on a grammar card
//        person:  the person asked for a verb (ich, du, …)
// Other event types from earlier versions (add, hide) are ignored.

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
 * @param {Array} words  entries of data/words.json, then grammar cards, in teaching order
 * @param {Array} events the merged event log, any order
 * @returns {Map<string, Card>}
 */
export function buildCards(words, events, { retention = 0.9 } = {}) {
  const cards = new Map();
  words.forEach(({ id, kind = "word", ...word }, rank) => {
    cards.set(id, { id, kind, word, rank, memory: null, due: null, firstReviewAt: null, reviews: [] });
  });

  for (const e of [...events].sort(compareEvents)) {
    const card = cards.get(e.card);
    if (!card || e.type !== "review" || !GRADE_FOR_RESULT[e.result]) continue;
    // Right on first sight means you knew it already: schedule it as Easy.
    const grade = !card.memory && e.result === "good" ? fsrs.Grade.EASY : GRADE_FOR_RESULT[e.result];
    card.memory = fsrs.review(card.memory, grade, e.at);
    card.due = dueAt(card.memory, retention);
    card.firstReviewAt ??= e.at;
    card.reviews.push({ at: e.at, result: e.result, article: e.article, stability: card.memory.stability });
  }
  return cards;
}

export function cardStatus(card) {
  if (!card.memory) return "new";
  return card.memory.stability >= KNOWN_STABILITY_DAYS ? "known" : "learning";
}

export const WORDS_PER_GRAMMAR_CARD = 5;

/**
 * The next card to practise: the due card least likely to be remembered, or
 * if nothing is due, the next new card. A new grammar card comes up after
 * every WORDS_PER_GRAMMAR_CARD new words. Cards for which `isAvailable` is
 * false are skipped (a grammar card waits for the words its examples need).
 * Null when there is nothing left.
 */
export function nextCard(cards, now, isAvailable = () => true) {
  const all = [...cards.values()].filter(isAvailable);
  const recall = (c) => fsrs.retrievability((now - c.memory.lastReview) / DAY_MS, c.memory.stability);
  const due = all.filter((c) => c.memory && c.due <= now).sort((a, b) => recall(a) - recall(b));
  if (due.length) return due[0];

  const seen = (kind) => all.filter((c) => c.kind === kind && c.memory).length;
  const firstNew = (kind) =>
    all.filter((c) => c.kind === kind && !c.memory).sort((a, b) => a.rank - b.rank)[0];
  const word = firstNew("word");
  const grammar = firstNew("grammar");
  const grammarTurn = seen("word") >= WORDS_PER_GRAMMAR_CARD * (seen("grammar") + 1);
  return (grammarTurn ? grammar ?? word : word ?? grammar) ?? null;
}
