import { test } from "node:test";
import assert from "node:assert/strict";
import { DAY_MS } from "../src/fsrs.js";
import { buildCards, buildSession, cardStatus } from "../src/model.js";

const T0 = new Date(2026, 0, 5, 12).getTime(); // local noon
const words = [
  { id: "haus", pos: "noun", de: "Haus", article: "das", plural: "Häuser", en: "house" },
  { id: "gehen", pos: "verb", de: "gehen", perfekt: "ist gegangen", en: "to go" },
  { id: "gross", pos: "adj", de: "groß", en: "big" },
];
let n = 0;
const review = (card, at, result) => ({ id: `e${String(n++).padStart(4, "0")}`, at, device: "t", type: "review", card, result });

test("unreviewed words are new and come in list order", () => {
  const cards = buildCards(words, []);
  assert.deepEqual(buildSession(cards, T0).map((c) => c.id), ["haus", "gehen", "gross"]);
  assert.equal(cardStatus(cards.get("haus")), "new");
});

test("replay order is by time, not by array order", () => {
  const later = review("haus", T0 + 1000, "again");
  const earlier = review("haus", T0, "good");
  assert.deepEqual(buildCards(words, [later, earlier]).get("haus").reviews.map((r) => r.result), ["good", "again"]);
});

test("a first 'good' schedules a card a few days out; 'again' within the day", () => {
  const cards = buildCards(words, [review("haus", T0, "good"), review("gehen", T0, "again")]);
  assert.ok(cards.get("haus").due > T0 + 2 * DAY_MS);
  assert.ok(cards.get("gehen").due < T0 + DAY_MS);
});

test("results from the first version still count", () => {
  const cards = buildCards(words, [review("haus", T0, "known"), review("gehen", T0, "intro")]);
  assert.ok(cards.get("haus").due > T0 + 14 * DAY_MS);
  assert.equal(cards.get("gehen").reviews.length, 1);
});

test("other event types and unknown cards are ignored", () => {
  const cards = buildCards(words, [
    { id: "x1", at: T0, type: "add", card: "c-1", word: { de: "Test", en: "Foo" } },
    { id: "x2", at: T0, type: "hide", card: "haus" },
    review("removed", T0, "good"),
  ]);
  assert.deepEqual([...cards.keys()], ["haus", "gehen", "gross"]);
});

test("session honours the daily new-word limit, counting today's", () => {
  const cards = buildCards(words, [review("haus", T0, "good")]);
  assert.deepEqual(buildSession(cards, T0 + 1000, { newPerDay: 2 }).map((c) => c.id), ["gehen"]);
});

test("due cards come first, new ones are interleaved", () => {
  const cards = buildCards(words, [review("haus", T0, "good"), review("gehen", T0, "good")]);
  const session = buildSession(cards, T0 + 10 * DAY_MS, { newPerDay: 5 });
  assert.deepEqual(session.map((c) => c.id).sort(), ["gehen", "gross", "haus"]);
});
