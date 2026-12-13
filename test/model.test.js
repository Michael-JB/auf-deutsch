import { test } from "node:test";
import assert from "node:assert/strict";
import { DAY_MS } from "../src/fsrs.js";
import { buildCards, buildSession, cardStatus, newCardOrder } from "../src/model.js";

const T0 = new Date(2026, 0, 5, 12).getTime(); // local noon
const seed = [
  { id: "haus", pos: "noun", de: "Haus", article: "das", plural: "Häuser", en: "house" },
  { id: "gehen", pos: "verb", de: "gehen", perfekt: "ist gegangen", en: "to go" },
  { id: "gross", pos: "adj", de: "groß", en: "big" },
];
let n = 0;
const ev = (type, at, fields) => ({ id: `e${String(n++).padStart(4, "0")}`, at, device: "test", type, ...fields });

test("unreviewed seed words are new, in list order", () => {
  const cards = buildCards(seed, []);
  assert.deepEqual(newCardOrder(cards).map((c) => c.id), ["haus", "gehen", "gross"]);
  assert.equal(cardStatus(cards.get("haus")), "new");
});

test("captured words are introduced before seed words", () => {
  const cards = buildCards(seed, [
    ev("add", T0, { card: "c1", word: { pos: "other", de: "trotzdem", en: "anyway" } }),
  ]);
  assert.equal(newCardOrder(cards)[0].id, "c1");
});

test("captures without English wait in the inbox", () => {
  const cards = buildCards(seed, [ev("add", T0, { card: "c1", word: { pos: "other", de: "Quatsch" } })]);
  assert.ok(!newCardOrder(cards).some((c) => c.id === "c1"));
});

test("replay order is by time, not by array order", () => {
  const a = ev("edit", T0 + 2, { card: "haus", word: { en: "building" } });
  const b = ev("edit", T0 + 1, { card: "haus", word: { en: "home" } });
  assert.equal(buildCards(seed, [a, b]).get("haus").word.en, "building");
});

test("reviews schedule cards; 'known' pushes a card weeks out", () => {
  const cards = buildCards(seed, [
    ev("review", T0, { card: "haus", result: "intro" }),
    ev("review", T0 + 60_000, { card: "haus", result: "good" }),
    ev("review", T0, { card: "gehen", result: "known" }),
  ]);
  const haus = cards.get("haus");
  assert.equal(haus.reviews.length, 2);
  assert.ok(haus.due > T0 && haus.due < T0 + 2 * DAY_MS);
  assert.ok(cards.get("gehen").due > T0 + 14 * DAY_MS);
});

test("hidden cards are excluded from sessions", () => {
  const cards = buildCards(seed, [ev("hide", T0, { card: "haus" })]);
  assert.ok(!buildSession(cards, T0).some((c) => c.id === "haus"));
  assert.equal(cardStatus(cards.get("haus")), "hidden");
});

test("session honours the daily new-card limit, counting today's intros", () => {
  const cards = buildCards(seed, [ev("review", T0, { card: "haus", result: "known" })]);
  const session = buildSession(cards, T0 + 1000, { newPerDay: 2 });
  assert.deepEqual(session.map((c) => c.id), ["gehen"]);
});

test("due cards come first, new cards are interleaved", () => {
  const events = [];
  for (const id of ["haus", "gehen"]) events.push(ev("review", T0, { card: id, result: "good" }));
  const later = T0 + 10 * DAY_MS;
  const session = buildSession(buildCards(seed, events), later, { newPerDay: 5 });
  assert.deepEqual(session.map((c) => c.id).sort(), ["gehen", "gross", "haus"]);
  assert.equal(session.length, 3);
});

test("events for unknown cards are ignored", () => {
  const cards = buildCards(seed, [ev("review", T0, { card: "removed", result: "good" })]);
  assert.equal(cards.size, 3);
});
