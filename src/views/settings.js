// Sync configuration.

import { h, relativeTime, toast } from "../dom.js";

const TOKEN_URL = "https://github.com/settings/personal-access-tokens/new";

export function settingsView(app) {
  const { settings, sync } = app;
  const repo = h("input", { id: "repo", type: "text", value: settings.repo, autocomplete: "off", spellcheck: "false" });
  const token = h("input", { id: "token", type: "password", value: settings.token, autocomplete: "off" });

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

  // A small icon says it all; only a failure needs words.
  const state = !app.syncConfigured() ? "off" : sync.state === "error" ? "error" : sync.lastSync ? "ok" : "off";
  const icon = { ok: "✓", error: "!", off: "–" }[state];
  const title = { ok: `Synced ${sync.lastSync ? relativeTime(sync.lastSync) : ""}`, error: "Sync failed", off: "Sync off" }[state];

  return h("section", {},
    h("div", { class: "sync-row" },
      h("span", { class: `sync-icon ${state}`, title, "aria-label": title }, icon),
      h("button", { onclick: syncNow, disabled: !app.syncConfigured() }, "Sync now"),
    ),
    state === "error" && h("p", { class: "sub error" }, sync.message),
    h("form", { onsubmit: save },
      h("label", { for: "repo" }, "Data repository"),
      repo,
      h("label", { for: "token" }, "GitHub token (",
        h("a", { href: TOKEN_URL, target: "_blank", rel: "noopener" }, "create"), ")"),
      token,
      h("div", { class: "actions" }, h("button", { class: "primary", type: "submit" }, "Save")),
    ),
  );
}
