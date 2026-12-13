// The review loop. English prompt → say the German → reveal → grade.
// Nouns first ask for the article (der/die/das), which the app checks itself.

import { formatGerman } from "../capture.js";
import { h, speak } from "../dom.js";
import { buildSession } from "../model.js";
import { forecast, reviewsPerDay } from "../stats.js";
import { dayKey } from "../time.js";

const REQUEUE_GAP = 3; // a forgotten or new card comes back after this many others
const EXTRA_NEW = 5;

/** app.session = { queue: [cardId], phase: "question"|"answer", article, total } */
function startSession(app, extraNew = 0) {
  const queue = buildSession(app.cards, Date.now(), {
    newPerDay: app.settings.newPerDay + extraNew,
  }).map((c) => c.id);
  app.session = { queue, phase: "question", article: null, total: queue.length, extraNew };
}

function currentCard(app) {
  const { queue } = app.session;
  // Drop cards hidden or deleted since the session started.
  while (queue.length && app.cards.get(queue[0])?.hidden !== false) queue.shift();
  return queue.length ? app.cards.get(queue[0]) : null;
}

async function answer(app, card, result) {
  const { session } = app;
  await app.record("review", { card: card.id, result, ...(session.article ? { article: session.article } : {}) });
  session.queue.shift();
  if (result === "again" || result === "intro") {
    session.queue.splice(Math.min(REQUEUE_GAP, session.queue.length), 0, card.id);
    session.total++;
  }
  session.phase = "question";
  session.article = null;
  app.render();
}

export function practiseView(app) {
  if (!app.session || !app.session.queue.length) startSession(app, app.session?.extraNew ?? 0);
  const card = currentCard(app);
  if (!card) return doneView(app);

  const { session } = app;
  const progress = h("div", { class: "progress" },
    h("div", { class: "progress-bar", style: `width:${100 * (1 - session.queue.length / Math.max(session.total, 1))}%` }),
  );
  const remaining = h("p", { class: "muted small center" }, `${session.queue.length} left`);
  const body = !card.memory ? newCardView(app, card) : reviewCardView(app, card);
  return h("section", { class: "practise" }, progress, remaining, body);
}

function pos(card) {
  const labels = { noun: "noun", verb: "verb", adj: "adjective", phrase: "phrase", other: "" };
  return labels[card.word.pos] ?? "";
}

function prompt(card, label) {
  return h("div", { class: "prompt" },
    h("p", { class: "label" }, [label, pos(card)].filter(Boolean).join(" · ")),
    h("p", { class: "english" }, card.word.en),
  );
}

function answerBlock(card, extra) {
  const german = formatGerman(card.word);
  return h("div", { class: "answer" },
    h("p", { class: "german" }, german, " ",
      h("button", { class: "icon", title: "Listen", "aria-label": "Listen", onclick: () => speak(german.replace(/,/g, ".")) }, "🔊"),
    ),
    extra,
    card.word.note && h("p", { class: "note" }, card.word.note),
  );
}

function cardMenu(app, card) {
  return h("div", { class: "card-menu" },
    h("button", { class: "link", onclick: () => app.go(`edit/${encodeURIComponent(card.id)}`) }, "Edit"),
    h("button", {
      class: "link",
      onclick: async () => {
        await app.record("hide", { card: card.id });
        app.session.phase = "question";
        app.session.article = null;
        app.render();
      },
    }, "Hide this word"),
  );
}

function newCardView(app, card) {
  return h("div", { class: "card" },
    prompt(card, "New word"),
    answerBlock(card),
    h("div", { class: "actions" },
      h("button", { class: "secondary", onclick: () => answer(app, card, "known") }, "I know this"),
      h("button", { class: "primary", onclick: () => answer(app, card, "intro") }, "Learn it"),
    ),
    cardMenu(app, card),
  );
}

function reviewCardView(app, card) {
  const { session } = app;
  const isNoun = card.word.pos === "noun" && ["der", "die", "das"].includes(card.word.article);

  if (session.phase === "question") {
    const reveal = (article) => {
      session.article = article;
      session.phase = "answer";
      app.render();
    };
    const controls = isNoun
      ? h("div", { class: "actions articles" },
          ["der", "die", "das"].map((a) => h("button", { class: `article ${a}`, onclick: () => reveal(a) }, a)))
      : h("div", { class: "actions" }, h("button", { class: "primary", onclick: () => reveal(null) }, "Show answer"));
    return h("div", { class: "card" },
      prompt(card, "Say it in German"),
      isNoun && h("p", { class: "muted small center" }, "Say the word, then tap its article"),
      controls,
    );
  }

  const articleWrong = isNoun && session.article !== card.word.article;
  const verdict = isNoun &&
    h("p", { class: articleWrong ? "verdict wrong" : "verdict right" },
      articleWrong ? `✗ You tapped “${session.article}”` : "✓ Article right");

  return h("div", { class: "card" },
    prompt(card, "Say it in German"),
    answerBlock(card, verdict),
    h("div", { class: "actions" },
      articleWrong
        ? h("button", { class: "primary", onclick: () => answer(app, card, "again") }, "Continue")
        : [
            h("button", { class: "again", onclick: () => answer(app, card, "again") }, "Forgot"),
            h("button", { class: "good", onclick: () => answer(app, card, "good") }, "Got it"),
          ],
    ),
    cardMenu(app, card),
  );
}

function doneView(app) {
  const today = reviewsPerDay(app.cards).get(dayKey(Date.now())) ?? 0;
  const tomorrow = forecast(app.cards, Date.now(), 1)[0].due;
  const inbox = [...app.cards.values()].filter((c) => !c.hidden && !c.word.en).length;
  return h("section", { class: "done center" },
    h("p", { class: "big" }, today ? "Fertig für heute!" : "Nothing due right now"),
    today > 0 && h("p", {}, `${today} reviews today.`),
    h("p", { class: "muted" }, `${tomorrow} cards due tomorrow.`),
    inbox > 0 && h("p", {}, h("a", { href: "#words" }, `${inbox} captured word${inbox > 1 ? "s" : ""} need${inbox > 1 ? "" : "s"} an English translation`)),
    h("div", { class: "actions" },
      h("button", {
        class: "secondary",
        onclick: () => {
          startSession(app, (app.session?.extraNew ?? 0) + EXTRA_NEW);
          app.render();
        },
      }, `Learn ${EXTRA_NEW} more new words`),
    ),
  );
}
