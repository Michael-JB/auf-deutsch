// Progress: what you can say now, how that has grown, and your habit.

import { h, s } from "../dom.js";
import {
  articleAccuracy, countByStatus, forecast, knownOverTime, recallRate, reviewsPerDay, streak,
} from "../stats.js";
import { addDays, dayKey, dayStart } from "../time.js";

const pct = (x) => (x == null ? "–" : `${Math.round(x * 100)}%`);

function tile(value, label, hint) {
  return h("div", { class: "tile" },
    h("p", { class: "tile-value" }, value),
    h("p", { class: "tile-label" }, label),
    hint && h("p", { class: "tile-hint" }, hint),
  );
}

export function progressView(app) {
  const now = Date.now();
  const counts = countByStatus(app.cards);
  const perDay = reviewsPerDay(app.cards);
  const seedKnown = [...app.cards.values()].filter((c) => c.source === "seed" && c.memory?.stability >= 21).length;
  const captured = [...app.cards.values()].filter((c) => c.source === "captured").length;

  return h("section", { class: "progress-view" },
    h("div", { class: "tiles" },
      tile(counts.known, "words known", "you'd still recall them in 3 weeks"),
      tile(counts.learning, "learning"),
      tile(streak(perDay, now), "day streak"),
    ),
    h("h3", {}, "Words known"),
    knownChart(knownOverTime(app.cards, now, 90)),
    h("h3", {}, "Practice, last 16 weeks"),
    heatmap(perDay, now, 16),
    h("h3", {}, "Last 30 days"),
    h("dl", { class: "facts" },
      h("dt", {}, "Recall rate"), h("dd", {}, pct(recallRate(app.cards, now))),
      h("dt", {}, "Articles right"), h("dd", {}, pct(articleAccuracy(app.cards, now))),
      h("dt", {}, "Starter words known"), h("dd", {}, `${seedKnown} of ${app.seed.length}`),
      h("dt", {}, "Words you captured"), h("dd", {}, String(captured)),
      h("dt", {}, "Due in the next 7 days"),
      h("dd", {}, forecast(app.cards, now, 7).map((d) => d.due).join(" · ")),
    ),
  );
}

/** Area chart of known words per day, with a hover/touch readout. */
function knownChart(points) {
  const W = 320, H = 120, PAD = { l: 28, r: 8, t: 8, b: 18 };
  const max = Math.max(5, ...points.map((p) => p.known));
  const x = (i) => PAD.l + (i / (points.length - 1)) * (W - PAD.l - PAD.r);
  const y = (v) => PAD.t + (1 - v / max) * (H - PAD.t - PAD.b);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.known).toFixed(1)}`).join("");
  const area = `${line}L${x(points.length - 1)},${y(0)}L${x(0)},${y(0)}Z`;

  const cursor = s("line", { class: "cursor", y1: PAD.t, y2: y(0), visibility: "hidden" });
  const dot = s("circle", { class: "chart-dot", r: 4, visibility: "hidden" });
  const readout = h("p", { class: "readout" }, `${points.at(-1).known} today`);
  const onMove = (event) => {
    const svg = event.currentTarget;
    const box = svg.getBoundingClientRect();
    const px = ((event.clientX - box.left) / box.width) * W;
    const i = Math.round(((px - PAD.l) / (W - PAD.l - PAD.r)) * (points.length - 1));
    const p = points[Math.max(0, Math.min(points.length - 1, i))];
    const ix = x(points.indexOf(p));
    for (const el of [cursor, dot]) el.setAttribute("visibility", "visible");
    cursor.setAttribute("x1", ix);
    cursor.setAttribute("x2", ix);
    dot.setAttribute("cx", ix);
    dot.setAttribute("cy", y(p.known));
    readout.textContent = `${p.known} on ${p.day}`;
  };
  const onLeave = () => {
    for (const el of [cursor, dot]) el.setAttribute("visibility", "hidden");
    readout.textContent = `${points.at(-1).known} today`;
  };

  const svg = s("svg", {
    viewBox: `0 0 ${W} ${H}`, class: "chart", role: "img",
    "aria-label": `Words known over the last ${points.length} days: from ${points[0].known} to ${points.at(-1).known}`,
    onpointermove: onMove, onpointerdown: onMove, onpointerleave: onLeave,
  },
    [0, max].map((v) => [
      s("line", { class: "grid", x1: PAD.l, x2: W - PAD.r, y1: y(v), y2: y(v) }),
      s("text", { class: "axis", x: PAD.l - 4, y: y(v) + 3, "text-anchor": "end" }, String(v)),
    ]),
    s("text", { class: "axis", x: PAD.l, y: H - 4 }, points[0].day.slice(5)),
    s("text", { class: "axis", x: W - PAD.r, y: H - 4, "text-anchor": "end" }, "today"),
    s("path", { class: "area", d: area }),
    s("path", { class: "line", d: line }),
    cursor,
    dot,
  );
  return h("div", { class: "chart-wrap" }, readout, svg);
}

/** Calendar heatmap of reviews per day, weeks as columns (Mon..Sun rows). */
function heatmap(perDay, now, weeks) {
  const CELL = 14, GAP = 2;
  const today = dayStart(now);
  const weekday = (new Date(today).getDay() + 6) % 7; // Monday = 0
  const start = addDays(today, -(weeks - 1) * 7 - weekday);
  const level = (n) => (n === 0 ? 0 : n < 10 ? 1 : n < 25 ? 2 : n < 50 ? 3 : 4);
  const readout = h("p", { class: "readout" }, "Tap a day");
  const cells = [];
  for (let i = 0; addDays(start, i) <= today; i++) {
    const day = addDays(start, i);
    const key = dayKey(day);
    const n = perDay.get(key) ?? 0;
    const show = () => (readout.textContent = `${n} review${n === 1 ? "" : "s"} on ${key}`);
    cells.push(s("rect", {
      class: `cell l${level(n)}`, rx: 2,
      x: Math.floor(i / 7) * (CELL + GAP), y: (i % 7) * (CELL + GAP), width: CELL, height: CELL,
      onpointerenter: show, onpointerdown: show,
    }, s("title", {}, `${key}: ${n} reviews`)));
  }
  const svg = s("svg", {
    viewBox: `0 0 ${weeks * (CELL + GAP)} ${7 * (CELL + GAP)}`, class: "heatmap", role: "img",
    "aria-label": "Reviews per day",
  }, cells);
  const legend = h("p", { class: "legend" }, "Less ",
    [0, 1, 2, 3, 4].map((l) => h("span", { class: `swatch l${l}` })), " More");
  return h("div", { class: "chart-wrap" }, readout, svg, legend);
}
