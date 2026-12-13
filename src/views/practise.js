// The review loop. English prompt → say the German → reveal → Forgot / Got it.
// Nouns: tap der/die/das to reveal (checked by the app).
// Verbs: each review asks for one person, e.g. "to go · du".
// Grammar: each review is a fresh example; either tap the form or say it.

import { PERSONS, PERSON_LABELS, conjugate } from "../conjugate.js";
import { h } from "../dom.js";
import { example, isReady } from "../grammar.js";
import { nextCard } from "../model.js";
import { dueTomorrow } from "../stats.js";

const RETRY_AFTER = 3; // a forgotten card comes back after this many others

/**
 * app.session = { shown, retries: [{ card, at }], current, revealed, tapped, draw }
 * `retries` are forgotten cards to ask again once `shown` reaches `at`.
 * `draw` is the random part of the current card: { person } for a verb,
 * { example } for a grammar card. It is kept so re-renders don't change it.
 */
const newSession = () => ({ shown: 0, retries: [], current: null, revealed: false, tapped: null, draw: null });

function pickCard(app, s) {
  const retry = s.retries.find((r) => r.at <= s.shown);
  if (retry) {
    s.retries = s.retries.filter((r) => r !== retry);
    return app.cards.get(retry.card);
  }
  const seen = seenWords(app);
  const next = nextCard(app.cards, Date.now(), (c) => c.kind !== "grammar" || isReady(c.id, seen));
  if (next) return next;
  // Nothing else to show: bring a pending retry forward rather than stop.
  const pending = s.retries.shift();
  return pending ? app.cards.get(pending.card) : null;
}

/** Ids of the words you have practised at least once. */
const seenWords = (app) => new Set([...app.cards.values()].filter((c) => c.kind === "word" && c.memory).map((c) => c.id));

function drawFor(app, card) {
  if (card.kind === "grammar") return { example: example(card.id, app.wordsById, seenWords(app)) };
  if (card.word.pos === "verb") return { person: PERSONS[Math.floor(Math.random() * PERSONS.length)] };
  return {};
}

async function answer(app, card, result) {
  const s = app.session;
  const extra = { ...(s.tapped && { article: s.tapped }), ...(s.draw.person && { person: s.draw.person }) };
  await app.record("review", { card: card.id, result, ...extra });
  s.shown++;
  if (result === "again") s.retries.push({ card: card.id, at: s.shown + RETRY_AFTER });
  Object.assign(s, { current: null, revealed: false, tapped: null, draw: null });
  app.render();
}

export function practiseView(app) {
  app.session ??= newSession();
  const s = app.session;
  if (!s.current) {
    const card = pickCard(app, s);
    if (!card) return doneView(app);
    Object.assign(s, { current: card.id, draw: drawFor(app, card) });
  }
  const card = app.cards.get(s.current);

  const reveal = (tapped = null) => {
    Object.assign(s, { revealed: true, tapped });
    app.render();
  };
  const { prompt, options, answer: correct, body } = cardContent(card, s);

  let controls;
  if (!s.revealed) {
    controls = options
      ? h("div", { class: "actions" }, options.map((o) => h("button", { onclick: () => reveal(o) }, o)))
      : h("div", { class: "actions" }, h("button", { class: "primary", onclick: () => reveal() }, "Show"));
  } else if (options && s.tapped !== correct) {
    controls = h("div", { class: "actions" }, h("button", { class: "primary", onclick: () => answer(app, card, "again") }, "Continue"));
  } else if (card.kind === "grammar" && options) {
    // A right tap is the whole answer: nothing to self-grade.
    controls = h("div", { class: "actions" }, h("button", { class: "primary", onclick: () => answer(app, card, "good") }, "Continue"));
  } else {
    controls = h("div", { class: "actions" },
      h("button", { onclick: () => answer(app, card, "again") }, "Forgot"),
      h("button", { class: "primary", onclick: () => answer(app, card, "good") }, "Got it"),
    );
  }

  // Once revealed, a noun's card is tinted by gender, to build an association.
  const gender = s.revealed && card.word.pos === "noun" ? `gender-${card.word.article}` : null;
  return h("section", {},
    h("div", { class: gender ? `card ${gender}` : "card" }, prompt, s.revealed && h("div", { class: "answer" }, body), controls));
}

/** What a card shows: its prompt, optional tap options and the answer side. */
function cardContent(card, s) {
  const { word } = card;
  const mark = (form) => h("span", { class: s.tapped === form || !s.tapped ? "right" : "wrong" }, form);
  const note = word.note && h("p", { class: "sub" }, word.note);

  if (card.kind === "grammar") {
    const ex = s.draw.example;
    const why = h("p", { class: "sub" }, word.explain);
    if (ex.ask === "tap") {
      return {
        prompt: [h("p", { class: "english" }, `${ex.before} ___ ${ex.after}`), h("p", { class: "sub" }, ex.hint)],
        options: ex.options,
        answer: ex.answer,
        body: [
          h("p", { class: "german" }, `${ex.before} `, mark(ex.answer), ` ${ex.after}`),
          h("p", { class: "sub" }, `${ex.english} (${ex.noun})`),
          why,
        ],
      };
    }
    return {
      prompt: h("p", { class: "english" }, ex.prompt),
      body: [h("p", { class: "german" }, ex.answer), h("p", { class: "sub" }, ex.english), why],
    };
  }

  if (word.pos === "noun") {
    return {
      prompt: h("p", { class: "english" }, word.en),
      // Asked only once you've met the word: the first time it's a plain card.
      options: card.memory ? ["der", "die", "das"] : null,
      answer: word.article,
      body: [
        h("p", { class: "german" }, h("span", { class: `article-${word.article}` }, word.article), ` ${word.de}`),
        s.tapped && s.tapped !== word.article && h("p", { class: "sub" }, `You tapped ${s.tapped}`),
        word.plural && h("p", { class: "sub" }, `Plural: die ${word.plural}`),
        note,
      ],
    };
  }

  if (word.pos === "verb") {
    const { person } = s.draw;
    const i = PERSONS.indexOf(person);
    const { present, perfekt, past } = conjugate(word);
    const pastForms = past ?? perfekt;
    return {
      prompt: h("p", { class: "english" }, word.en, h("span", { class: "person" }, ` · ${person}`)),
      body: [
        h("p", { class: "german" }, `${person} ${present[i]}`),
        pastForms && h("p", { class: "sub" }, `${person} ${pastForms[i]}`),
        h("table", { class: "conjugation" },
          PERSON_LABELS.map((label, j) =>
            h("tr", { class: j === i ? "current" : null }, h("td", {}, label), h("td", {}, present[j])))),
        note,
      ],
    };
  }

  return { prompt: h("p", { class: "english" }, word.en), body: [h("p", { class: "german" }, word.de), note] };
}

function doneView(app) {
  return h("section", { class: "done" },
    h("p", { class: "big" }, "Fertig!"),
    h("p", { class: "sub" }, `You've seen every word. ${dueTomorrow(app.cards, Date.now())} due tomorrow.`),
  );
}
