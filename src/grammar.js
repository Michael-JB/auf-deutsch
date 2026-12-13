// Grammar cards: one card per rule, with a fresh example drawn from the word
// list each time it is reviewed, so you learn the rule, not the sentences.
//
//   tap: pick the missing form; the app checks it
//   say: say the sentence, reveal, self-grade

import { PERSONS, REFLEXIVE, analyse, conjugate } from "./conjugate.js";

// Things that make sense after "Ich brauche / suche / habe …" and "Hast du …?"
const OBJECTS = ["termin", "fahrkarte", "schluessel", "ausweis", "formular", "handy", "rezept", "tuete",
  "flasche", "wohnung", "brief", "paket", "fahrrad", "auto", "vertrag", "konto", "reisepass"];
const FRAMES = [["Ich brauche", "."], ["Ich suche", "."], ["Ich habe", "."], ["Hast du", "?"]];

const AKKUSATIV = {
  definite: { der: "den", die: "die", das: "das", options: ["der", "die", "das", "den"], hint: "the" },
  indefinite: { der: "einen", die: "eine", das: "ein", options: ["ein", "eine", "einen"], hint: "a" },
  kein: { der: "keinen", die: "keine", das: "kein", options: ["kein", "keine", "keinen"], hint: "no" },
};

const MODALS = ["koennen", "muessen", "wollen", "duerfen", "sollen"];
const MODAL_VERBS = ["anrufen", "aufstehen", "abholen", "arbeiten", "warten", "bezahlen", "einkaufen", "kochen",
  "lernen", "schlafen", "bleiben", "kommen", "gehen", "fahren", "umsteigen", "aussteigen", "sich-anmelden",
  "ausfuellen", "unterschreiben", "absagen", "umziehen", "essen-verb", "trinken", "lesen", "schreiben",
  "sprechen", "bestellen", "besuchen"];

const pick = (list, random) => list[Math.floor(random() * list.length)];
const capitalise = (s) => s[0].toUpperCase() + s.slice(1);

function akkusativ(kind) {
  const table = AKKUSATIV[kind];
  return (words, random) => {
    const noun = words.get(pick(OBJECTS, random));
    const [before, end] = pick(FRAMES, random);
    return {
      ask: "tap",
      before,
      after: `${noun.de}${end}`,
      hint: `${table.hint} ${noun.en.split(";")[0].replace(/ \(.*\)$/, "")}`,
      options: table.options,
      answer: table[noun.article],
    };
  };
}

function modalOrder(words, random) {
  const i = Math.floor(random() * PERSONS.length);
  const modal = words.get(pick(MODALS, random));
  const verb = words.get(pick(MODAL_VERBS, random));
  const { reflexive } = analyse(verb);
  const infinitive = verb.de.replace(/^sich /, "");
  const sentence = [PERSONS[i], conjugate(modal).present[i], reflexive && REFLEXIVE[i], infinitive].filter(Boolean).join(" ");
  return {
    ask: "say",
    prompt: `${PERSONS[i]} · ${modal.de} · ${verb.de}`,
    answer: `${capitalise(sentence)}.`,
  };
}

/** In teaching order. `en` is the card's title. */
export const RULES = [
  { id: "g-akk-definite", en: "Akkusativ: der → den", make: akkusativ("definite") },
  { id: "g-modal-order", en: "Modal verbs: infinitive at the end", make: modalOrder },
  { id: "g-akk-indefinite", en: "Akkusativ: ein → einen", make: akkusativ("indefinite") },
  { id: "g-akk-kein", en: "Akkusativ: kein → keinen", make: akkusativ("kein") },
];

/** Entries to add to the card list, alongside the words. */
export const grammarCards = () => RULES.map(({ id, en }) => ({ id, kind: "grammar", pos: "grammar", en }));

/** A fresh example for a grammar card. `words` maps id → word. */
export function example(cardId, words, random = Math.random) {
  return RULES.find((r) => r.id === cardId).make(words, random);
}
