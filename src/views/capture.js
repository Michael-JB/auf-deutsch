// Quick capture of words met in real life, and editing of any card.

import { formatGerman, parseGerman, toCaptureText } from "../capture.js";
import { h, toast } from "../dom.js";

const KEEP_POS = ["adj", "other", "phrase"]; // parsing can't tell these apart

function fields({ german = "", english = "", note = "" } = {}) {
  const preview = h("p", { class: "preview" });
  const germanInput = h("input", {
    id: "german", type: "text", lang: "de", value: german, autocomplete: "off", autocorrect: "off",
    spellcheck: "false", placeholder: "die Rechnung, -en",
  });
  const englishInput = h("input", { id: "english", type: "text", value: english, autocomplete: "off", placeholder: "bill, invoice" });
  const noteInput = h("input", { id: "note", type: "text", value: note, autocomplete: "off", placeholder: "optional: example, + Dativ, …" });

  const updatePreview = () => {
    const word = parseGerman(germanInput.value);
    preview.textContent = word.de ? `${word.pos} · ${formatGerman(word)}` : "";
  };
  germanInput.addEventListener("input", updatePreview);
  updatePreview();

  const element = [
    h("label", { for: "german" }, "German"),
    germanInput,
    h("p", { class: "hint" },
      "Nouns with article and plural: ", h("code", {}, "das Haus, ¨er"), " · verbs with Perfekt: ",
      h("code", {}, "abholen, hat abgeholt"), " · irregular: ", h("code", {}, "fahren, fährt, ist gefahren")),
    preview,
    h("label", { for: "english" }, "English"),
    englishInput,
    h("label", { for: "note" }, "Note"),
    noteInput,
  ];
  const read = () => ({
    word: parseGerman(germanInput.value),
    en: englishInput.value.trim(),
    note: noteInput.value.trim(),
  });
  return { element, read, focus: () => germanInput.focus() };
}

export function addView(app) {
  const form = fields();
  const save = async (event) => {
    event.preventDefault();
    const { word, en, note } = form.read();
    if (!word.de) return toast("Type the German first");
    await app.record("add", {
      card: `c-${crypto.randomUUID().slice(0, 8)}`,
      word: { ...word, ...(en ? { en } : {}), ...(note ? { note } : {}) },
    });
    toast(en ? "Saved, it'll come up in your next session" : "Saved to the inbox, add English later");
    app.render();
    document.getElementById("german")?.focus();
  };

  const inbox = [...app.cards.values()].filter((c) => !c.hidden && !c.word.en);
  return h("section", { class: "capture" },
    h("h2", {}, "Add a word"),
    h("form", { onsubmit: save }, form.element, h("button", { class: "primary", type: "submit" }, "Save")),
    inbox.length > 0 && [
      h("h3", {}, "Needs English"),
      h("ul", { class: "word-list" }, inbox.map((c) =>
        h("li", { onclick: () => app.go(`edit/${encodeURIComponent(c.id)}`) }, h("span", { class: "de" }, formatGerman(c.word))))),
    ],
  );
}

export function editView(app, cardId) {
  const card = app.cards.get(cardId);
  if (!card) return h("p", {}, "Word not found.");
  const form = fields({ german: toCaptureText(card.word), english: card.word.en ?? "", note: card.word.note ?? "" });

  const save = async (event) => {
    event.preventDefault();
    const { word, en, note } = form.read();
    if (!word.de) return toast("The German can't be empty");
    if (KEEP_POS.includes(word.pos) && KEEP_POS.includes(card.word.pos)) word.pos = card.word.pos;
    const next = { ...word, en: en || null, note: note || null };
    // Record only what changed; removed fields become null.
    const changes = {};
    for (const key of new Set([...Object.keys(card.word), ...Object.keys(next)])) {
      const value = next[key] ?? null;
      if ((card.word[key] ?? null) !== value) changes[key] = value;
    }
    if (Object.keys(changes).length) await app.record("edit", { card: card.id, word: changes });
    toast("Saved");
    history.back();
  };

  const toggleHidden = async () => {
    const hide = !card.hidden;
    await app.record(hide ? "hide" : "unhide", { card: card.id });
    toast(hide ? "Hidden, it won't come up again" : "Back in rotation");
    history.back();
  };

  return h("section", { class: "capture" },
    h("h2", {}, "Edit word"),
    h("form", { onsubmit: save },
      form.element,
      h("div", { class: "actions" },
        h("button", { type: "button", class: "secondary", onclick: () => history.back() }, "Cancel"),
        h("button", { type: "submit", class: "primary" }, "Save"),
      ),
    ),
    h("div", { class: "actions" },
      h("button", { type: "button", class: "link", onclick: toggleHidden }, card.hidden ? "Unhide this word" : "Hide this word"),
    ),
    card.reviews.length > 0 && h("p", { class: "muted small" },
      `Reviewed ${card.reviews.length}×. `,
      card.memory && `Memory lasts about ${Math.round(card.memory.stability)} days.`),
  );
}
