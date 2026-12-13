import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { RULES, example } from "../src/grammar.js";
import { buildCards, buildSession } from "../src/model.js";
import { grammarCards } from "../src/grammar.js";

const words = JSON.parse(readFileSync(new URL("../data/words.json", import.meta.url)));
const byId = new Map(words.map((w) => [w.id, w]));

/** A deterministic "random" source cycling through the given values. */
const seq = (...values) => {
  let i = 0;
  return () => values[i++ % values.length];
};

test("every rule makes examples from words that exist", () => {
  for (const rule of RULES) {
    for (let i = 0; i < 200; i++) {
      const ex = example(rule.id, byId);
      if (ex.ask === "tap") assert.ok(ex.options.includes(ex.answer), `${rule.id}: ${JSON.stringify(ex)}`);
      else assert.match(ex.answer, /^[A-ZÄÖÜ].*\.$/);
    }
  }
});

test("Akkusativ changes only the masculine article", () => {
  // OBJECTS[0] = Termin (der), FRAMES[0] = "Ich brauche"
  const termin = example("g-akk-definite", byId, seq(0, 0));
  assert.equal(`${termin.before} ${termin.answer} ${termin.after}`, "Ich brauche den Termin.");
  const fahrkarte = example("g-akk-indefinite", byId, seq(1 / 17, 0));
  assert.equal(fahrkarte.answer, "eine");
  assert.equal(fahrkarte.hint, "a ticket");
});

test("modal sentences put the infinitive last, reflexive pronoun after the modal", () => {
  // person du (1/6), modal müssen (1/5), verb aufstehen (1/28)
  assert.equal(example("g-modal-order", byId, seq(1 / 6, 1 / 5, 1 / 28)).answer, "Du musst aufstehen.");
  // person wir (3/6), modal können (0), verb sich anmelden (16/28)
  assert.equal(example("g-modal-order", byId, seq(3 / 6, 0, 16 / 28)).answer, "Wir können uns anmelden.");
});

test("grammar cards have their own daily allowance of two", () => {
  const cards = buildCards([...words, ...grammarCards()], []);
  const session = buildSession(cards, Date.now(), { newPerDay: 10 });
  assert.equal(session.filter((c) => c.kind === "grammar").length, 2);
  assert.equal(session.filter((c) => c.kind === "word").length, 10);
});
