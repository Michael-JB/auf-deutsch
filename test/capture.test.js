import { test } from "node:test";
import assert from "node:assert/strict";
import { expandPlural, formatGerman, parseGerman, umlaut } from "../src/capture.js";

test("umlaut goes on the last a/o/u, and on the a of au", () => {
  assert.equal(umlaut("Haus"), "Häus");
  assert.equal(umlaut("Mutter"), "Mütter");
  assert.equal(umlaut("Baum"), "Bäum");
  assert.equal(umlaut("Kind"), "Kind");
});

test("plural shorthand expands against the singular", () => {
  assert.equal(expandPlural("Rechnung", "-en"), "Rechnungen");
  assert.equal(expandPlural("Haus", "¨er"), "Häuser");
  assert.equal(expandPlural("Stuhl", "¨-e"), "Stühle");
  assert.equal(expandPlural("Lehrer", "-"), "Lehrer");
  assert.equal(expandPlural("Vater", "¨"), "Väter");
  assert.equal(expandPlural("Auto", "-s"), "Autos");
  assert.equal(expandPlural("Museum", "Museen"), "Museen");
});

test("nouns are detected by their article", () => {
  assert.deepEqual(parseGerman("die Rechnung, -en"), {
    pos: "noun", de: "Rechnung", article: "die", plural: "Rechnungen",
  });
  assert.deepEqual(parseGerman("Das Geld"), { pos: "noun", de: "Geld", article: "das", plural: null });
});

test("verbs are detected by a Perfekt with hat/ist", () => {
  assert.deepEqual(parseGerman("abholen, hat abgeholt"), {
    pos: "verb", de: "abholen", perfekt: "hat abgeholt",
  });
  assert.deepEqual(parseGerman("fahren, fährt, ist gefahren"), {
    pos: "verb", de: "fahren", perfekt: "ist gefahren", present: "fährt",
  });
});

test("anything else is kept verbatim", () => {
  assert.deepEqual(parseGerman("trotzdem"), { pos: "other", de: "trotzdem" });
  assert.deepEqual(parseGerman("Keine Ahnung"), { pos: "phrase", de: "Keine Ahnung" });
  assert.deepEqual(parseGerman("  "), { pos: "other", de: "" });
});

test("formatGerman shows the grammar that matters for speaking", () => {
  assert.equal(formatGerman({ pos: "noun", de: "Haus", article: "das", plural: "Häuser" }), "das Haus, die Häuser");
  assert.equal(formatGerman({ pos: "noun", de: "Geld", article: "das", plural: null }), "das Geld");
  assert.equal(
    formatGerman({ pos: "verb", de: "fahren", present: "fährt", perfekt: "ist gefahren" }),
    "fahren, er fährt, er ist gefahren",
  );
});

test("toCaptureText round-trips through parseGerman", async () => {
  const { toCaptureText } = await import("../src/capture.js");
  for (const text of ["das Haus, Häuser", "die Milch", "fahren, fährt, ist gefahren", "abholen, hat abgeholt", "trotzdem"]) {
    assert.equal(toCaptureText(parseGerman(text)), text);
  }
});
