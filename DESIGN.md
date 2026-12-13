# Design

Static files on GitHub Pages; all state in the browser (IndexedDB); a private
repo (`auf-deutsch-db`) as the sync point and backup.

## Words

`data/words.json` is the word list, in teaching order. Words are added by
editing it (see CLAUDE.md). Verb conjugations are derived in
`src/conjugate.js` from the infinitive, the Perfekt and an irregular er-form.
Regular, stem-changing, separable and reflexive verbs follow rules. Truly
irregular verbs (sein, haben, werden, wissen, tun, modals) are listed in full,
with the simple past for sein, haben and the modals.

## Cards

Every word is asked English → German: say it (nouns with their article), then
*Show* and grade yourself. Verbs ask for one person (*to go · du*). A revealed
noun card is tinted by gender (der blue, die red, das green).

## Grammar

`src/grammar.js` defines one card per rule. Each review draws a fresh example
from the word list, so you learn the rule rather than the sentences. Case
rules are tapped and checked by the app (*Ich brauche ___ Termin.* → den);
word-order rules are said and self-graded (*du · müssen · aufstehen*).
A new grammar card comes up after every 5 new words. Grammar cards are not
counted as words in Progress.

## Event log

Nothing derived is stored. Each answer is an event:

```json
{"id":"…uuid…","at":1765650000000,"device":"iphone-k3x9","type":"review","card":"zeit","result":"good","article":"die"}
```

`result` is `again` or `good`. Optional `article` (the form tapped on a grammar card) and
`person` (asked for a verb) are kept for stats. On start, the word list plus
all events, sorted by time, are replayed into cards (`src/model.js`). So the
scheduler can change and simply replay, and merging devices is a set union.
Event types from earlier versions are ignored. The old results `intro` and
`known` still count, as Again and Easy.

## Sync

Remote layout: `events/<YYYY-MM>/<device>.jsonl`. Each device writes only its
own files, so devices never conflict. Pull downloads files whose blob sha has
changed. Push rewrites this device's files for months with new events. A fresh
install pulls everything back. The token is a fine-grained PAT limited to the
data repo, with *Contents: read/write*.

## Scheduling

FSRS-5 with default weights (`src/fsrs.js`). A card is due when predicted
recall falls to 90%. Intervals of a day or more snap to whole days, and a
day starts at 4am. *Forgot* (or a wrong tap on a grammar card) is Again: the card comes back
three cards later. *Got it* is Good, or Easy the first time a card is seen,
since you knew it already.

There is no daily limit. The next card is always the due card least likely
to be remembered, and a new card only when nothing is due, so a pile of
reviews slows down new words on its own.

"Known" means stability ≥ 21 days: you would still recall it in three weeks.
