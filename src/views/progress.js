// Progress: how many words you can produce, how that has grown, your habit.

import { h, s } from "../dom.js";
import { countByStatus, knownOverTime, reviewsPerDay, streak } from "../stats.js";
import { addDays, dayKey, dayStart } from "../time.js";

export function progressView(app) {
  const now = Date.now();
  const counts = countByStatus(app.cards);
  const perDay = reviewsPerDay(app.cards);
  const tile = (value, label) => h("div", { class: "tile" }, h("p", { class: "big" }, value), h("p", { class: "sub" }, label));

  return h("section", {},
    h("div", { class: "tiles" }, tile(counts.known, "known"), tile(counts.learning, "learning"), tile(streak(perDay, now), "day streak")),
    knownChart(knownOverTime(app.cards, now, 90)),
    heatmap(perDay, now, 16),
  );
}

/** Area chart of known words per day, with a touch readout. */
function knownChart(points) {
  const W = 320, H = 110, PAD = { l: 24, r: 6, t: 6, b: 6 };
  const max = Math.max(5, ...points.map((p) => p.known));
  const x = (i) => PAD.l + (i / (points.length - 1)) * (W - PAD.l - PAD.r);
  const y = (v) => PAD.t + (1 - v / max) * (H - PAD.t - PAD.b);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.known).toFixed(1)}`).join("");

  const cursor = s("line", { class: "cursor", y1: PAD.t, y2: y(0), visibility: "hidden" });
  const dot = s("circle", { class: "chart-dot", r: 4, visibility: "hidden" });
  const today = `Known words · ${points.at(-1).known} today`;
  const readout = h("p", { class: "sub" }, today);
  const move = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - box.left) / box.width) * W;
    const i = Math.max(0, Math.min(points.length - 1, Math.round(((px - PAD.l) / (W - PAD.l - PAD.r)) * (points.length - 1))));
    for (const el of [cursor, dot]) el.setAttribute("visibility", "visible");
    for (const a of ["x1", "x2"]) cursor.setAttribute(a, x(i));
    dot.setAttribute("cx", x(i));
    dot.setAttribute("cy", y(points[i].known));
    readout.textContent = `Known words · ${points[i].known} on ${points[i].day}`;
  };
  const leave = () => {
    for (const el of [cursor, dot]) el.setAttribute("visibility", "hidden");
    readout.textContent = today;
  };

  const svg = s("svg", {
    viewBox: `0 0 ${W} ${H}`, class: "chart", role: "img",
    "aria-label": `Known words over ${points.length} days: ${points[0].known} to ${points.at(-1).known}`,
    onpointermove: move, onpointerdown: move, onpointerleave: leave,
  },
    [0, max].map((v) => [
      s("line", { class: "grid", x1: PAD.l, x2: W - PAD.r, y1: y(v), y2: y(v) }),
      s("text", { class: "axis", x: PAD.l - 4, y: y(v) + 3, "text-anchor": "end" }, String(v)),
    ]),
    s("path", { class: "area", d: `${line}L${x(points.length - 1)},${y(0)}L${x(0)},${y(0)}Z` }),
    s("path", { class: "line", d: line }),
    cursor, dot,
  );
  return h("div", { class: "panel" }, readout, svg);
}

/** Calendar of reviews per day: weeks as columns, Monday at the top. */
function heatmap(perDay, now, weeks) {
  const CELL = 14, GAP = 2;
  const today = dayStart(now);
  const start = addDays(today, -(weeks - 1) * 7 - ((new Date(today).getDay() + 6) % 7));
  const level = (n) => (n === 0 ? 0 : n < 10 ? 1 : n < 25 ? 2 : n < 50 ? 3 : 4);
  const readout = h("p", { class: "sub" }, "Practice");
  const cells = [];
  for (let i = 0; addDays(start, i) <= today; i++) {
    const key = dayKey(addDays(start, i));
    const n = perDay.get(key) ?? 0;
    const show = () => (readout.textContent = `Practice · ${n} reviews on ${key}`);
    cells.push(s("rect", {
      class: `cell l${level(n)}`, rx: 2, width: CELL, height: CELL,
      x: Math.floor(i / 7) * (CELL + GAP), y: (i % 7) * (CELL + GAP),
      onpointerenter: show, onpointerdown: show,
    }, s("title", {}, `${key}: ${n} reviews`)));
  }
  return h("div", { class: "panel" }, readout,
    s("svg", { viewBox: `0 0 ${weeks * (CELL + GAP)} ${7 * (CELL + GAP)}`, class: "chart", role: "img", "aria-label": "Reviews per day" }, cells));
}
