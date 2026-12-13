// Sync configuration and the daily new-word limit.

import { h, relativeTime, toast } from "../dom.js";

const TOKEN_URL = "https://github.com/settings/personal-access-tokens/new";

export function settingsView(app) {
  const { settings, sync } = app;
  const repo = h("input", { id: "repo", type: "text", value: settings.repo, autocomplete: "off", spellcheck: "false" });
  const token = h("input", { id: "token", type: "password", value: settings.token, autocomplete: "off" });
  const newPerDay = h("input", { id: "new-per-day", type: "number", min: "0", max: "50", value: settings.newPerDay });

  const save = async (event) => {
    event.preventDefault();
    await app.saveSettings({
      repo: repo.value.trim(),
      token: token.value.trim(),
      newPerDay: Math.max(0, Number(newPerDay.value) || 0),
    });
    app.session = null; // pick up the new daily limit
    if (app.syncConfigured()) await app.syncNow();
    else toast("Saved");
    app.render();
  };

  const status = !app.syncConfigured()
    ? "Sync off"
    : sync.state === "error"
      ? sync.message
      : sync.lastSync ? `Synced ${relativeTime(sync.lastSync)}` : "Not synced yet";

  return h("section", {},
    h("form", { onsubmit: save },
      h("label", { for: "repo" }, "Data repository"),
      repo,
      h("label", { for: "token" }, "GitHub token (",
        h("a", { href: TOKEN_URL, target: "_blank", rel: "noopener" }, "create"), ")"),
      token,
      h("label", { for: "new-per-day" }, "New words per day"),
      newPerDay,
      h("div", { class: "actions" },
        h("button", { type: "button", onclick: () => app.syncNow(), disabled: !app.syncConfigured() }, "Sync now"),
        h("button", { class: "primary", type: "submit" }, "Save")),
    ),
    h("p", { class: sync.state === "error" ? "sub error" : "sub" }, status),
  );
}
