// Browse and search every word; tap one to see all its forms.

import { PERSON_LABELS, conjugate } from "../conjugate.js";
import { h } from "../dom.js";
import { cardStatus } from "../model.js";
import { exampleOf } from "./practise.js";

const FILTERS = ["all", "new", "learning", "known"];
const view = { filter: "all", query: "" }; // kept between renders

const label = (word) => (word.pos === "noun" ? `${word.article} ${word.de}` : word.de);

export function wordsView(app) {
  const all = [...app.cards.values()].filter((c) => c.kind === "word").sort((a, b) => a.rank - b.rank);
  const list = h("ul", { class: "word-list" });

  const update = () => {
    const q = view.query.trim().toLowerCase();
    const matches = all.filter((c) =>
      (view.filter === "all" || cardStatus(c) === view.filter) &&
      (!q || `${c.word.de} ${c.word.en}`.toLowerCase().includes(q)));
    list.replaceChildren(...matches.map((c) =>
      h("li", { onclick: () => app.go(`word/${encodeURIComponent(c.id)}`) },
        h("span", {}, label(c.word)), h("span", { class: "sub" }, c.word.en))));
  };

  const search = h("input", {
    type: "search", placeholder: "Search", value: view.query,
    oninput: (e) => {
      view.query = e.target.value;
      update();
    },
  });
  const filters = h("div", { class: "segmented" }, FILTERS.map((f) =>
    h("button", {
      class: view.filter === f ? "active" : null,
      onclick: () => {
        view.filter = f;
        app.render();
      },
    }, f[0].toUpperCase() + f.slice(1))));

  update();
  return h("section", {}, search, filters, list);
}

export function wordView(app, id) {
  const card = app.cards.get(id);
  if (!card) return h("p", { class: "sub" }, "Word not found.");
  const { word } = card;

  let forms = null;
  if (word.pos === "noun") {
    forms = word.plural && h("p", { class: "sub" }, `Plural: die ${word.plural}`);
  } else if (word.pos === "verb") {
    const { present, perfekt, past } = conjugate(word);
    forms = [
      h("table", { class: "conjugation" },
        PERSON_LABELS.map((p, i) => h("tr", {}, h("td", {}, p), h("td", {}, present[i])))),
      perfekt && h("p", { class: "sub" }, `Perfekt: er ${perfekt[2]}`),
      past && h("p", { class: "sub" }, `Past: er ${past[2]}`),
    ];
  }

  return h("section", {},
    h("div", { class: "card" },
      h("p", { class: "english" }, word.en),
      h("div", { class: "answer" }, h("p", { class: "german" }, label(word)), forms,
        word.note && h("p", { class: "sub" }, word.note), exampleOf(word)),
    ),
    h("div", { class: "actions" }, h("button", { onclick: () => history.back() }, "Back")),
  );
}
