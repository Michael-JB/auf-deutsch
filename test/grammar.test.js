import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { RULES, example, isReady } from "../src/grammar.js";
import { WORDS_PER_GRAMMAR_CARD, buildCards, nextCard } from "../src/model.js";
import { grammarCards } from "../src/grammar.js";

const words = JSON.parse(readFileSync(new URL("../data/words.json", import.meta.url)));
const byId = new Map(words.map((w) => [w.id, w]));
const everything = new Set(byId.keys());

/** A deterministic "random" source cycling through the given values. */
const seq = (...values) => {
  let i = 0;
  return () => values[i++ % values.length];
};

test("every rule makes examples from words that exist", () => {
  for (const rule of RULES) {
    for (let i = 0; i < 200; i++) {
      const ex = example(rule.id, byId, everything);
      if (ex.ask === "tap") assert.ok(ex.options.includes(ex.answer), `${rule.id}: ${JSON.stringify(ex)}`);
      else assert.match(ex.answer, /^[A-ZÄÖÜ].*\.$/);
    }
  }
});

test("Akkusativ changes only the masculine article", () => {
  // OBJECTS[0] = Termin (der), FRAMES[0] = "Ich brauche"
  const termin = example("g-akk-definite", byId, everything, seq(0, 0));
  assert.equal(`${termin.before} ${termin.answer} ${termin.after}`, "Ich brauche den Termin.");
  const fahrkarte = example("g-akk-indefinite", byId, everything, seq(1 / 17, 0));
  assert.equal(fahrkarte.answer, "eine");
  assert.equal(fahrkarte.hint, "a ticket");
  assert.equal(fahrkarte.english, "I need a ticket.");
});

test("modal sentences put the infinitive last, reflexive pronoun after the modal", () => {
  // person du (1/6), modal müssen (1/5), verb aufstehen (1/28)
  assert.equal(example("g-modal-order", byId, everything, seq(1 / 6, 1 / 5, 1 / 28)).answer, "Du musst aufstehen.");
  assert.equal(example("g-modal-order", byId, everything, seq(1 / 6, 1 / 5, 1 / 28)).english, "You have to get up.");
  // person wir (3/6), modal können (0), verb sich anmelden (16/28)
  assert.equal(example("g-modal-order", byId, everything, seq(3 / 6, 0, 16 / 28)).answer, "Wir können uns anmelden.");
});

test("a new grammar card comes up after every few new words", () => {
  const all = [...words, ...grammarCards()];
  const T0 = Date.UTC(2026, 0, 1);
  const kinds = [];
  const events = [];
  for (let i = 0; i < 2 * (WORDS_PER_GRAMMAR_CARD + 1); i++) {
    const card = nextCard(buildCards(all, events), T0);
    kinds.push(card.kind);
    events.push({ id: `e${i}`, at: T0 + i, type: "review", card: card.id, result: "good" });
  }
  const w = Array(WORDS_PER_GRAMMAR_CARD).fill("word");
  assert.deepEqual(kinds, [...w, "grammar", ...w, "grammar"]);
});

test("grammar waits for words you have seen, and only uses those", () => {
  assert.equal(isReady("g-modal-order", new Set(["koennen", "schlafen"])), false);
  const seen = new Set(["koennen", "schlafen", "gehen", "kommen"]);
  assert.equal(isReady("g-modal-order", seen), true);
  for (let i = 0; i < 50; i++) {
    const { prompt } = example("g-modal-order", byId, seen);
    assert.match(prompt, /· können · (schlafen|gehen|kommen)$/);
  }
});
