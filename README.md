# Auf Deutsch

A spaced-repetition German trainer for one learner. Static web app, no
dependencies, progress synced through a private GitHub repo.

App: https://michael-jb.github.io/auf-deutsch/

## Cards

Every card is English → German: say the German, tap *Show*, then *Forgot* or
*Got it*.

| Card     | Asks                                                  | Made from                    |
|----------|-------------------------------------------------------|------------------------------|
| Word     | *house* → das Haus; *you go (on foot)* → du gehst | each entry in `words.json`  |
| Past     | *we went (on foot)* → wir sind gegangen               | each verb in `words.json`    |
| Sentence | *I need an appointment.* → Ich brauche einen Termin.  | each entry in `sentences.json` |

- Nouns are said with their article; on *Show* the card turns the gender's
  colour (der blue, die red, das green).
- Verbs and past cards ask a random subject each time, in natural English
  made from `en` and `enPast`: I, you (du), he, she, we, you (plural), they,
  you (formal). Verbs only used with es ask "it".
- A past card asks for the past you'd actually say: the simple past for sein,
  haben and the modal verbs (*wir waren*), the Perfekt for everything else.
- Words show an example sentence under the answer, to see the word in use.
  It is never asked.
- A sentence shows its topic's rule under the answer. Close enough counts,
  e.g. another correct word order.

## When cards come up

- Every card has its own memory (FSRS). It comes back when you'd be 90% likely
  to remember it. *Forgot* brings it back ten cards later; *Got it* the
  first time means you knew it already (about two weeks).
- The next card is the due card you're most likely to have forgotten. When
  nothing is due, a new card: alternately the next word (in file order) and
  the next practice card (a past or a sentence).
- A practice card waits until its verb, or every word of its sentence, has
  been practised. Ready ones come in the order they became ready.
- No daily limit. *Known* means you'd still remember it in three weeks
  (stability ≥ 21 days). Progress counts words only.

## Adding data

Three files in `data/`, one JSON object per line. `npm test` checks the rules.

**`words.json`**: the vocabulary, in teaching order. New words go at the top
so they come up next.

```json
{"id":"rechnung","pos":"noun","de":"Rechnung","article":"die","plural":"Rechnungen","en":"bill; invoice"},
{"id":"fahren","pos":"verb","de":"fahren","en":"to drive; to go (by vehicle)","perfekt":"ist gefahren","present":"fährt","enPast":"drove; went (by vehicle)"},
{"id":"kosten","pos":"verb","de":"kosten","en":"to cost","perfekt":"hat gekostet","enPast":"cost (past)","subject":"es"},
{"id":"lecker","pos":"adj","de":"lecker","en":"tasty","example":["Das Essen war sehr lecker.","The food was delicious."]},
{"id":"trotzdem","pos":"other","de":"trotzdem","en":"nevertheless; anyway"},
{"id":"keine-ahnung","pos":"phrase","de":"Keine Ahnung.","en":"No idea."}
```

- `id`: lowercase ASCII slug of `de` (ä→ae, ö→oe, ü→ue, ß→ss), unique across
  all files. Never change or reuse one: the history refers to it.
- `en` is the prompt, so it must point to one German word: disambiguate in
  brackets; no two words share an `en`. British English.
- Nouns: `article`; `plural` is the full form, or `null`.
- Verbs: `perfekt` as in "er ___"; `present` (the er-form) only when
  irregular; `enPast`, the English past with the same brackets as `en`;
  `subject: "es"` for verbs only used with es. Conjugation is derived
  (`src/conjugate.js`): check a new verb with `node -e` against `conjugate()`
  and add a truly irregular one to its `IRREGULAR` table.
- `note` (optional): a short hint such as "+ Dativ".
- `example`: `[German, English]`, one short everyday sentence using the word,
  for every word but phrases. Shown, never asked, so any grammar is fine, but
  it must not be the answer of a sentence card.

**`sentences.json`**: practice sentences, in any order.

```json
{"id":"ich-brauche-einen-termin","topic":"akkusativ","en":"I need an appointment.","de":"Ich brauche einen Termin.","words":["brauchen","termin"]}
```

- `topic`: an id from `topics.json`.
- `words`: the ids of the vocabulary it uses; the sentence waits until you've
  practised them all. Use only words in `words.json`.
- `en` unique, in plain English: "you" is du, "you … (plural)" is ihr,
  "you … (formal)" is Sie. Add a bracket wherever the English allows more
  than one German sentence.
- Only use grammar already learned. Not yet: Dativ, weil/dass.

**`topics.json`**: grammar topics, each with the one-line `rule` shown under
its sentences.

## How it works

- Static files on GitHub Pages: vanilla ES modules, no build step.
- Every answer is an event, `{id, at, device, type: "review", card, result, person?}`,
  kept in IndexedDB. Learning state is never stored: it is replayed from the
  events over the data on every start (`src/model.js`), so the rules can
  change and simply replay. Events for cards that no longer exist are ignored.
- Sync: each device writes its own `events/<YYYY-MM>/<device>.jsonl` to the
  private repo `auf-deutsch-db` through the GitHub API, so merging is a union.
- Code: `src/cards.js` card types, `src/model.js` replay and next card,
  `src/fsrs.js` scheduler, `src/conjugate.js` verb forms, `src/sync.js`,
  `src/views/`.

## Setup

1. Open the app (iPhone: Safari → Share → Add to Home Screen).
2. Settings → a fine-grained token for `auf-deutsch-db` with *Contents: Read and write*.

```sh
npm test    # unit tests, including the data rules
npm start   # http://localhost:8000
```
