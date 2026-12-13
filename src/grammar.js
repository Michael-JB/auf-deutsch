// Grammar cards: one card per rule, with a fresh example drawn from the word
// list each time it is reviewed, so you learn the rule, not the sentences.
//
//   tap: pick the missing form; the app checks it
//   say: say the sentence, reveal, self-grade

import { PERSONS, REFLEXIVE, analyse, conjugate } from "./conjugate.js";

// Things that make sense after "Ich brauche / suche / habe …" and "Hast du …?"
const OBJECTS = ["termin", "fahrkarte", "schluessel", "ausweis", "formular", "handy", "rezept", "tuete",
  "flasche", "wohnung", "brief", "paket", "fahrrad", "auto", "vertrag", "konto", "reisepass"];
const FRAMES = [
  { de: "Ich brauche", end: ".", en: "I need", not: "I don't need" },
  { de: "Ich suche", end: ".", en: "I'm looking for", not: "I'm not looking for" },
  { de: "Ich habe", end: ".", en: "I have", not: "I don't have" },
  { de: "Hast du", end: "?", en: "Do you have", not: "Don't you have" },
];

const AKKUSATIV = {
  definite: { der: "den", die: "die", das: "das", options: ["der", "die", "das", "den"], en: "the" },
  indefinite: { der: "einen", die: "eine", das: "ein", options: ["ein", "eine", "einen"], en: "a" },
  kein: { der: "keinen", die: "keine", das: "kein", options: ["kein", "keine", "keinen"], en: "no" },
};

// English for each modal, by person (ich, du, er, wir, ihr, Sie).
const MODALS = {
  koennen: ["can"],
  muessen: ["have to", "have to", "has to", "have to", "have to", "have to"],
  wollen: ["want to", "want to", "wants to", "want to", "want to", "want to"],
  duerfen: ["am allowed to", "are allowed to", "is allowed to", "are allowed to", "are allowed to", "are allowed to"],
  sollen: ["should"],
};
const PRONOUNS_EN = ["I", "you", "he", "we", "you (all)", "you (formal)"];
const MODAL_VERBS = ["anrufen", "aufstehen", "abholen", "arbeiten", "warten", "bezahlen", "einkaufen", "kochen",
  "lernen", "schlafen", "bleiben", "kommen", "gehen", "fahren", "umsteigen", "aussteigen", "sich-anmelden",
  "ausfuellen", "unterschreiben", "absagen", "umziehen", "essen-verb", "trinken", "lesen", "schreiben",
  "sprechen", "bestellen", "besuchen"];

// How many words of each list you must have seen before a rule comes up.
const MIN_SEEN = 3;

const pick = (list, random) => list[Math.floor(random() * list.length)];
const capitalise = (s) => s[0].toUpperCase() + s.slice(1);
/** "ticket (for transport); fare" → "ticket" */
const nounEnglish = (en) => en.split(";")[0].replace(/\s*\(.*?\)/g, "").trim();
/** "to fill in (a form)" → "fill in (a form)": for verbs the bracket carries meaning. */
const verbEnglish = (en) => en.split(";")[0].replace(/^to /, "").trim();
const aOrAn = (word) => (/^[aeiou]/i.test(word) || /^[A-Z]{2}/.test(word) ? "an" : "a");

function akkusativ(kind) {
  const table = AKKUSATIV[kind];
  return {
    pools: { nouns: OBJECTS },
    make: ({ nouns }, words, random) => {
      const noun = words.get(pick(nouns, random));
      const frame = pick(FRAMES, random);
      const thing = nounEnglish(noun.en);
      const article = kind === "definite" ? "the" : aOrAn(thing);
      const english = kind === "kein" ? `${frame.not} ${article} ${thing}` : `${frame.en} ${article} ${thing}`;
      return {
        ask: "tap",
        before: frame.de,
        after: `${noun.de}${frame.end}`,
        hint: `${table.en === "a" ? article : table.en} ${thing}`,
        options: table.options,
        answer: table[noun.article],
        noun: `${noun.article} ${noun.de}`,
        english: `${english}${frame.end}`,
      };
    },
  };
}

const modalOrder = {
  pools: { modals: Object.keys(MODALS), verbs: MODAL_VERBS },
  make: ({ modals, verbs }, words, random) => {
    const i = Math.floor(random() * PERSONS.length);
    const modalId = pick(modals, random);
    const modal = words.get(modalId);
    const verb = words.get(pick(verbs, random));
    const { reflexive } = analyse(verb);
    const infinitive = verb.de.replace(/^sich /, "");
    const sentence = [PERSONS[i], conjugate(modal).present[i], reflexive && REFLEXIVE[i], infinitive].filter(Boolean).join(" ");
    const modalEn = MODALS[modalId][i] ?? MODALS[modalId][0];
    return {
      ask: "say",
      prompt: `${PERSONS[i]} · ${modal.de} · ${verb.de}`,
      answer: `${capitalise(sentence)}.`,
      english: `${capitalise(PRONOUNS_EN[i])} ${modalEn} ${verbEnglish(verb.en)}.`,
    };
  },
};

/**
 * In teaching order. `en` names the card (it is not shown while asking, as it
 * would give the answer away); `explain` is shown with the answer.
 */
export const RULES = [
  {
    id: "g-akk-definite", en: "Akkusativ: der → den", ...akkusativ("definite"),
    explain: "Akkusativ: der becomes den. die and das stay the same.",
  },
  {
    id: "g-modal-order", en: "Modal verbs: word order", ...modalOrder,
    explain: "The modal verb comes second; the other verb goes to the end, unchanged.",
  },
  {
    id: "g-akk-indefinite", en: "Akkusativ: ein → einen", ...akkusativ("indefinite"),
    explain: "Akkusativ: ein becomes einen for der-words. eine and ein (das-words) stay the same.",
  },
  {
    id: "g-akk-kein", en: "Akkusativ: kein → keinen", ...akkusativ("kein"),
    explain: "Akkusativ: kein becomes keinen for der-words. keine and kein (das-words) stay the same.",
  },
];

/** Entries to add to the card list, alongside the words. */
export const grammarCards = () => RULES.map(({ id, en, explain }) => ({ id, kind: "grammar", pos: "grammar", en, explain }));

const ruleFor = (cardId) => RULES.find((r) => r.id === cardId);

/** Each of the rule's word lists, narrowed to the words you have seen. */
function seenPools(rule, seen) {
  return Object.fromEntries(Object.entries(rule.pools).map(([name, ids]) => [name, ids.filter((id) => seen.has(id))]));
}

/** Whether a rule can come up yet: enough of its words have been seen (modals: one is enough). */
export function isReady(cardId, seen) {
  return Object.entries(seenPools(ruleFor(cardId), seen))
    .every(([name, ids]) => ids.length >= (name === "modals" ? 1 : MIN_SEEN));
}

/**
 * A fresh example for a grammar card, using only words you have seen.
 * `words` maps id → word; `seen` is a Set of word ids.
 */
export function example(cardId, words, seen, random = Math.random) {
  const rule = ruleFor(cardId);
  return rule.make(seenPools(rule, seen), words, random);
}
