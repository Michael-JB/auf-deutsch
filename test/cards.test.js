import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { allCards, pastPrompt, presentPrompt, spokenPast, subjectByKey } from "../src/cards.js";
import { buildCards, nextCard } from "../src/model.js";

const load = (name) => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url)));
const data = { words: load("words"), sentences: load("sentences"), topics: load("topics") };
const byId = new Map(data.words.map((w) => [w.id, w]));
const T0 = Date.UTC(2026, 0, 5, 12);
const review = (card, at, result = "good") => ({ id: `${card}-${at}`, at, device: "t", type: "review", card, result });

// The data rules from README.md.

test("card ids are unique across all data", () => {
  const ids = allCards(data).map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("every English prompt is unique within its file", () => {
  for (const list of [data.words, data.sentences]) {
    const seen = new Set();
    for (const { en } of list) {
      assert.ok(!seen.has(en), `duplicate en: ${en}`);
      seen.add(en);
    }
  }
});

test("every verb has an English past; subject is only ever es", () => {
  for (const verb of data.words.filter((w) => w.pos === "verb")) {
    assert.ok(verb.enPast, `${verb.id} has no enPast`);
    assert.ok(verb.subject === undefined || verb.subject === "es", verb.id);
  }
});

test("sentences name a topic that exists and words that exist", () => {
  const topics = new Set(data.topics.map((t) => t.id));
  for (const s of data.sentences) {
    assert.ok(topics.has(s.topic), `${s.id}: unknown topic ${s.topic}`);
    assert.ok(s.words.length > 0, `${s.id}: no words`);
    for (const id of s.words) assert.ok(byId.has(id), `${s.id}: unknown word ${id}`);
  }
});

test("examples are a German and an English sentence, never a sentence card's answer", () => {
  const answers = new Set(data.sentences.map((s) => s.de));
  for (const w of data.words.filter((w) => w.example)) {
    assert.equal(w.example.length, 2, w.id);
    assert.ok(w.example.every((s) => typeof s === "string" && s.length > 0), w.id);
    assert.ok(!answers.has(w.example[0]), `${w.id}: example gives away a sentence card`);
  }
});

// Past cards.

test("the past is the one you'd say: simple past for sein, haben, modals; else Perfekt", () => {
  assert.deepEqual(spokenPast(byId.get("sein-verb")), { forms: ["war", "warst", "war", "waren", "wart", "waren"], simple: true });
  assert.equal(spokenPast(byId.get("koennen")).forms[0], "konnte");
  assert.deepEqual(spokenPast(byId.get("gehen")), {
    forms: ["bin gegangen", "bist gegangen", "ist gegangen", "sind gegangen", "seid gegangen", "sind gegangen"],
    simple: false,
  });
});

test("past prompts read as natural English", () => {
  assert.equal(pastPrompt(byId.get("gehen"), subjectByKey("wir")), "we went (on foot)");
  assert.equal(pastPrompt(byId.get("sein-verb"), subjectByKey("ich")), "I was");
  assert.equal(pastPrompt(byId.get("sein-verb"), subjectByKey("du")), "you were");
  assert.equal(pastPrompt(byId.get("sein-verb"), subjectByKey("Sie")), "you (formal) were");
  assert.equal(pastPrompt(byId.get("sein-verb"), subjectByKey("sie-plural")), "they were");
  assert.equal(pastPrompt(byId.get("sein-verb"), subjectByKey("sie")), "she was");
  assert.equal(pastPrompt(byId.get("passieren"), subjectByKey("es")), "it happened");
});

test("present prompts read as natural English", () => {
  assert.equal(presentPrompt(byId.get("sehen"), subjectByKey("ihr")), "you (plural) see");
  assert.equal(presentPrompt(byId.get("gehen"), subjectByKey("er")), "he goes (on foot)");
  assert.equal(presentPrompt(byId.get("sein-verb"), subjectByKey("ich")), "I am");
  assert.equal(presentPrompt(byId.get("muessen"), subjectByKey("sie")), "she must; has to");
  assert.equal(presentPrompt(byId.get("gehen"), subjectByKey("sie-plural")), "they go (on foot)");
  assert.equal(presentPrompt(byId.get("kosten"), subjectByKey("es")), "it costs");
});

// When new cards come up.

const mini = {
  words: [
    { id: "gehen", pos: "verb", de: "gehen", en: "to go", perfekt: "ist gegangen", enPast: "went" },
    { id: "haus", pos: "noun", de: "Haus", article: "das", plural: "Häuser", en: "house" },
    { id: "tag", pos: "noun", de: "Tag", article: "der", plural: "Tage", en: "day" },
  ],
  sentences: [{ id: "s", topic: "past", en: "I went.", de: "Ich bin gegangen.", words: ["gehen", "haus"] }],
  topics: [{ id: "past", rule: "…" }],
};

test("practice cards wait for what they require, then alternate with new words", () => {
  const order = [];
  const events = [];
  for (let i = 0; i < 5; i++) {
    const card = nextCard(buildCards(allCards(mini), events), T0 + i * 1000);
    order.push(card.id);
    events.push(review(card.id, T0 + i * 1000));
  }
  // gehen, then its past is ready; haus; then the sentence (needs gehen + haus); tag.
  assert.deepEqual(order, ["gehen", "gehen.past", "haus", "s", "tag"]);
});

test("a sentence carries its topic's rule", () => {
  const sentence = buildCards(allCards(mini), []).get("s");
  assert.equal(sentence.kind, "sentence");
  assert.equal(sentence.word.rule, "…");
  assert.deepEqual(sentence.requires, ["gehen", "haus"]);
});
