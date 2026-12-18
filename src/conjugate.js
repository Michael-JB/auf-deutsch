// Present tense, Perfekt and (for a few verbs) Präteritum, for each person.
//
// Works from what a word already records: the infinitive (`de`), the
// er-form if irregular (`present`, e.g. "fährt", "lädt ein") and the Perfekt
// (`perfekt`, e.g. "ist gefahren", "hat sich angemeldet"). Regular rules
// cover the rest; truly irregular verbs are listed in full.

export const PERSONS = ["ich", "du", "er", "wir", "ihr", "Sie"];
export const PERSON_LABELS = ["ich", "du", "er/sie/es", "wir", "ihr", "sie/Sie"];
export const REFLEXIVE = ["mich", "dich", "sich", "uns", "euch", "sich"];

// Present of irregular verbs, and the Präteritum of verbs where that is what
// people say (war, hatte, wurde, musste, wusste, dachte …).
const IRREGULAR = {
  sein: { present: ["bin", "bist", "ist", "sind", "seid", "sind"], past: ["war", "warst", "war", "waren", "wart", "waren"] },
  haben: { present: ["habe", "hast", "hat", "haben", "habt", "haben"], past: ["hatte", "hattest", "hatte", "hatten", "hattet", "hatten"] },
  werden: { present: ["werde", "wirst", "wird", "werden", "werdet", "werden"], past: ["wurde", "wurdest", "wurde", "wurden", "wurdet", "wurden"] },
  wissen: { present: ["weiß", "weißt", "weiß", "wissen", "wisst", "wissen"], past: ["wusste", "wusstest", "wusste", "wussten", "wusstet", "wussten"] },
  denken: { past: ["dachte", "dachtest", "dachte", "dachten", "dachtet", "dachten"] },
  tun: { present: ["tue", "tust", "tut", "tun", "tut", "tun"] },
  können: { present: ["kann", "kannst", "kann", "können", "könnt", "können"], past: ["konnte", "konntest", "konnte", "konnten", "konntet", "konnten"] },
  müssen: { present: ["muss", "musst", "muss", "müssen", "müsst", "müssen"], past: ["musste", "musstest", "musste", "mussten", "musstet", "mussten"] },
  wollen: { present: ["will", "willst", "will", "wollen", "wollt", "wollen"], past: ["wollte", "wolltest", "wollte", "wollten", "wolltet", "wollten"] },
  dürfen: { present: ["darf", "darfst", "darf", "dürfen", "dürft", "dürfen"], past: ["durfte", "durftest", "durfte", "durften", "durftet", "durften"] },
  sollen: { present: ["soll", "sollst", "soll", "sollen", "sollt", "sollen"], past: ["sollte", "solltest", "sollte", "sollten", "solltet", "sollten"] },
  mögen: { present: ["mag", "magst", "mag", "mögen", "mögt", "mögen"], past: ["mochte", "mochtest", "mochte", "mochten", "mochtet", "mochten"] },
};

const AUXILIARY = {
  hat: IRREGULAR.haben.present,
  ist: IRREGULAR.sein.present,
};

// Prefixes that always split off, and ones that only do when the participle
// has "ge" after them (umziehen → umgezogen, but unterschreiben → unterschrieben).
const SEPARABLE = ["zurück", "zusammen", "kennen", "fern", "fest", "statt", "teil", "weg", "los", "mit", "nach",
  "auf", "aus", "bei", "ein", "her", "hin", "vor", "ab", "an", "zu"];
const SOMETIMES_SEPARABLE = ["wieder", "durch", "unter", "über", "um"];

/** Split "sich anmelden" into its parts, using the participle to spot a separable prefix. */
export function analyse(word) {
  let infinitive = word.de.trim();
  const reflexive = infinitive.startsWith("sich ");
  if (reflexive) infinitive = infinitive.slice(5);
  const participle = (word.perfekt ?? "").split(/\s+/).at(-1) ?? "";

  let prefix = "";
  for (const p of SEPARABLE) {
    if (infinitive.startsWith(p) && infinitive.length > p.length + 2 && participle.startsWith(p)) {
      prefix = p;
      break;
    }
  }
  if (!prefix) {
    for (const p of SOMETIMES_SEPARABLE) {
      if (infinitive.startsWith(p) && participle.startsWith(`${p}ge`)) prefix = p;
    }
  }
  return { reflexive, prefix, base: infinitive.slice(prefix.length), participle };
}

/** Regular present-tense forms of a base verb, honouring an irregular er-form. */
function regularPresent(base, erForm) {
  let stem;
  let wirForm = base;
  if (/[^e]en$/.test(base)) stem = base.slice(0, -2);
  else stem = base.slice(0, -1); // -eln, -ern, tun-like
  const ichForm = /el$/.test(stem) ? `${stem.slice(0, -2)}le` : `${stem}e`;

  // arbeiten → arbeitest, öffnen → öffnest
  const needsE = /[td]$/.test(stem) || /[^aeiouäöülrhmn][mn]$/.test(stem);
  // heißen → du heißt
  const sibilant = /(s|ß|z|x)$/.test(stem) && !/sch$/.test(stem);

  const du = (s) => (sibilant ? `${s}t` : needsE && s === stem ? `${s}est` : `${s}st`);
  const er = (s) => (needsE && s === stem ? `${s}et` : `${s}t`);

  let duForm = du(stem);
  let erFormOut = er(stem);
  if (erForm) {
    // A stem change (fährt, nimmt, liest) applies to du and er.
    erFormOut = erForm;
    if (stem.endsWith("t") && !erForm.endsWith("et")) {
      duForm = `${erForm}st`; // halten → hält, hältst
    } else {
      const changed = erForm.endsWith("t") ? erForm.slice(0, -1) : erForm;
      duForm = /(s|ß|z|x)$/.test(changed) ? `${changed}t` : `${changed}st`;
    }
  }
  return [ichForm, duForm, erFormOut, wirForm, er(stem), wirForm];
}

function withParts(forms, { reflexive, prefix }) {
  return forms.map((form, i) => [form, reflexive && REFLEXIVE[i], prefix].filter(Boolean).join(" "));
}

/**
 * @returns {{present: string[], regular: string[], perfekt: string[]|null, past: string[]|null}}
 *          six forms each, without the pronoun, in PERSONS order; `regular`
 *          is what the present would be if the verb were regular
 */
export function conjugate(word) {
  const parts = analyse(word);
  const irregular = IRREGULAR[parts.base];
  const erForm = word.present?.split(/\s+/)[0]; // "lädt ein" → "lädt"
  const present = withParts(irregular?.present ?? regularPresent(parts.base, erForm), parts);
  const regular = withParts(regularPresent(parts.base), parts);

  let perfekt = null;
  const [aux, ...rest] = (word.perfekt ?? "").split(/\s+/);
  if (AUXILIARY[aux]) {
    const participle = rest.filter((w) => w !== "sich").join(" ");
    perfekt = AUXILIARY[aux].map((a, i) => [a, parts.reflexive && REFLEXIVE[i], participle].filter(Boolean).join(" "));
  }

  const past = irregular?.past && !parts.prefix ? withParts(irregular.past, parts) : null;
  return { present, regular, perfekt, past };
}

/** "du gehst" etc. */
export const withPronoun = (person, form) => `${person} ${form}`;
