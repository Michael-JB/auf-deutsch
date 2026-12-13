import { test } from "node:test";
import assert from "node:assert/strict";
import { eventPath, monthOf, parse, serialize, sync, toBase64 } from "../src/sync.js";

/** An in-memory stand-in for the GitHub client. */
function fakeGitHub() {
  const files = new Map(); // path -> { sha, text }
  let counter = 0;
  return {
    files,
    async listFiles() {
      return new Map([...files].map(([p, f]) => [p, f.sha]));
    },
    async readBlob(sha) {
      return [...files.values()].find((f) => f.sha === sha).text;
    },
    async writeFile(path, text, { sha }) {
      const current = files.get(path);
      if (current && current.sha !== sha) throw new Error("409 conflict");
      const next = { sha: `sha${counter++}`, text };
      files.set(path, next);
      return next.sha;
    },
  };
}

function memoryStore() {
  const events = new Map();
  const meta = new Map();
  return {
    allEvents: async () => [...events.values()],
    async putEvents(list) {
      let added = 0;
      for (const e of list) if (!events.has(e.id)) (events.set(e.id, e), added++);
      return added;
    },
    getMeta: async (k) => structuredClone(meta.get(k)),
    setMeta: async (k, v) => void meta.set(k, structuredClone(v)),
    /** What the app does when recording a new event. */
    async record(e) {
      await this.putEvents([e]);
      const dirty = new Set((await this.getMeta("dirtyMonths")) ?? []);
      dirty.add(monthOf(e.at));
      await this.setMeta("dirtyMonths", [...dirty]);
    },
  };
}

const JAN = Date.UTC(2026, 0, 10);
const FEB = Date.UTC(2026, 1, 10);

test("serialize/parse round-trip, sorted by time", () => {
  const a = { id: "b", at: 2, type: "x" };
  const b = { id: "a", at: 1, type: "y" };
  assert.deepEqual(parse(serialize([a, b])), [b, a]);
});

test("base64 handles umlauts", () => {
  assert.equal(Buffer.from(toBase64("Häuser ß"), "base64").toString("utf8"), "Häuser ß");
});

test("each device writes its own monthly file", async () => {
  const gh = fakeGitHub();
  const phone = memoryStore();
  await phone.record({ id: "1", at: JAN, device: "phone", type: "review" });
  await phone.record({ id: "2", at: FEB, device: "phone", type: "review" });
  const result = await sync(gh, phone, "phone");
  assert.deepEqual(result, { pulled: 0, pushed: 2 });
  assert.deepEqual([...gh.files.keys()].sort(), [eventPath("phone", "2026-01"), eventPath("phone", "2026-02")]);
  assert.deepEqual(await phone.getMeta("dirtyMonths"), []);
});

test("two devices converge on the same event set", async () => {
  const gh = fakeGitHub();
  const phone = memoryStore();
  const laptop = memoryStore();
  await phone.record({ id: "p1", at: JAN, device: "phone", type: "review" });
  await laptop.record({ id: "l1", at: JAN + 1, device: "laptop", type: "review" });

  await sync(gh, phone, "phone");
  assert.deepEqual(await sync(gh, laptop, "laptop"), { pulled: 1, pushed: 1 });
  assert.deepEqual(await sync(gh, phone, "phone"), { pulled: 1, pushed: 0 });

  const ids = async (s) => (await s.allEvents()).map((e) => e.id).sort();
  assert.deepEqual(await ids(phone), ["l1", "p1"]);
  assert.deepEqual(await ids(laptop), ["l1", "p1"]);
});

test("unchanged remote files are not downloaded again", async () => {
  const gh = fakeGitHub();
  const phone = memoryStore();
  await phone.record({ id: "p1", at: JAN, device: "phone", type: "review" });
  await sync(gh, phone, "phone");
  let reads = 0;
  const original = gh.readBlob;
  gh.readBlob = async (sha) => (reads++, original(sha));
  await sync(gh, phone, "phone");
  assert.equal(reads, 0);
});

test("a fresh install recovers everything from the repo", async () => {
  const gh = fakeGitHub();
  const phone = memoryStore();
  await phone.record({ id: "p1", at: JAN, device: "phone", type: "review" });
  await sync(gh, phone, "phone");
  const reinstalled = memoryStore();
  assert.deepEqual(await sync(gh, reinstalled, "phone-2"), { pulled: 1, pushed: 0 });
});
