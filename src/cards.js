// The card types, built from the data files. See README.md for what each one
// asks and when it comes up.
//   word      every entry of data/words.json
//   past      one per verb: "we went" → wir sind gegangen
//   sentence  every entry of data/sentences.json, with its topic's rule
// A card may list `requires`: ids of cards that must have been practised
// before it can come up (a verb before its past, a sentence's words).

import { PERSONS, conjugate } from "./conjugate.js";

// The English and German subject for each person in a past prompt.
// PERSONS's "Sie" also stands for sie (they), which reads better in English.
const EN_SUBJECT = { ich: "I", du: "you (du)", er: "he", wir: "we", ihr: "you (ihr)", Sie: "they" };
const DE_SUBJECT = { ich: "ich", du: "du", er: "er", wir: "wir", ihr: "ihr", Sie: "sie" };

/** The persons a verb is asked in: just "es" for verbs like kosten. */
export const personsFor = (verb) => (verb.subject === "es" ? ["er"] : PERSONS);

/** How a person is shown in German, for this verb ("es" for an es-verb). */
export const germanSubject = (verb, person, past = false) =>
  verb.subject === "es" ? "es" : past ? DE_SUBJECT[person] : person;

/**
 * The past you'd actually say: the simple past (Präteritum) for sein, haben
 * and the modal verbs, the Perfekt for everything else.
 * @returns {{ forms: string[], simple: boolean }}
 */
export function spokenPast(verb) {
  const { past, perfekt } = conjugate(verb);
  return past ? { forms: past, simple: true } : { forms: perfekt, simple: false };
}

/** The English prompt of a past card: "we went (on foot)", "it happened". */
export function pastPrompt(verb, person) {
  if (verb.subject === "es") return `it ${verb.enPast}`;
  const were = ["du", "wir", "ihr", "Sie"].includes(person); // you were, we were, they were
  return `${EN_SUBJECT[person]} ${were ? verb.enPast.replace(/\bwas\b/g, "were") : verb.enPast}`;
}

/** Every card, in teaching order: words, then past forms, then sentences. */
export function allCards({ words, sentences, topics }) {
  const rules = new Map(topics.map((t) => [t.id, t.rule]));
  const verbs = words.filter((w) => w.pos === "verb");
  return [
    ...words.map((w) => ({ kind: "word", ...w })),
    ...verbs.map((v) => ({ ...v, id: `${v.id}.past`, kind: "past", requires: [v.id] })),
    ...sentences.map(({ words: requires, ...s }) => ({ ...s, kind: "sentence", rule: rules.get(s.topic), requires })),
  ];
}
