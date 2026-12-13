// The review loop. English prompt → say the German → reveal → Forgot / Got it.
// Nouns: tap der/die/das to reveal (checked by the app).
// Verbs: each review asks for one person, e.g. "to go · du".
// Grammar: each review is a fresh example; either tap the form or say it.

import { PERSONS, PERSON_LABELS, conjugate } from "../conjugate.js";
import { h } from "../dom.js";
import { example } from "../grammar.js";
import { buildSession } from "../model.js";
import { dueTomorrow } from "../stats.js";

const REQUEUE_GAP = 3; // a forgotten card comes back after this many others
const EXTRA_NEW = 5;

/**
 * app.session = { queue: [cardId], total, extraNew, revealed, tapped, draw }
 * `draw` is the random part of the current card: { card, person } for a verb,
 * { card, example } for a grammar card. It is kept so re-renders don't change it.
 */
function startSession(app, extraNew = 0) {
  const queue = buildSession(app.cards, Date.now(), { newPerDay: app.settings.newPerDay + extraNew }).map((c) => c.id);
  app.session = { queue, total: queue.length, extraNew, revealed: false, tapped: null, draw: null };
}

function drawFor(app, card) {
  if (card.kind === "grammar") return { card: card.id, example: example(card.id, app.wordsById) };
  if (card.word.pos === "verb") return { card: card.id, person: PERSONS[Math.floor(Math.random() * PERSONS.length)] };
  return { card: card.id };
}

async function answer(app, card, result) {
  const s = app.session;
  const extra = { ...(s.tapped && { article: s.tapped }), ...(s.draw.person && { person: s.draw.person }) };
  await app.record("review", { card: card.id, result, ...extra });
  s.queue.shift();
  // Retry a forgotten card after a few others. If none are left, don't show
  // it again straight away: it is already scheduled for later today.
  if (result === "again" && s.queue.length) {
    s.queue.splice(Math.min(REQUEUE_GAP, s.queue.length), 0, card.id);
    s.total++;
  }
  Object.assign(s, { revealed: false, tapped: null, draw: null });
  app.render();
}

export function practiseView(app) {
  if (!app.session?.queue.length) startSession(app, app.session?.extraNew ?? 0);
  const s = app.session;
  const card = app.cards.get(s.queue[0]);
  if (!card) return doneView(app);
  if (s.draw?.card !== card.id) s.draw = drawFor(app, card);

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

  const progress = h("div", { class: "progress" },
    h("div", { style: `width:${100 * (1 - s.queue.length / Math.max(s.total, 1))}%` }));
  return h("section", {}, progress,
    h("div", { class: "card" }, prompt, s.revealed && h("div", { class: "answer" }, body), controls));
}

/** What a card shows: its prompt, optional tap options and the answer side. */
function cardContent(card, s) {
  const { word } = card;
  const mark = (form) => h("span", { class: s.tapped === form || !s.tapped ? "right" : "wrong" }, form);
  const note = word.note && h("p", { class: "sub" }, word.note);

  if (card.kind === "grammar") {
    const ex = s.draw.example;
    const title = h("p", { class: "sub" }, word.en);
    if (ex.ask === "tap") {
      return {
        prompt: [title, h("p", { class: "english" }, `${ex.before} ___ ${ex.after}`), h("p", { class: "sub" }, ex.hint)],
        options: ex.options,
        answer: ex.answer,
        body: h("p", { class: "german" }, `${ex.before} `, mark(ex.answer), ` ${ex.after}`),
      };
    }
    return { prompt: [title, h("p", { class: "english" }, ex.prompt)], body: h("p", { class: "german" }, ex.answer) };
  }

  if (word.pos === "noun") {
    return {
      prompt: h("p", { class: "english" }, word.en),
      options: ["der", "die", "das"],
      answer: word.article,
      body: [
        h("p", { class: "german" }, mark(word.article), ` ${word.de}`),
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
    h("p", { class: "sub" }, `${dueTomorrow(app.cards, Date.now())} due tomorrow`),
    h("div", { class: "actions" },
      h("button", {
        onclick: () => {
          startSession(app, (app.session?.extraNew ?? 0) + EXTRA_NEW);
          app.render();
        },
      }, `Learn ${EXTRA_NEW} more`)),
  );
}
