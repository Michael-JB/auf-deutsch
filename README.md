# Auf Deutsch

Spaced-repetition German vocabulary trainer. Static web app, no dependencies,
synced through a private GitHub repo. See [DESIGN.md](DESIGN.md).

App: https://michael-jb.github.io/auf-deutsch/

## Setup per device

1. Open the app (iPhone: Safari → Share → Add to Home Screen, then open it from there).
2. Settings → paste a fine-grained token for `auf-deutsch-db` with *Contents: Read and write*.

## Development

```sh
npm test    # unit tests
npm start   # http://localhost:8000
```

Never change an existing `id` in `data/words.json`.
