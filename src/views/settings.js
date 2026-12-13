// Sync configuration, daily limit, and a backup download.

import { h, relativeTime, toast } from "../dom.js";
import { serialize } from "../sync.js";

const TOKEN_URL = "https://github.com/settings/personal-access-tokens/new";

export function settingsView(app) {
  const { settings } = app;
  const repo = h("input", { id: "repo", type: "text", value: settings.repo, autocomplete: "off", spellcheck: "false" });
  const token = h("input", { id: "token", type: "password", value: settings.token, autocomplete: "off", placeholder: "github_pat_…" });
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

  const exportEvents = () => {
    const blob = new Blob([serialize(app.events)], { type: "application/x-ndjson" });
    const a = h("a", { href: URL.createObjectURL(blob), download: `auf-deutsch-${new Date().toISOString().slice(0, 10)}.jsonl` });
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const { sync } = app;
  const syncLine = !app.syncConfigured()
    ? "Not set up. Progress stays on this device only."
    : sync.state === "error"
      ? `Last attempt failed: ${sync.message}`
      : sync.lastSync ? `Last synced ${relativeTime(sync.lastSync)}.` : "Not synced yet.";

  return h("section", { class: "settings" },
    h("h2", {}, "Sync"),
    h("p", { class: sync.state === "error" ? "error" : "muted" }, syncLine),
    h("form", { onsubmit: save },
      h("label", { for: "repo" }, "Private data repository (owner/name)"),
      repo,
      h("label", { for: "token" }, "GitHub token"),
      token,
      h("p", { class: "hint" },
        "Create a ", h("a", { href: TOKEN_URL, target: "_blank", rel: "noopener" }, "fine-grained token"),
        " with access to only this repository and the permission Contents: Read and write. ",
        "It is stored on this device only. Do this once per device."),
      h("label", { for: "new-per-day" }, "New words per day"),
      newPerDay,
      h("div", { class: "actions" }, h("button", { class: "primary", type: "submit" }, "Save")),
    ),
    app.syncConfigured() && h("div", { class: "actions" },
      h("button", { class: "secondary", onclick: () => app.syncNow() }, "Sync now")),
    h("h2", {}, "Backup"),
    h("p", { class: "muted" }, "Download your whole history as one file."),
    h("div", { class: "actions" }, h("button", { class: "secondary", onclick: exportEvents }, "Export")),
    h("p", { class: "muted small" }, `This device: ${app.deviceId} · ${app.events.length} events`),
  );
}
