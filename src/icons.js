// Line icons, drawn on a 24×24 grid in the current text colour.

import { s } from "./dom.js";

/** A cog: `teeth` flat-topped teeth around a ring, as one closed path. */
function gearPath(teeth = 8, outer = 9.5, inner = 7.2) {
  const point = (deg, r) => {
    const a = (deg * Math.PI) / 180;
    return `${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`;
  };
  const step = 360 / teeth;
  const parts = [];
  for (let k = 0; k < teeth; k++) {
    const a = k * step;
    parts.push(point(a - step * 0.32, inner), point(a - step * 0.18, outer), point(a + step * 0.18, outer), point(a + step * 0.32, inner));
  }
  return `M${parts.join("L")}Z`;
}

const PATHS = {
  // Two cards, one behind the other, like the deck in Practise.
  practise: ["M6 8h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z", "M8 4.5h10a2 2 0 0 1 2 2v10"],
  // An open book.
  words: ["M12 6.5C10.4 5.3 8.2 4.6 3.5 4.6v13.2c4.7 0 6.9.7 8.5 2 1.6-1.3 3.8-2 8.5-2V4.6c-4.7 0-6.9.7-8.5 1.9z", "M12 6.5v13.3"],
  // Three bars rising.
  progress: ["M5 20v-6", "M12 20V5", "M19 20v-10"],
  settings: [gearPath(), "M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6z"],
  // An arrow curling back: go back a card.
  undo: ["M9 14L4 9l5-5", "M4 9h10a6 6 0 0 1 0 12h-3"],
};

export function icon(name) {
  return s("svg", { viewBox: "0 0 24 24", width: 26, height: 26, "aria-hidden": "true", class: `icon icon-${name}` },
    PATHS[name].map((d) => s("path", { d })));
}
