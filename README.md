# Auf Deutsch

A small spaced-repetition app for learning German vocabulary, aimed at
**speaking**: you see English and produce the German, with the grammar that
matters attached (articles and plurals on nouns, Perfekt on verbs).

- Static web app: plain HTML, CSS and JavaScript modules. No framework, no
  build step, no runtime dependencies.
- Runs on GitHub Pages, installs to the iPhone home screen, works offline.
- Your history is an append-only event log, synced between devices through a
  private GitHub repository. No server.

See [DESIGN.md](DESIGN.md) for how it works and why.

## Setup

### 1. Host the app

In this repo's **Settings → Pages**, set *Source* to *Deploy from a branch*,
branch `main`, folder `/ (root)`. The app is then at
`https://michael-jb.github.io/auf-deutsch/`.

### 2. Create a token for the data repo

Progress is stored in the private repo `Michael-JB/auf-deutsch-db`.
Create a [fine-grained personal access token](https://github.com/settings/personal-access-tokens/new):

- **Repository access:** *Only select repositories* → `auf-deutsch-db`
- **Permissions:** *Contents* → *Read and write* (nothing else)
- **Expiration:** your call; a long one saves re-entering it

The token can only touch that one repo. It is kept in the browser's storage on
each device and never leaves it except to talk to `api.github.com`.

### 3. On each device

1. Open the app URL. On iPhone use Safari, then *Share → Add to Home Screen*,
   and open it from the home screen (the home-screen app has its own storage,
   so set it up there, not in a Safari tab).
2. Go to **Settings**, paste the token, *Save*. The app syncs straight away.

Sync then runs by itself when the app opens, when you leave it, and shortly
after you practise or add a word. The badge in the corner shows its state;
tap it to sync now.

## Using it

- **Practise.** New words are shown with their answer: tap *Learn it* (or
  *I know this* to skip it for a few weeks). Reviews show English: say the
  German out loud, then reveal. For nouns, tap der/die/das first: the app
  checks it, and a wrong article counts as forgotten. Then *Forgot* or *Got it*.
  🔊 reads the answer with the device's German voice.
- **Add.** Type what you met, in dictionary shorthand:
  `die Rechnung, -en` · `das Haus, ¨er` · `abholen, hat abgeholt` ·
  `fahren, fährt, ist gefahren` · `Keine Ahnung`. English is optional: words
  without it wait under *Needs English* and don't come up until you add it.
  Captured words are introduced before the starter list.
- **Words.** Search everything, fix mistakes, hide words you don't want.
- **Progress.** Words known (memory lasting at least three weeks), the trend,
  your practice calendar and streak.
- **Settings.** New words per day (default 10), and an export of the whole
  history.

## Development

```sh
npm test         # unit tests (Node's built-in runner, no install needed)
npm start        # serves on http://localhost:8000 (needs python3)
```

Layout:

```
index.html, app.css     the page
sw.js                   offline support (network first, cache fallback)
data/words.json         ~300 curated starter words, in teaching order
src/fsrs.js             the FSRS-5 scheduler (pure)
src/model.js            replays events into cards; builds a session (pure)
src/capture.js          parses "die Rechnung, -en" etc. (pure)
src/stats.js            progress numbers (pure)
src/sync.js             GitHub sync (pure apart from the injected client)
src/store.js            IndexedDB persistence
src/app.js              app shell: state, routing, recording events, sync
src/views/*.js          one module per screen
test/*.test.js          tests for the pure modules
```

The starter list is plain JSON: edit it freely, but **never change an
existing `id`**, since reviews refer to it. New entries are introduced in file
order.
