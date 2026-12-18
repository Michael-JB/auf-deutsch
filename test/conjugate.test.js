import { test } from "node:test";
import assert from "node:assert/strict";
import { analyse, conjugate } from "../src/conjugate.js";

const present = (word) => conjugate(word).present;

test("regular verbs, with -e- after t/d and consonant + n", () => {
  assert.deepEqual(present({ de: "machen", perfekt: "hat gemacht" }), ["mache", "machst", "macht", "machen", "macht", "machen"]);
  assert.deepEqual(present({ de: "arbeiten", perfekt: "hat gearbeitet" }), ["arbeite", "arbeitest", "arbeitet", "arbeiten", "arbeitet", "arbeiten"]);
  assert.deepEqual(present({ de: "öffnen", perfekt: "hat geöffnet" }).slice(1, 3), ["öffnest", "öffnet"]);
  assert.deepEqual(present({ de: "lernen", perfekt: "hat gelernt" }).slice(1, 3), ["lernst", "lernt"]);
  assert.equal(present({ de: "heißen", perfekt: "hat geheißen" })[1], "heißt");
  assert.deepEqual(present({ de: "dauern", perfekt: "hat gedauert" }).slice(0, 2), ["dauere", "dauerst"]);
});

test("stem changes apply to du and er only", () => {
  assert.deepEqual(present({ de: "fahren", present: "fährt", perfekt: "ist gefahren" }), ["fahre", "fährst", "fährt", "fahren", "fahrt", "fahren"]);
  assert.deepEqual(present({ de: "lesen", present: "liest", perfekt: "hat gelesen" }).slice(1, 3), ["liest", "liest"]);
  assert.equal(present({ de: "halten", present: "hält", perfekt: "hat gehalten" })[1], "hältst");
});

test("separable and reflexive verbs", () => {
  assert.deepEqual(analyse({ de: "anrufen", perfekt: "hat angerufen" }).prefix, "an");
  assert.equal(analyse({ de: "unterschreiben", perfekt: "hat unterschrieben" }).prefix, "");
  assert.equal(analyse({ de: "vergessen", perfekt: "hat vergessen" }).prefix, "");
  assert.equal(present({ de: "einladen", present: "lädt ein", perfekt: "hat eingeladen" })[1], "lädst ein");
  const anmelden = conjugate({ de: "sich anmelden", perfekt: "hat sich angemeldet" });
  assert.equal(anmelden.present[0], "melde mich an");
  assert.equal(anmelden.perfekt[4], "habt euch angemeldet");
});

test("Perfekt uses the right auxiliary; sein, haben and modals get a simple past", () => {
  assert.equal(conjugate({ de: "gehen", perfekt: "ist gegangen" }).perfekt[1], "bist gegangen");
  assert.equal(conjugate({ de: "sein", perfekt: "ist gewesen" }).past[1], "warst");
  assert.equal(conjugate({ de: "können", perfekt: "hat gekonnt" }).present[2], "kann");
  assert.equal(conjugate({ de: "machen", perfekt: "hat gemacht" }).past, null);
});

test("regular forms show which present forms are irregular", () => {
  const odd = (word) => { const c = conjugate(word); return c.present.filter((f, i) => f !== c.regular[i]); };
  assert.deepEqual(odd({ de: "fahren", present: "fährt", perfekt: "ist gefahren" }), ["fährst", "fährt"]);
  assert.deepEqual(odd({ de: "können", perfekt: "hat gekonnt" }), ["kann", "kannst", "kann"]);
  assert.deepEqual(odd({ de: "arbeiten", perfekt: "hat gearbeitet" }), []);
});

test("werden, wissen and denken have the simple past people say", () => {
  assert.equal(conjugate({ de: "werden", perfekt: "ist geworden" }).past[5], "wurden");
  assert.equal(conjugate({ de: "wissen", perfekt: "hat gewusst" }).past[0], "wusste");
  assert.equal(conjugate({ de: "denken", perfekt: "hat gedacht" }).past[2], "dachte");
});
