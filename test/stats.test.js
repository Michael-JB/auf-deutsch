import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCards } from "../src/model.js";
import { countByStatus, knownOverTime, reviewsPerDay, streak } from "../src/stats.js";
import { addDays } from "../src/time.js";

const NOW = new Date(2026, 5, 15, 12).getTime();
const words = [
  { id: "haus", pos: "noun", de: "Haus", article: "das", plural: "Häuser", en: "house" },
  { id: "tag", pos: "noun", de: "Tag", article: "der", plural: "Tage", en: "day" },
];
let n = 0;
const review = (card, at, result) => ({ id: `e${n++}`, at, device: "t", type: "review", card, result });

test("streak counts consecutive days, tolerating today not done yet", () => {
  const events = [-3, -2, -1].map((d) => review("haus", addDays(NOW, d), "good"));
  const perDay = reviewsPerDay(buildCards(words, events));
  assert.equal(streak(perDay, NOW), 3);
  assert.equal(streak(perDay, addDays(NOW, 2)), 0);
});

test("a word counts as known once its memory lasts three weeks", () => {
  const events = [review("tag", addDays(NOW, -40), "known"), review("tag", addDays(NOW, -20), "good")];
  const cards = buildCards(words, events);
  const series = knownOverTime(cards, NOW, 30);
  assert.equal(series[0].known, 0);
  assert.equal(series.at(-1).known, 1);
  assert.deepEqual(countByStatus(cards), { new: 1, learning: 0, known: 1 });
});
