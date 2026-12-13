import { test } from "node:test";
import assert from "node:assert/strict";
import { DAY_MS, Grade, intervalDays, retrievability, review } from "../src/fsrs.js";

const T0 = Date.UTC(2026, 0, 1);

test("retrievability is 90% after exactly one stability", () => {
  assert.ok(Math.abs(retrievability(10, 10) - 0.9) < 1e-9);
  assert.equal(retrievability(0, 10), 1);
});

test("interval equals stability at 90% desired retention", () => {
  assert.ok(Math.abs(intervalDays(7) - 7) < 1e-9);
  assert.ok(intervalDays(7, 0.8) > 7, "lower retention target means longer gaps");
});

test("first review uses the initial stability for each grade", () => {
  const again = review(null, Grade.AGAIN, T0);
  const good = review(null, Grade.GOOD, T0);
  const easy = review(null, Grade.EASY, T0);
  assert.ok(again.stability < 1);
  assert.ok(good.stability > 3 && good.stability < 4);
  assert.ok(easy.stability > 15);
  assert.ok(again.difficulty > good.difficulty && good.difficulty > easy.difficulty);
});

test("remembering on time grows stability; forgetting shrinks it", () => {
  const m = review(null, Grade.GOOD, T0);
  const later = T0 + m.stability * DAY_MS;
  const good = review(m, Grade.GOOD, later);
  const again = review(m, Grade.AGAIN, later);
  assert.ok(good.stability > m.stability * 2);
  assert.ok(again.stability < m.stability);
  assert.ok(again.difficulty > m.difficulty);
});

test("same-day retry after forgetting uses short-term stability", () => {
  const intro = review(null, Grade.AGAIN, T0);
  const retry = review(intro, Grade.GOOD, T0 + 60_000);
  assert.ok(retry.stability > intro.stability && retry.stability < 1);
});

test("difficulty stays within 1..10", () => {
  let m = null;
  for (let i = 0; i < 30; i++) m = review(m, Grade.AGAIN, T0 + i * DAY_MS * 2);
  assert.ok(m.difficulty <= 10);
  m = null;
  for (let i = 0; i < 30; i++) m = review(m, Grade.EASY, T0 + i * DAY_MS * 2);
  assert.ok(m.difficulty >= 1);
});
