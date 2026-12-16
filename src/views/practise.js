// The review loop: English prompt → say the German → tap to show → Forgot / Got it.
// After an answer the card goes back into the deck (see motion.js).
// What each kind of card shows is in cardContent below; AGENTS.md describes them.

import { PERSON_LABELS, conjugate } from "../conjugate.js";
import { pastPrompt, presentPrompt, spokenPast, subjectByKey, subjectsFor } from "../cards.js";
import { h } from "../dom.js";
import { icon } from "../icons.js";
import { nextCard } from "../model.js";
import { lift, sparkle, tuck } from "../motion.js";
import { dueTomorrow } from "../stats.js";

const RETRY_AFTER = 10; // a forgotten card comes back after this many others

/**
 * app.session = { shown, retries: [{ card, at }], current, revealed, draw, retry, last }
 * `retries` are forgotten cards to ask again once `shown` reaches `at`;
 * `retry` is the entry the current card came from, if any.
 * `last` is the previous answer, { card, draw, event, result }, which the back
 * arrow takes back: one step only.
 * `draw` is the random part of the current card: { person }, a subject key, for a verb or
 * past card. It is kept so re-renders don't change it.
 * `revealing` fades the answer in on the next render only, so a re-render
 * (e.g. after a sync) doesn't replay it. `leaving` ignores taps during motion.
 */
const newSession = () => ({ shown: 0, retries: [], current: null, revealed: false, draw: null, retry: null, last: null, revealing: false, leaving: false });

function pickCard(app, s) {
  const retry = s.retries.find((r) => r.at <= s.shown);
  if (retry) {
    s.retries = s.retries.filter((r) => r !== retry);
    s.retry = retry;
    return app.cards.get(retry.card);
  }
  const next = nextCard(app.cards, Date.now());
  if (next) return next;
  // Nothing else to show: bring a pending retry forward rather than stop.
  const pending = s.retries.shift();
  s.retry = pending ?? null;
  return pending ? app.cards.get(pending.card) : null;
}

function drawFor(card) {
  if (card.word.pos !== "verb") return {};
  const subjects = subjectsFor(card.word);
  return { person: subjects[Math.floor(Math.random() * subjects.length)].key };
}

/** Take back the last answer and show that card again, revealed. */
async function goBack(app) {
  const s = app.session;
  const { card, draw, event, result } = s.last;
  await app.record("undo", { review: event });
  if (s.retry) s.retries.unshift(s.retry); // the skipped card is asked again later
  if (result === "again") s.retries = s.retries.filter((r) => !(r.card === card && r.at === s.shown + RETRY_AFTER));
  s.shown--;
  Object.assign(s, { current: card, draw, revealed: true, revealing: true, retry: null, last: null, undone: result });
  app.render();
}

/** Record the answer, then put the card back into the deck and show the next. */
async function answer(app, card, result, button) {
  const s = app.session;
  if (s.leaving) return;
  s.leaving = true;
  const el = button.closest(".card");
  if (result === "good") sparkle(button);
  const extra = s.draw.person ? { person: s.draw.person } : {};
  const [, event] = await Promise.all([lift(el), app.record("review", { card: card.id, result, ...extra })]);
  s.shown++;
  if (result === "again") s.retries.push({ card: card.id, at: s.shown + RETRY_AFTER });
  s.last = { card: card.id, draw: s.draw, event: event.id, result };
  Object.assign(s, { current: null, revealed: false, draw: null, retry: null, undone: null, leaving: false });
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
    Object.assign(s, { revealed: true, revealing: true, last: null });
    app.render();
  };
  // Right after an answer, until this card is revealed: go back one card.
  const back = !s.revealed && s.last && h("button", {
    class: "back-card", "aria-label": "Go back to the last card",
    onclick: (e) => { e.stopPropagation(); goBack(app); },
  }, icon("undo"));
  const done = (result) => (e) => answer(app, card, result, e.currentTarget);
  // After going back, the answer you gave before is outlined.
  const was = (result) => (s.undone === result ? " was" : "");
  const controls = s.revealed
    ? h("div", { class: "actions" },
      h("button", { class: was("again").trim() || null, onclick: done("again") }, "Forgot"),
      h("button", { class: `primary${was("good")}`, onclick: done("good") }, "Got it"))
    : h("p", { class: "hint" }, "Tap to show");

  // Once revealed, a noun's card is tinted by gender, to build an association.
  const gender = s.revealed && card.kind === "word" && card.word.pos === "noun" ? `gender-${card.word.article}` : null;
  const classes = ["card", gender, revealing && "revealing", !s.revealed && "asking"].filter(Boolean).join(" ");
  // Before the answer, the whole card is the button that shows it.
  const tap = !s.revealed && {
    role: "button", tabindex: 0, "aria-label": "Show the answer",
    onclick: reveal, onkeydown: (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), reveal()),
  };
  // The card fills the screen, so its buttons stay in one place near the
  // bottom; two blank cards peek out below it as the rest of the deck.
  return h("section", { class: "practise" },
    h("div", { class: "deck" },
      h("div", { class: "back b2" }),
      h("div", { class: "back b1" }),
      h("div", { class: classes, ...tap },
        back, h("div", { class: "face" }, prompt, s.revealed && h("div", { class: "answer" }, body), controls))));
}

/** A word's example sentence, German above English. Shown, never asked. */
export const exampleOf = (word) => word.example && h("div", { class: "example" },
  h("p", {}, word.example[0]), h("p", { class: "sub" }, word.example[1]));

/** What a card shows: its English prompt and the answer side. */
function cardContent(card, { person }) {
  const { word } = card;
  const english = (...text) => h("p", { class: "english" }, ...text);
  const german = (...text) => h("p", { class: "german" }, ...text);
  const sub = (text) => text && h("p", { class: "sub" }, text);
  // Forms that break the regular pattern are underlined, to be noticed.
  const table = (forms, current, regular = forms) => word.subject !== "es" && h("table", { class: "conjugation" },
    PERSON_LABELS.map((label, j) =>
      h("tr", { class: j === current ? "current" : null },
        h("td", {}, label), h("td", { class: forms[j] !== regular[j] ? "irregular" : null }, forms[j]))));

  if (card.kind === "sentence") {
    return { prompt: english(word.en), body: [german(word.de), sub(word.rule)] };
  }

  const subject = person && subjectByKey(person);
  if (card.kind === "past") {
    const { forms, simple } = spokenPast(word);
    return {
      prompt: english(pastPrompt(word, subject)),
      body: [
        german(`${subject.de} ${forms[subject.form]}`),
        sub(simple ? "Said in the simple past (Präteritum), not the Perfekt." : `Perfekt with ${forms[0].startsWith("bin") ? "sein" : "haben"}.`),
        table(forms, subject.form),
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
        exampleOf(word),
      ],
    };
  }

  if (word.pos === "verb") {
    const { present, regular } = conjugate(word);
    return {
      prompt: english(presentPrompt(word, subject)),
      body: [german(`${subject.de} ${present[subject.form]}`), table(present, subject.form, regular), sub(word.note), exampleOf(word)],
    };
  }

  return { prompt: english(word.en), body: [german(word.de), sub(word.note), exampleOf(word)] };
}

function doneView(app) {
  return h("section", { class: "done" },
    h("p", { class: "big" }, "Fertig!"),
    h("p", { class: "sub" }, `That's all for today. ${dueTomorrow(app.cards, Date.now())} due tomorrow.`),
  );
}
