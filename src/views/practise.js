// The review loop. English prompt → say the German → reveal → Forgot / Got it.
// Nouns: tap der/die/das to reveal (checked by the app).
// Verbs: each review asks for one person, e.g. "to go · du".

import { PERSONS, PERSON_LABELS, conjugate } from "../conjugate.js";
import { h } from "../dom.js";
import { buildSession } from "../model.js";
import { dueTomorrow } from "../stats.js";

const REQUEUE_GAP = 3; // a forgotten card comes back after this many others
const EXTRA_NEW = 5;

const pickPerson = () => PERSONS[Math.floor(Math.random() * PERSONS.length)];

/** app.session = { queue: [cardId], total, revealed, article, person, extraNew } */
function startSession(app, extraNew = 0) {
  const queue = buildSession(app.cards, Date.now(), { newPerDay: app.settings.newPerDay + extraNew }).map((c) => c.id);
  app.session = { queue, total: queue.length, revealed: false, article: null, person: pickPerson(), extraNew };
}

async function answer(app, card, result) {
  const s = app.session;
  const extra = { ...(s.article && { article: s.article }), ...(card.word.pos === "verb" && { person: s.person }) };
  await app.record("review", { card: card.id, result, ...extra });
  s.queue.shift();
  if (result === "again") {
    s.queue.splice(Math.min(REQUEUE_GAP, s.queue.length), 0, card.id);
    s.total++;
  }
  Object.assign(s, { revealed: false, article: null, person: pickPerson() });
  app.render();
}

export function practiseView(app) {
  if (!app.session?.queue.length) startSession(app, app.session?.extraNew ?? 0);
  const s = app.session;
  const card = app.cards.get(s.queue[0]);
  if (!card) return doneView(app);

  const isNoun = card.word.pos === "noun";
  const isVerb = card.word.pos === "verb";
  const reveal = (article = null) => {
    Object.assign(s, { revealed: true, article });
    app.render();
  };

  const prompt = h("p", { class: "english" }, card.word.en, isVerb && h("span", { class: "person" }, ` · ${s.person}`));

  let controls;
  if (!s.revealed) {
    controls = isNoun
      ? h("div", { class: "actions" }, ["der", "die", "das"].map((a) => h("button", { onclick: () => reveal(a) }, a)))
      : h("div", { class: "actions" }, h("button", { class: "primary", onclick: () => reveal() }, "Show"));
  } else if (isNoun && s.article !== card.word.article) {
    controls = h("div", { class: "actions" }, h("button", { class: "primary", onclick: () => answer(app, card, "again") }, "Continue"));
  } else {
    controls = h("div", { class: "actions" },
      h("button", { onclick: () => answer(app, card, "again") }, "Forgot"),
      h("button", { class: "primary", onclick: () => answer(app, card, "good") }, "Got it"),
    );
  }

  const progress = h("div", { class: "progress" },
    h("div", { style: `width:${100 * (1 - s.queue.length / Math.max(s.total, 1))}%` }));

  return h("section", {}, progress,
    h("div", { class: "card" }, prompt, s.revealed && answerView(card, s), controls));
}

function answerView(card, s) {
  const { word } = card;
  if (word.pos === "noun") {
    const wrong = s.article !== word.article;
    return h("div", { class: "answer" },
      h("p", { class: "german" }, h("span", { class: wrong ? "wrong" : "right" }, word.article), ` ${word.de}`),
      word.plural && h("p", { class: "sub" }, `die ${word.plural}`),
      word.note && h("p", { class: "sub" }, word.note),
    );
  }
  if (word.pos === "verb") {
    const i = PERSONS.indexOf(s.person);
    const { present, perfekt, past } = conjugate(word);
    const pastForms = past ?? perfekt;
    return h("div", { class: "answer" },
      h("p", { class: "german" }, `${s.person} ${present[i]}`),
      pastForms && h("p", { class: "sub" }, `${s.person} ${pastForms[i]}`),
      h("table", { class: "conjugation" },
        PERSON_LABELS.map((label, j) =>
          h("tr", { class: j === i ? "current" : null }, h("td", {}, label), h("td", {}, present[j])))),
      word.note && h("p", { class: "sub" }, word.note),
    );
  }
  return h("div", { class: "answer" },
    h("p", { class: "german" }, word.de),
    word.note && h("p", { class: "sub" }, word.note),
  );
}

function doneView(app) {
  const tomorrow = dueTomorrow(app.cards, Date.now());
  return h("section", { class: "done" },
    h("p", { class: "big" }, "Fertig!"),
    h("p", { class: "sub" }, `${tomorrow} due tomorrow`),
    h("div", { class: "actions" },
      h("button", {
        onclick: () => {
          startSession(app, (app.session?.extraNew ?? 0) + EXTRA_NEW);
          app.render();
        },
      }, `Learn ${EXTRA_NEW} more`)),
  );
}
