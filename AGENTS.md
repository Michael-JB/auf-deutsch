# Notes for agents

## Cards

English prompt → say the German → *Show* → *Forgot* / *Got it*.

- **Word**: each entry in `data/words.json`. Nouns are said with their
  article. Verbs ask a random subject in natural English: *she goes* →
  sie geht.
- **Past**: one per verb: *we went* → wir sind gegangen. Simple past for
  sein, haben and modals, Perfekt for the rest.
- **Sentence**: each entry in `data/sentences.json`, with its topic's rule
  under the answer.

Each card is scheduled on its own (FSRS, 90% recall). *Forgot* brings it
back ten cards later. New cards alternate between the next word and the
next ready past or sentence; those wait until their words are practised.

## Adding data

One JSON object per line. Run `npm test`: it checks these rules.

**`data/words.json`**, in teaching order. New words go at the top.

```json
{"id":"rechnung","pos":"noun","de":"Rechnung","article":"die","plural":"Rechnungen","en":"bill; invoice","example":["Die Rechnung, bitte!","The bill, please!"]},
{"id":"fahren","pos":"verb","de":"fahren","en":"to drive; to go (by vehicle)","perfekt":"ist gefahren","present":"fährt","enPast":"drove; went (by vehicle)","example":["…","…"]},
```

- `id`: ASCII slug of `de` (ä→ae, ö→oe, ü→ue, ß→ss), unique. Never change one.
- `pos`: noun, verb, adj, other or phrase.
- `en`: the prompt. One German word per prompt; disambiguate in brackets;
  unique. British English.
- Nouns: `article`, `plural` (full form or `null`).
- Verbs: `perfekt` as in "er ___"; `present` (er-form) only if irregular;
  `enPast`, with the same brackets as `en`; `subject: "es"` for es-only
  verbs (kosten). Check new verbs against `conjugate()` in `src/conjugate.js`.
- `example`: `[German, English]`, for every word but phrases. Never asked.
- `note`: optional hint, e.g. "+ Dativ".

**`data/sentences.json`**, any order.

```json
{"id":"ich-brauche-einen-termin","topic":"akkusativ","en":"I need an appointment.","de":"Ich brauche einen Termin.","words":["brauchen","termin"]}
```

- `topic`: an id in `data/topics.json` (each topic has a one-line `rule`).
- `words`: the ids it uses, all in `words.json`.
- `en`: unique. "you" is du, "(plural)" ihr, "(formal)" Sie.
- Only grammar the learner knows. Not yet: Dativ, weil/dass.

## Code

Every answer is an event in IndexedDB; state is replayed from events over
the data (`src/model.js`), so rules can change freely. Sync writes each
device's events to the private repo `auf-deutsch-db`. Card types live in
`src/cards.js`.
