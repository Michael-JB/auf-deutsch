# Adding words

Words are added by editing `data/words.json`, one entry per line. New
cards are introduced in file order, so **insert new words at the top** of the
array so they come up next. Never change or reuse an existing `id`: reviews
refer to it.

```json
{"id":"rechnung","pos":"noun","de":"Rechnung","article":"die","plural":"Rechnungen","en":"bill; invoice"},
{"id":"abholen","pos":"verb","de":"abholen","en":"to pick up (sb/sth)","perfekt":"hat abgeholt"},
{"id":"fahren","pos":"verb","de":"fahren","en":"to drive; to go (by vehicle)","perfekt":"ist gefahren","present":"fährt"},
{"id":"lecker","pos":"adj","de":"lecker","en":"tasty"},
{"id":"trotzdem","pos":"other","de":"trotzdem","en":"nevertheless; anyway"},
{"id":"keine-ahnung","pos":"phrase","de":"Keine Ahnung.","en":"No idea."}
```

- `id`: lowercase ASCII slug of `de` (ä→ae, ö→oe, ü→ue, ß→ss), unique.
- Nouns: `article` der/die/das; `plural` is the full form, or `null`.
- Verbs: `perfekt` as in "er ___". Add `present` (the er-form) only when it is
  irregular. The app conjugates everything else (`src/conjugate.js`). Check
  new verbs with `node -e` against `conjugate()` and add any truly irregular
  ones to its `IRREGULAR` table.
- `en` is the prompt, so it must point to one German word: disambiguate in
  brackets, and no two entries may share an `en`. British English.
- Optional `note`: a short grammar hint such as "+ Dativ".

Run `npm test` before committing.
