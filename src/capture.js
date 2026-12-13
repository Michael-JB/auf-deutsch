// Parse the German side of a quick capture into a structured word.
//
//   "die Rechnung, -en"        noun, plural Rechnungen
//   "das Haus, ¨er"            noun, plural Häuser (¨ = umlaut the stem)
//   "der Lehrer, -"            noun, plural unchanged
//   "die Milch"                noun, no plural given
//   "abholen, hat abgeholt"    verb with Perfekt
//   "fahren, fährt, ist gefahren"  verb with irregular present and Perfekt
//   "trotzdem"                 anything else

const ARTICLES = ["der", "die", "das"];
const AUXILIARIES = ["hat", "ist"];

/** Umlaut the last a/o/u/au of a word: Haus → Häus, Mutter → Mütter. */
export function umlaut(word) {
  const map = { a: "ä", o: "ö", u: "ü", A: "Ä", O: "Ö", U: "Ü" };
  let i = Math.max(...["a", "o", "u", "A", "O", "U"].map((v) => word.lastIndexOf(v)));
  if (i < 0) return word;
  // In "au" the umlaut goes on the a: Baum → Bäum.
  if ("uU".includes(word[i]) && i > 0 && "aA".includes(word[i - 1])) i -= 1;
  return word.slice(0, i) + map[word[i]] + word.slice(i + 1);
}

/** Expand a dictionary-style plural ("-en", "¨-e", "-") against the singular. */
export function expandPlural(singular, spec) {
  const s = spec.trim();
  if (!s) return null;
  const short = s.match(/^(¨|:)?-?(¨|:)?([a-zäöüß]*)$/i);
  if (short && (s.startsWith("-") || s.startsWith("¨") || s.startsWith(":"))) {
    const hasUmlaut = Boolean(short[1] || short[2]);
    return (hasUmlaut ? umlaut(singular) : singular) + short[3];
  }
  return s; // a full plural form
}

/**
 * @param {string} text the German as typed
 * @returns {{pos:string, de:string, article?:string, plural?:string|null,
 *            perfekt?:string, present?:string}}
 */
export function parseGerman(text) {
  const parts = text.split(",").map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return { pos: "other", de: "" };
  const [head, ...rest] = parts;

  const [first, ...others] = head.split(/\s+/);
  if (ARTICLES.includes(first.toLowerCase()) && others.length) {
    const de = others.join(" ");
    return {
      pos: "noun",
      de,
      article: first.toLowerCase(),
      plural: rest.length ? expandPlural(de, rest[0]) : null,
    };
  }

  const perfektIndex = rest.findIndex((p) => AUXILIARIES.includes(p.split(/\s+/)[0]));
  if (perfektIndex >= 0) {
    const verb = { pos: "verb", de: head, perfekt: rest[perfektIndex] };
    if (perfektIndex > 0) verb.present = rest[0];
    return verb;
  }

  return { pos: head.includes(" ") ? "phrase" : "other", de: text.trim() };
}

/** One-line German form shown on the answer side. */
export function formatGerman(word) {
  switch (word.pos) {
    case "noun": {
      const plural = word.plural ? `, die ${word.plural}` : "";
      return `${word.article ?? "?"} ${word.de}${plural}`;
    }
    case "verb": {
      const present = word.present ? `, er ${word.present}` : "";
      const perfekt = word.perfekt ? `, er ${word.perfekt}` : "";
      return `${word.de}${present}${perfekt}`;
    }
    default:
      return word.de;
  }
}

/** The inverse of parseGerman: the text to prefill when editing a word. */
export function toCaptureText(word) {
  switch (word.pos) {
    case "noun":
      return [`${word.article ?? ""} ${word.de}`.trim(), word.plural].filter(Boolean).join(", ");
    case "verb":
      return [word.de, word.present, word.perfekt].filter(Boolean).join(", ");
    default:
      return word.de;
  }
}
