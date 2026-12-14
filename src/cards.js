// The card types, built from the data files. See README.md for what each one
// asks and when it comes up.
//   word      every entry of data/words.json
//   past      one per verb: "we went" → wir sind gegangen
//   sentence  every entry of data/sentences.json, with its topic's rule
// A card may list `requires`: ids of cards that must have been practised
// before it can come up (a verb before its past, a sentence's words).

import { PERSONS, conjugate } from "./conjugate.js";

// The English subject for each person: plain "you" is du.
const EN_SUBJECT = { ich: "I", du: "you", er: "he", wir: "we", ihr: "you (plural)", Sie: "you (formal)" };

/** The persons a verb is asked in: just "es" for verbs like kosten. */
export const personsFor = (verb) => (verb.subject === "es" ? ["er"] : PERSONS);

/** How a person is shown in German, for this verb ("es" for an es-verb). */
export const germanSubject = (verb, person) => (verb.subject === "es" ? "es" : person);

/** The English subject: "it" for an es-verb. */
const englishSubject = (verb, person) => (verb.subject === "es" ? "it" : EN_SUBJECT[person]);

const MODALS = new Set(["can", "must", "may", "should", "will"]);
const BE = { ich: "am", er: "is" };

/** One English verb in the present for a person: go → goes, be → is. */
function presentForm(verb, person) {
  if (verb === "be") return BE[person] ?? "are";
  if (person !== "er" || MODALS.has(verb)) return verb;
  if (verb === "have") return "has";
  if (/(s|x|z|ch|sh|o)$/.test(verb)) return `${verb}es`;
  if (/[^aeiou]y$/.test(verb)) return `${verb.slice(0, -1)}ies`;
  return `${verb}s`;
}

/**
 * The English prompt of a present verb card, from its `en`:
 * "to see" → "you (plural) see", "must; to have to" → "he must; has to".
 */
export function presentPrompt(verb, person) {
  const p = verb.subject === "es" ? "er" : person;
  const meanings = verb.en.split("; ").map((meaning) => {
    const [first, ...rest] = meaning.replace(/^to /, "").split(" ");
    return [presentForm(first, p), ...rest].join(" ");
  });
  return `${englishSubject(verb, person)} ${meanings.join("; ")}`;
}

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
  const were = verb.subject !== "es" && !["ich", "er"].includes(person); // you were, we were
  return `${englishSubject(verb, person)} ${were ? verb.enPast.replace(/\bwas\b/g, "were") : verb.enPast}`;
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
