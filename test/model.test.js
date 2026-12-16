import { test } from "node:test";
import assert from "node:assert/strict";
import { DAY_MS } from "../src/fsrs.js";
import { NEW_PER_DAY, buildCards, cardStatus, nextCard } from "../src/model.js";

const T0 = new Date(2026, 0, 5, 12).getTime(); // local noon
const words = [
  { id: "haus", pos: "noun", de: "Haus", article: "das", plural: "Häuser", en: "house" },
  { id: "gehen", pos: "verb", de: "gehen", perfekt: "ist gegangen", en: "to go" },
  { id: "gross", pos: "adj", de: "groß", en: "big" },
];
let n = 0;
const review = (card, at, result) => ({ id: `e${String(n++).padStart(4, "0")}`, at, device: "t", type: "review", card, result });

test("new words come in list order", () => {
  assert.equal(nextCard(buildCards(words, []), T0).id, "haus");
  assert.equal(nextCard(buildCards(words, [review("haus", T0, "good")]), T0).id, "gehen");
  assert.equal(cardStatus(buildCards(words, []).get("haus")), "new");
});

test("replay order is by time, not by array order", () => {
  const later = review("haus", T0 + 1000, "again");
  const earlier = review("haus", T0, "good");
  assert.deepEqual(buildCards(words, [later, earlier]).get("haus").reviews.map((r) => r.result), ["good", "again"]);
});

test("right on first sight is Easy (about two weeks); forgotten comes back the same day", () => {
  const cards = buildCards(words, [review("haus", T0, "good"), review("gehen", T0, "again")]);
  assert.ok(cards.get("haus").due > T0 + 14 * DAY_MS);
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

test("due reviews come before new words", () => {
  const cards = buildCards(words, [review("gehen", T0, "good")]);
  assert.equal(nextCard(cards, T0 + 30 * DAY_MS).id, "gehen");
});

test("nothing left once every word is seen and none are due", () => {
  const cards = buildCards(words, words.map((w) => review(w.id, T0, "good")));
  assert.equal(nextCard(cards, T0 + 1000), null);
});

test("new cards stop after the daily limit", () => {
  const many = Array.from({ length: NEW_PER_DAY + 1 }, (_, i) => ({ id: `w${i}`, pos: "other", de: `w${i}`, en: `w${i}` }));
  const cards = buildCards(many, many.slice(0, NEW_PER_DAY).map((w, i) => review(w.id, T0 + i, "good")));
  assert.equal(nextCard(cards, T0 + 1000), null);
  assert.equal(nextCard(cards, T0 + DAY_MS).id, `w${NEW_PER_DAY}`);
});

test("every fifth card of the day is new while reviews are due", () => {
  const later = T0 + 60 * DAY_MS; // haus and gehen are both due
  const base = [review("haus", T0, "good"), review("gehen", T0, "good")];
  const today = (k) => Array.from({ length: k }, (_, i) => review("haus", later + i, "again"));
  assert.equal(nextCard(buildCards(words, [...base, ...today(3)]), later + 10).id, "gehen");
  assert.equal(nextCard(buildCards(words, [...base, ...today(4)]), later + 10).id, "gross");
});

test("an undone review is ignored", () => {
  const r = review("haus", T0, "good");
  const cards = buildCards(words, [r, { id: "u1", at: T0 + 1, device: "t", type: "undo", review: r.id }]);
  assert.equal(cards.get("haus").memory, null);
  assert.equal(nextCard(cards, T0 + 2).id, "haus");
});
