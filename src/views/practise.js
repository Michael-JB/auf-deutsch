// The review loop: English prompt → say the German → Show → Forgot / Got it.
// After an answer the card goes back into the deck (see motion.js).
// What each kind of card shows is in cardContent below; README.md describes them.

import { PERSONS, PERSON_LABELS, conjugate } from "../conjugate.js";
import { germanSubject, pastPrompt, personsFor, spokenPast } from "../cards.js";
import { h } from "../dom.js";
import { nextCard } from "../model.js";
import { lift, sparkle, tuck } from "../motion.js";
import { dueTomorrow } from "../stats.js";

const RETRY_AFTER = 3; // a forgotten card comes back after this many others

/**
 * app.session = { shown, retries: [{ card, at }], current, revealed, draw }
 * `retries` are forgotten cards to ask again once `shown` reaches `at`.
 * `draw` is the random part of the current card: { person } for a verb or
 * past card. It is kept so re-renders don't change it.
 * `revealing` fades the answer in on the next render only, so a re-render
 * (e.g. after a sync) doesn't replay it. `leaving` ignores taps during motion.
 */
const newSession = () => ({ shown: 0, retries: [], current: null, revealed: false, draw: null, revealing: false, leaving: false });

function pickCard(app, s) {
  const retry = s.retries.find((r) => r.at <= s.shown);
  if (retry) {
    s.retries = s.retries.filter((r) => r !== retry);
    return app.cards.get(retry.card);
  }
  const next = nextCard(app.cards, Date.now());
  if (next) return next;
  // Nothing else to show: bring a pending retry forward rather than stop.
  const pending = s.retries.shift();
  return pending ? app.cards.get(pending.card) : null;
}

function drawFor(card) {
  if (card.word.pos !== "verb") return {};
  const persons = personsFor(card.word);
  return { person: persons[Math.floor(Math.random() * persons.length)] };
}

/** Record the answer, then put the card back into the deck and show the next. */
async function answer(app, card, result, button) {
  const s = app.session;
  if (s.leaving) return;
  s.leaving = true;
  const el = button.closest(".card");
  if (result === "good") sparkle(button);
  const extra = s.draw.person ? { person: s.draw.person } : {};
  await Promise.all([lift(el), app.record("review", { card: card.id, result, ...extra })]);
  s.shown++;
  if (result === "again") s.retries.push({ card: card.id, at: s.shown + RETRY_AFTER });
  Object.assign(s, { current: null, revealed: false, draw: null, leaving: false });
  el.remove();
  app.render();
  tuck(el, document.querySelector("#main .deck"));
}

export function practiseView(app) {
  app.session ??= newSession();
  const s = app.session;
  if (!s.current) {
    const card = pickCard(app, s);
    if (!card) return doneView(app);
    Object.assign(s, { current: card.id, draw: drawFor(card) });
  }
  const card = app.cards.get(s.current);
  const revealing = s.revealing;
  s.revealing = false;

  const { prompt, body } = cardContent(card, s.draw);
  const reveal = () => {
    Object.assign(s, { revealed: true, revealing: true });
    app.render();
  };
  const done = (result) => (e) => answer(app, card, result, e.currentTarget);
  const controls = s.revealed
    ? h("div", { class: "actions" },
      h("button", { onclick: done("again") }, "Forgot"),
      h("button", { class: "primary", onclick: done("good") }, "Got it"))
    : h("div", { class: "actions" }, h("button", { class: "primary", onclick: reveal }, "Show"));

  // Once revealed, a noun's card is tinted by gender, to build an association.
  const gender = s.revealed && card.kind === "word" && card.word.pos === "noun" ? `gender-${card.word.article}` : null;
  const classes = ["card", gender, revealing && "revealing"].filter(Boolean).join(" ");
  // The card fills the screen, so its buttons stay in one place near the
  // bottom; two blank cards peek out below it as the rest of the deck.
  return h("section", { class: "practise" },
    h("div", { class: "deck" },
      h("div", { class: "back b2" }),
      h("div", { class: "back b1" }),
      h("div", { class: classes },
        h("div", { class: "face" }, prompt, s.revealed && h("div", { class: "answer" }, body), controls))));
}

/** What a card shows: its English prompt and the answer side. */
function cardContent(card, { person }) {
  const { word } = card;
  const english = (...text) => h("p", { class: "english" }, ...text);
  const german = (...text) => h("p", { class: "german" }, ...text);
  const sub = (text) => text && h("p", { class: "sub" }, text);
  const table = (forms, current) => word.subject !== "es" && h("table", { class: "conjugation" },
    PERSON_LABELS.map((label, j) =>
      h("tr", { class: j === current ? "current" : null }, h("td", {}, label), h("td", {}, forms[j]))));

  if (card.kind === "sentence") {
    return { prompt: english(word.en), body: [german(word.de), sub(word.rule)] };
  }

  if (card.kind === "past") {
    const i = PERSONS.indexOf(person);
    const { forms, simple } = spokenPast(word);
    return {
      prompt: english(pastPrompt(word, person)),
      body: [
        german(`${germanSubject(word, person, true)} ${forms[i]}`),
        sub(simple ? "Said in the simple past (Präteritum), not the Perfekt." : `Perfekt with ${forms[0].startsWith("bin") ? "sein" : "haben"}.`),
        table(forms, i),
        sub(word.note),
      ],
    };
  }

  if (word.pos === "noun") {
    return {
      prompt: english(word.en),
      body: [
        german(h("span", { class: `article-${word.article}` }, word.article), ` ${word.de}`),
        word.plural && sub(`Plural: die ${word.plural}`),
        sub(word.note),
      ],
    };
  }

  if (word.pos === "verb") {
    const i = PERSONS.indexOf(person);
    const { present } = conjugate(word);
    return {
      prompt: english(word.en, h("span", { class: "person" }, ` · ${germanSubject(word, person)}`)),
      body: [german(`${germanSubject(word, person)} ${present[i]}`), table(present, i), sub(word.note)],
    };
  }

  return { prompt: english(word.en), body: [german(word.de), sub(word.note)] };
}

function doneView(app) {
  return h("section", { class: "done" },
    h("p", { class: "big" }, "Fertig!"),
    h("p", { class: "sub" }, `You've seen every card. ${dueTomorrow(app.cards, Date.now())} due tomorrow.`),
  );
}
