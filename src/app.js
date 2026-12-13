// App shell: loads data, owns the in-memory state, records events, routes
// between views and runs sync. Views are plain functions (app) => element.

import { h, toast, relativeTime } from "./dom.js";
import { buildCards } from "./model.js";
import { openStore } from "./store.js";
import { gitHub, monthOf, sync } from "./sync.js";
import { practiseView } from "./views/practise.js";
import { addView, editView } from "./views/capture.js";
import { wordsView } from "./views/words.js";
import { progressView } from "./views/progress.js";
import { settingsView } from "./views/settings.js";

const DEFAULT_SETTINGS = {
  repo: "Michael-JB/auf-deutsch-db", // "owner/name" of the private data repo
  branch: "main",
  token: "",
  newPerDay: 10,
};

const TABS = [
  ["practise", "Practise", practiseView],
  ["add", "Add", addView],
  ["words", "Words", wordsView],
  ["progress", "Progress", progressView],
  ["settings", "Settings", settingsView],
];

const SYNC_DELAY_MS = 15_000;

const app = {
  store: null,
  deviceId: null,
  seed: [],
  events: [],
  cards: new Map(),
  settings: { ...DEFAULT_SETTINGS },
  session: null, // the practise queue, see views/practise.js
  sync: { state: "off", message: "", lastSync: null },

  /** Append an event to the log and update everything derived from it. */
  async record(type, fields) {
    const event = { id: crypto.randomUUID(), at: Date.now(), device: this.deviceId, type, ...fields };
    await this.store.putEvents([event]);
    const dirty = new Set((await this.store.getMeta("dirtyMonths")) ?? []);
    dirty.add(monthOf(event.at));
    await this.store.setMeta("dirtyMonths", [...dirty]);
    this.events.push(event);
    this.rebuild();
    this.scheduleSync();
    return event;
  },

  rebuild() {
    this.cards = buildCards(this.seed, this.events);
  },

  async saveSettings(patch) {
    this.settings = { ...this.settings, ...patch };
    await this.store.setMeta("settings", this.settings);
  },

  /** Show a view: "practise", "edit/<cardId>", ... */
  go(route) {
    if (location.hash !== `#${route}`) location.hash = route;
    else this.render();
  },

  render() {
    const [route, param] = location.hash.slice(1).split("/");
    const tab = TABS.find(([id]) => id === route);
    const main = document.getElementById("main");
    main.replaceChildren(route === "edit" ? editView(this, decodeURIComponent(param)) : (tab ?? TABS[0])[2](this));
    for (const button of document.querySelectorAll("#tabs button")) {
      button.classList.toggle("active", button.dataset.tab === (tab?.[0] ?? (route === "edit" ? "words" : "practise")));
    }
    renderSyncBadge();
  },

  syncConfigured() {
    return Boolean(this.settings.token && this.settings.repo.includes("/"));
  },

  async syncNow({ quiet = false } = {}) {
    if (!this.syncConfigured() || this.sync.state === "syncing") return;
    clearTimeout(this.syncTimer);
    this.sync.state = "syncing";
    renderSyncBadge();
    const [owner, repo] = this.settings.repo.split("/");
    try {
      const github = gitHub({ owner, repo, branch: this.settings.branch, token: this.settings.token });
      const { pulled } = await sync(github, this.store, this.deviceId);
      this.sync = { state: "ok", message: "", lastSync: Date.now() };
      if (pulled) {
        this.events = await this.store.allEvents();
        this.rebuild();
        // Don't yank a form out from under the user's fingers.
        if (!/^#(add|edit|settings)/.test(location.hash)) this.render();
      }
      if (!quiet) toast(pulled ? `Synced, ${pulled} new events` : "Synced");
    } catch (error) {
      this.sync = { ...this.sync, state: "error", message: error.message };
      if (!quiet) toast(error.message);
      console.error(error);
    }
    renderSyncBadge();
  },

  scheduleSync() {
    clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => this.syncNow({ quiet: true }), SYNC_DELAY_MS);
  },
};

function renderSyncBadge() {
  const badge = document.getElementById("sync");
  const { state, message, lastSync } = app.sync;
  const configured = app.syncConfigured();
  badge.dataset.state = configured ? state : "off";
  badge.title = !configured
    ? "Sync is not set up"
    : state === "error"
      ? message
      : lastSync
        ? `Synced ${relativeTime(lastSync)}`
        : "Not synced yet";
  badge.textContent = !configured ? "Sync off" : state === "syncing" ? "Syncing…" : state === "error" ? "Sync failed" : "Synced";
}

function defaultDeviceId() {
  const ua = navigator.userAgent;
  const kind = /iPhone/.test(ua) ? "iphone" : /iPad/.test(ua) ? "ipad" : /Mac/.test(ua) ? "mac"
    : /Android/.test(ua) ? "android" : /Windows/.test(ua) ? "windows" : /Linux/.test(ua) ? "linux" : "device";
  return `${kind}-${Math.random().toString(36).slice(2, 6)}`;
}

async function main() {
  app.store = await openStore();
  app.deviceId = await app.store.getMeta("deviceId");
  if (!app.deviceId) {
    app.deviceId = defaultDeviceId();
    await app.store.setMeta("deviceId", app.deviceId);
  }
  app.settings = { ...DEFAULT_SETTINGS, ...((await app.store.getMeta("settings")) ?? {}) };
  app.sync.lastSync = (await app.store.getMeta("lastSync")) ?? null;
  if (app.sync.lastSync) app.sync.state = "ok";

  const [seed, events] = await Promise.all([
    fetch("data/words.json").then((r) => r.json()),
    app.store.allEvents(),
  ]);
  app.seed = seed;
  app.events = events;
  app.rebuild();

  document.getElementById("tabs").replaceChildren(
    ...TABS.map(([id, label]) => h("button", { "data-tab": id, onclick: () => app.go(id) }, label)),
  );
  document.getElementById("sync").addEventListener("click", () => {
    if (app.syncConfigured()) app.syncNow();
    else app.go("settings");
  });
  window.addEventListener("hashchange", () => app.render());
  // Pull when the app comes back to the foreground; push when it is left.
  document.addEventListener("visibilitychange", () => app.syncNow({ quiet: true }));

  app.render();
  app.syncNow({ quiet: true });

  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
}

main().catch((error) => {
  document.getElementById("main").replaceChildren(h("p", { class: "error" }, `Failed to start: ${error.message}`));
  console.error(error);
});

window.app = app; // handy for poking around in the console
