import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCards } from "../src/model.js";
import { articleAccuracy, knownOverTime, recallRate, reviewsPerDay, streak } from "../src/stats.js";
import { addDays } from "../src/time.js";

const NOW = new Date(2026, 5, 15, 12).getTime();
const seed = [
  { id: "haus", pos: "noun", de: "Haus", article: "das", plural: "Häuser", en: "house" },
  { id: "tag", pos: "noun", de: "Tag", article: "der", plural: "Tage", en: "day" },
];
let n = 0;
const review = (card, at, result, extra = {}) =>
  ({ id: `e${n++}`, at, device: "t", type: "review", card, result, ...extra });

test("streak counts consecutive days, tolerating today not done yet", () => {
  const events = [-3, -2, -1].map((d) => review("haus", addDays(NOW, d), "good"));
  const perDay = reviewsPerDay(buildCards(seed, events));
  assert.equal(streak(perDay, NOW), 3);
  assert.equal(streak(perDay, addDays(NOW, 2)), 0);
});

test("a card counts as known once stability reaches three weeks", () => {
  const events = [review("tag", addDays(NOW, -40), "known"), review("tag", addDays(NOW, -20), "good")];
  const series = knownOverTime(buildCards(seed, events), NOW, 30);
  assert.equal(series.length, 30);
  assert.equal(series[0].known, 0);
  assert.equal(series.at(-1).known, 1);
});

test("recall rate ignores intros; article accuracy uses taps", () => {
  const events = [
    review("haus", addDays(NOW, -5), "intro"),
    review("haus", addDays(NOW, -4), "good", { article: "das" }),
    review("haus", addDays(NOW, -2), "again", { article: "der" }),
  ];
  const cards = buildCards(seed, events);
  assert.equal(recallRate(cards, NOW), 0.5);
  assert.equal(articleAccuracy(cards, NOW), 0.5);
});
