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

  const failed = app.syncConfigured() && sync.state === "error";
  const value = !app.syncConfigured() ? "Off" : failed ? "Failed"
    : sync.state === "syncing" ? "Syncing…" : sync.lastSync ? relativeTime(sync.lastSync) : "Never";

  return h("section", {},
    h("div", { class: "group" },
      h("div", { class: "group-row" }, h("span", {}, "Last synced"), h("span", { class: failed ? "error" : "sub" }, value)),
      h("button", { class: "group-row link", onclick: syncNow, disabled: !app.syncConfigured() }, "Sync now"),
    ),
    failed && h("p", { class: "footnote error" }, sync.message),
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
