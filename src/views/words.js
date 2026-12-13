// Browse and search every word, filtered by learning status.

import { formatGerman } from "../capture.js";
import { h } from "../dom.js";
import { cardStatus } from "../model.js";

const FILTERS = ["all", "new", "learning", "known", "inbox", "hidden"];
const view = { filter: "all", query: "" }; // kept between renders

const statusOf = (card) => (!card.hidden && !card.word.en ? "inbox" : cardStatus(card));

export function wordsView(app) {
  const all = [...app.cards.values()].sort(
    (a, b) => (a.rank ?? -1) - (b.rank ?? -1) || (b.addedAt ?? 0) - (a.addedAt ?? 0),
  );
  const list = h("ul", { class: "word-list" });

  const update = () => {
    const q = view.query.trim().toLowerCase();
    const matches = all.filter((c) => {
      const status = statusOf(c);
      if (view.filter === "all" ? status === "hidden" : status !== view.filter) return false;
      return !q || `${c.word.de} ${c.word.en ?? ""} ${c.word.plural ?? ""}`.toLowerCase().includes(q);
    });
    list.replaceChildren(
      ...matches.slice(0, 500).map((c) =>
        h("li", { onclick: () => app.go(`edit/${encodeURIComponent(c.id)}`) },
          h("span", { class: `dot ${statusOf(c)}`, title: statusOf(c) }),
          h("span", { class: "de" }, formatGerman(c.word)),
          h("span", { class: "en" }, c.word.en ?? "—"),
        )),
    );
    if (!matches.length) list.append(h("li", { class: "muted" }, "No words here."));
  };

  const counts = Object.fromEntries(FILTERS.map((f) => [f, 0]));
  for (const c of all) {
    counts[statusOf(c)]++;
    if (statusOf(c) !== "hidden") counts.all++;
  }

  const chips = h("div", { class: "chips" },
    FILTERS.map((f) =>
      h("button", {
        class: view.filter === f ? "chip active" : "chip",
        onclick: () => {
          view.filter = f;
          app.render();
        },
      }, `${f} ${counts[f]}`)),
  );
  const search = h("input", {
    type: "search", placeholder: "Search German or English", value: view.query,
    oninput: (e) => {
      view.query = e.target.value;
      update();
    },
  });
  update();
  return h("section", { class: "words" }, search, chips, list);
}
