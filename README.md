# Auf Deutsch

Spaced-repetition German flashcards for one learner: words, verb forms and
short sentences, English → German. A static web app with no dependencies;
progress syncs between devices through a private GitHub repo.

App: https://michael-jb.github.io/auf-deutsch/

## Setup

1. Open the app (iPhone: Safari → Share → Add to Home Screen).
2. Settings → a fine-grained token for `auf-deutsch-db` with *Contents: Read and write*.

```sh
npm test    # unit tests, including the data rules
npm start   # http://localhost:8000
```
