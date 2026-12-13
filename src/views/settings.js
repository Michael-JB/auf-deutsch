// Sync configuration and the daily new-word limit.

import { h, relativeTime, toast } from "../dom.js";

const TOKEN_URL = "https://github.com/settings/personal-access-tokens/new";

const NEW_PER_DAY_CHOICES = [0, 3, 5, 8, 10, 12, 15, 20, 25, 30];

export function settingsView(app) {
  const { settings, sync } = app;
  const repo = h("input", { id: "repo", type: "text", value: settings.repo, autocomplete: "off", spellcheck: "false" });
  const token = h("input", { id: "token", type: "password", value: settings.token, autocomplete: "off" });

  // A <select> shows as a scroll wheel on iPhone. It saves on change.
  const newPerDay = h("select", {
    id: "new-per-day",
    onchange: async (event) => {
      await app.saveSettings({ newPerDay: Number(event.target.value) });
      app.session = null; // pick up the new daily limit
      toast("Saved");
    },
  }, [...new Set([...NEW_PER_DAY_CHOICES, settings.newPerDay])].sort((a, b) => a - b).map((n) => h("option", { value: n, selected: n === settings.newPerDay }, String(n))));

  const save = async (event) => {
    event.preventDefault();
    await app.saveSettings({ repo: repo.value.trim(), token: token.value.trim() });
    if (app.syncConfigured()) await app.syncNow();
    else toast("Saved");
    app.render();
  };

  const syncNow = async () => {
    await app.syncNow();
    app.render();
  };

  const status = !app.syncConfigured()
    ? "Sync off"
    : sync.state === "error"
      ? sync.message
      : sync.lastSync ? `Synced ${relativeTime(sync.lastSync)}` : "Not synced yet";

  return h("section", {},
    h("div", { class: "panel row" },
      h("p", { class: sync.state === "error" ? "error" : "sub" }, status),
      h("button", { onclick: syncNow, disabled: !app.syncConfigured() }, "Sync now"),
    ),
    h("form", { onsubmit: save },
      h("label", { for: "repo" }, "Data repository"),
      repo,
      h("label", { for: "token" }, "GitHub token (",
        h("a", { href: TOKEN_URL, target: "_blank", rel: "noopener" }, "create"), ")"),
      token,
      h("div", { class: "actions" }, h("button", { class: "primary", type: "submit" }, "Save")),
    ),
    h("label", { for: "new-per-day" }, "New words per day"),
    newPerDay,
  );
}
