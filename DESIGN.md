# Design

## Goals

Communication first: produce German from English, with the grammar you need to
say it right. Simple enough to read in an afternoon, with nothing to host or
keep patched.

## Architecture

```
 iPhone (home-screen app)          laptop (browser)
 ┌──────────────────────┐          ┌──────────────────────┐
 │ static app (Pages)   │          │ static app (Pages)   │
 │ IndexedDB: event log │          │ IndexedDB: event log │
 └─────────┬────────────┘          └──────────┬───────────┘
           │   GitHub REST API, fine-grained token
           └────────────► auf-deutsch-db ◄────┘
                    events/2026-12/iphone-k3x9.jsonl
                    events/2026-12/mac-p0q1.jsonl
```

The app is static files on GitHub Pages. All state lives in the browser, and
a private repo is the sync point and the backup. Git gives you history for free.

## Data: an append-only event log

Nothing derived is stored. Every action is an event:

```json
{"id":"…uuid…","at":1765650000000,"device":"iphone-k3x9","type":"review","card":"rechnung","result":"good","article":"die"}
```

| type            | fields                         | meaning                                   |
|-----------------|--------------------------------|-------------------------------------------|
| `add`           | `card`, `word`                 | you captured a word                       |
| `edit`          | `card`, `word` (changed fields; `null` clears a field) | you corrected a card |
| `hide`/`unhide` | `card`                         | take a card out of rotation / put it back |
| `review`        | `card`, `result`, `article?`   | one answer                                |

`result` is `intro` (first sight, answer shown), `again`, `good`, or `known`
("I know this" on a new card). `article` is what you tapped for a noun.

On start the app replays the starter list plus all events, sorted by time,
into cards with their scheduling state (`src/model.js`). This means:

- **The full history is kept**, so stats can be added later from old data.
- **The scheduler can change.** Edit `src/fsrs.js` and the whole history
  is replayed under the new rules.
- **Merging is a set union.** Events are de-duplicated by id. There are no
  conflicts to resolve.

Seed words live in `data/words.json` (in the app repo) with stable ids.
Captured words get a random `c-…` id. An event for an unknown card is ignored.

Size: about 120 bytes per review. A heavy year (100 reviews a day) is about
4 MB and replays in milliseconds.

## Sync

Remote layout: `events/<YYYY-MM>/<device>.jsonl`. The month is UTC, and each
file is sorted by time.

1. **Pull:** list the branch's tree (one request). For each event file whose
   blob sha differs from the last one seen, download it and insert its events.
2. **Push:** for each month in which this device recorded events since the
   last push, rewrite this device's file for that month from the local log
   (one commit per file).

Each device writes only its own files, so a push never conflicts with another
device. Rewriting the whole month file from local data is idempotent: an
interrupted sync is fixed by the next one. Monthly files keep each write small.
A fresh install (with a new device id) pulls everything back.

The token is a fine-grained PAT limited to the data repo, with
*Contents: read/write*. It is stored in IndexedDB on each device. The app
repo is public and contains no personal data.

**Settings → Export** downloads the whole log as one JSONL file.

## Scheduling: FSRS-5

Each card has a *stability* S (days until recall probability falls to 90%)
and a *difficulty* D (1–10). Reviews update them using FSRS-5's published
default weights (`src/fsrs.js`, about 100 lines). The next review is due when
predicted recall falls to 90%. That equals S days. Intervals of a day or
more snap to whole days, and a day starts at 4am.

Grading is deliberately two-button, since FSRS works well with pass/fail:

| situation                          | result  | FSRS grade |
|------------------------------------|---------|------------|
| new card, *Learn it*               | `intro` | Again      |
| new card, *I know this*            | `known` | Easy (first interval about 2 weeks) |
| *Forgot*, or wrong article         | `again` | Again      |
| *Got it*                           | `good`  | Good       |

A new or forgotten card comes back three cards later in the same session. A
same-day review uses FSRS-5's short-term stability formula, so the in-session
retry counts for a little, not a lot.

**Sessions** contain every due card (least likely to be remembered first),
plus up to *N* new cards a day (default 10) spread evenly among them. Captured
words come before starter words.

## Progress

- **Words known:** cards with S ≥ 21 days. You would still recall them in three
  weeks. This is the headline number, charted over 90 days.
- **Streak** and a 16-week practice calendar.
- Recall rate and article accuracy over 30 days, starter-list coverage, and a
  7-day forecast.

## Not in v1 (ideas)

- Sentence-pattern cards for grammar you keep getting wrong (e.g. Dativ after
  *mit*): a new `pos: "pattern"` with a cloze prompt fits the same model.
- Recognition (German → English) cards for passive vocabulary.
- Fitting FSRS weights to your own history once there are a few thousand
  reviews, possible because the full log is kept.
- Leeches: flag cards forgotten many times so they can be rewritten.
