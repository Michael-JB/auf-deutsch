// Sync the event log through a private GitHub repository.
//
// Layout in the repo:   events/<YYYY-MM>/<device>.jsonl   (one event per line)
//
// Each device only ever writes its own files, so two devices can never
// conflict. Pulling means reading every file whose git blob sha changed since
// we last saw it; events are de-duplicated by id. Months bound file size.

const API = "https://api.github.com";

/** "YYYY-MM" in UTC, so every device files an event under the same month. */
export const monthOf = (at) => new Date(at).toISOString().slice(0, 7);

export const eventPath = (device, month) => `events/${month}/${device}.jsonl`;

export function serialize(events) {
  return [...events]
    .sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))
    .map((e) => JSON.stringify(e) + "\n")
    .join("");
}

export function parse(text) {
  return text
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line));
}

export function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

export class SyncError extends Error {}

/** Minimal GitHub REST client for the three calls sync needs. */
export function gitHub({ owner, repo, branch = "main", token, fetch = globalThis.fetch }) {
  async function request(method, path, { body, accept = "application/vnd.github+json" } = {}) {
    const response = await fetch(`${API}/repos/${owner}/${repo}${path}`, {
      method,
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: accept,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return response;
  }

  async function fail(response, what) {
    const hints = {
      401: "the token was rejected (expired or mistyped?)",
      403: "the token lacks permission (it needs Contents: read and write)",
      404: "repository not found, or the token has no access to it",
      409: "the file changed underneath us; sync again",
    };
    const detail = hints[response.status] ?? (await response.text()).slice(0, 200);
    throw new SyncError(`${what} failed (${response.status}): ${detail}`);
  }

  let repoIsEmpty = false;

  return {
    /** Map of path → blob sha for every file on the branch (empty if none yet). */
    async listFiles() {
      const res = await request("GET", `/git/trees/${branch}?recursive=1`);
      // 409: repository has no commits yet. 404: branch does not exist yet,
      // unless the repo itself is missing, which the write will report.
      if (res.status === 409 || res.status === 404) {
        repoIsEmpty = res.status === 409;
        return new Map();
      }
      if (!res.ok) await fail(res, "Listing files");
      const { tree } = await res.json();
      return new Map(tree.filter((t) => t.type === "blob").map((t) => [t.path, t.sha]));
    },

    async readBlob(sha) {
      const res = await request("GET", `/git/blobs/${sha}`, { accept: "application/vnd.github.raw+json" });
      if (!res.ok) await fail(res, "Reading a file");
      return res.text();
    },

    /** Create or replace a file; resolves to its new blob sha. */
    async writeFile(path, text, { sha, message }) {
      const res = await request("PUT", `/contents/${path}`, {
        body: {
          message,
          content: toBase64(text),
          // The first commit to an empty repo goes to its default branch.
          ...(repoIsEmpty ? {} : { branch }),
          ...(sha ? { sha } : {}),
        },
      });
      if (!res.ok) await fail(res, `Writing ${path}`);
      repoIsEmpty = false;
      return (await res.json()).content.sha;
    },
  };
}

/**
 * Pull everything new, then push this device's changed months.
 *
 * @param github   a gitHub() client
 * @param store    { allEvents, putEvents, getMeta, setMeta }
 * @param deviceId this device's id; its events carry `device: deviceId`
 * @returns {{ pulled: number, pushed: number }} events added locally / files written
 */
export async function sync(github, store, deviceId) {
  const remote = await github.listFiles();
  const seen = (await store.getMeta("remoteShas")) ?? {};

  let pulled = 0;
  for (const [path, sha] of remote) {
    if (!path.startsWith("events/") || !path.endsWith(".jsonl") || seen[path] === sha) continue;
    pulled += await store.putEvents(parse(await github.readBlob(sha)));
    seen[path] = sha;
  }
  await store.setMeta("remoteShas", seen);

  const dirty = new Set((await store.getMeta("dirtyMonths")) ?? []);
  const mine = (await store.allEvents()).filter((e) => e.device === deviceId);
  let pushed = 0;
  for (const month of [...dirty].sort()) {
    const path = eventPath(deviceId, month);
    const events = mine.filter((e) => monthOf(e.at) === month);
    seen[path] = await github.writeFile(path, serialize(events), {
      sha: remote.get(path),
      message: `Sync ${deviceId}: ${events.length} events in ${month}`,
    });
    dirty.delete(month);
    pushed++;
    // Save progress after each file so a failure part-way loses nothing.
    await store.setMeta("remoteShas", seen);
    await store.setMeta("dirtyMonths", [...dirty]);
  }
  await store.setMeta("lastSync", Date.now());
  return { pulled, pushed };
}
