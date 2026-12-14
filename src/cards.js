// The card types, built from the data files. See README.md for what each one
// asks and when it comes up.
//   word      every entry of data/words.json
//   past      one per verb: "we went" → wir sind gegangen
//   sentence  every entry of data/sentences.json, with its topic's rule
// A card may list `requires`: ids of cards that must have been practised
// before it can come up (a verb before its past, a sentence's words).

import { conjugate } from "./conjugate.js";

/**
 * The subjects a verb card asks in. `form` is the conjugation row (ich, du,
 * er/sie/es, wir, ihr, sie/Sie). "she" and "they" are there for the sie /
 * sie / Sie trap: same pronoun, different ending. `key` is what events store.
 */
export const SUBJECTS = [
  { key: "ich", de: "ich", en: "I", form: 0 },
  { key: "du", de: "du", en: "you", form: 1 },
  { key: "er", de: "er", en: "he", form: 2 },
  { key: "sie", de: "sie", en: "she", form: 2 },
  { key: "wir", de: "wir", en: "we", form: 3 },
  { key: "ihr", de: "ihr", en: "you (plural)", form: 4 },
  { key: "sie-plural", de: "sie", en: "they", form: 5 },
  { key: "Sie", de: "Sie", en: "you (formal)", form: 5 },
];
const IT = { key: "es", de: "es", en: "it", form: 2 };

/** The subjects a verb is asked in: just "it" for verbs like kosten. */
export const subjectsFor = (verb) => (verb.subject === "es" ? [IT] : SUBJECTS);

/** A subject by the key stored in events (er for keys from older versions). */
export const subjectByKey = (key) => [...SUBJECTS, IT].find((s) => s.key === key) ?? SUBJECTS[2];

const MODALS = new Set(["can", "must", "may", "should", "will"]);

/** One English verb in the present for a subject: go → goes, be → is. */
function presentForm(verb, { form }) {
  if (verb === "be") return form === 0 ? "am" : form === 2 ? "is" : "are";
  if (form !== 2 || MODALS.has(verb)) return verb;
  if (verb === "have") return "has";
  if (/(s|x|z|ch|sh|o)$/.test(verb)) return `${verb}es`;
  if (/[^aeiou]y$/.test(verb)) return `${verb.slice(0, -1)}ies`;
  return `${verb}s`;
}

/**
 * The English prompt of a present verb card, from its `en`:
 * "to see" → "you (plural) see", "must; to have to" → "she must; has to".
 */
export function presentPrompt(verb, subject) {
  const meanings = verb.en.split("; ").map((meaning) => {
    const [first, ...rest] = meaning.replace(/^to /, "").split(" ");
    return [presentForm(first, subject), ...rest].join(" ");
  });
  return `${subject.en} ${meanings.join("; ")}`;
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
export function pastPrompt(verb, subject) {
  const were = subject.form !== 0 && subject.form !== 2; // you were, we were, they were
  return `${subject.en} ${were ? verb.enPast.replace(/\bwas\b/g, "were") : verb.enPast}`;
}

/** Every card, in teaching order: words, then past forms, then sentences. */
export function allCards({ words, sentences, topics }) {
  const rules = new Map(topics.map((t) => [t.id, t.rule]));
  const verbs = words.filter((w) => w.pos === "verb");
  const pasts = verbs.map((v) => ({ ...v, id: `${v.id}.past`, kind: "past", requires: [v.id] }));
  const said = sentences.map(({ words: requires, ...s }) => ({ ...s, kind: "sentence", rule: rules.get(s.topic), requires }));
  // Past forms and sentences take turns, so neither waits for the other.
  const practice = Array.from({ length: Math.max(pasts.length, said.length) }, (_, i) => [pasts[i], said[i]]).flat().filter(Boolean);
  return [...words.map((w) => ({ kind: "word", ...w })), ...practice];
}
