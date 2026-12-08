import { readFileSync } from "node:fs";
import { parseCulture } from "@fieldwork/contracts";
import { beginStudy, look, type Study, watch } from "@fieldwork/study";
import { expect, it } from "vitest";
import { connectStudyStore } from "../src/field/studyStore";

const cultures = ["heron", "sealed"].map((id) => parseCulture(JSON.parse(readFileSync(`content/cultures/${id}.culture.json`, "utf8"))));
const [heron, sealed] = cultures as [(typeof cultures)[0], (typeof cultures)[0]];
const NOW = "2026-12-08T09:00:00Z";
/** A study with a conversation, so that it has a talk part. */
const lived = (study: Study): Study => ({
  ...study,
  talks: { [study.culture.villagers[0]!.id]: { history: [{ visitor: "Hello", reply: "Hello yourself.", record: { basis: "small_talk", entries: [], myths: [], personalFacts: [], model: "balanced" } }], personalFacts: [] } },
});

/** A stand-in for the page runtime's db: documents in a map, by path, with every write remembered. */
function fakeDb(seed: Record<string, Record<string, unknown>> = {}) {
  const docs = new Map(Object.entries(seed));
  const writes: string[] = [];
  const doc = (path: string) => ({
    get: async () => ({ id: path.split("/").at(-1)!, exists: docs.has(path), data: () => docs.get(path) }),
    set: async (data: Record<string, unknown>) => void (writes.push(path), docs.set(path, JSON.parse(JSON.stringify(data)))),
    delete: async () => void (writes.push(`delete ${path}`), docs.delete(path)),
  });
  return {
    docs,
    writes,
    doc,
    collection: (name: string) => ({
      doc: (id: string) => doc(`${name}/${id}`),
      get: async () => ({
        docs: [...docs.entries()].filter(([path]) => path.startsWith(`${name}/`)).map(([path, data]) => ({ id: path.slice(name.length + 1), exists: true, data: () => data })),
      }),
    }),
  };
}
const withDb = (db: unknown) => ({ use: async (name: string) => (name === "db" ? db : null) });

it("saves a study in parts and loads it back", async () => {
  const db = fakeDb({ "meta/revealed": { cultures: ["sealed"] } });
  const store = await connectStudyStore(withDb(db));
  expect(store.durable).toBe(true);
  const study = lived(look(watch(beginStudy(heron, NOW), "c-feeding"), "v-post"));
  await store.save(study, null);
  expect([...db.docs.keys()].filter((path) => path.startsWith("studies/")).sort()).toEqual(["studies/heron", "studies/heron__log__1", "studies/heron__notebook", "studies/heron__talk__maelle"]);
  const loaded = await store.load(cultures);
  expect(loaded.ok).toBe(true);
  expect(loaded.studies).toEqual({ heron: study });
  expect(loaded.revealed).toEqual(["sealed"]);
});

it("writes only the parts that changed", async () => {
  const db = fakeDb();
  const store = await connectStudyStore(withDb(db));
  const before = lived(watch(beginStudy(heron, NOW), "c-feeding"));
  await store.save(before, null);
  db.writes.length = 0;
  const after = look(before, "v-post"); // one more log line, and a count moved on in the core
  await store.save(after, before);
  expect(db.writes.sort()).toEqual(["studies/heron", "studies/heron__log__1"]);
  db.writes.length = 0;
  await store.save(after, after);
  expect(db.writes).toEqual([]);
});

it("removes every part of a study and nothing of another", async () => {
  const db = fakeDb();
  const store = await connectStudyStore(withDb(db));
  await store.save(lived(watch(beginStudy(heron, NOW), "c-feeding")), null);
  await store.save(lived(watch(beginStudy(sealed, NOW), "k-salt")), null);
  await store.remove("heron");
  const left = [...db.docs.keys()];
  expect(left.some((path) => path.startsWith("studies/heron"))).toBe(false);
  expect(left.filter((path) => path.startsWith("studies/sealed")).length).toBe(4);
  expect(Object.keys((await store.load(cultures)).studies)).toEqual(["sealed"]);
});

it("skips a study whose core is damaged and keeps the other", async () => {
  const db = fakeDb();
  const store = await connectStudyStore(withDb(db));
  const good = lived(watch(beginStudy(sealed, NOW), "k-salt"));
  await store.save(good, null);
  db.docs.set("studies/heron", { schemaVersion: 1, day: "tomorrow" });
  db.docs.set("studies/heron__log__1", { lines: "lost" });
  const loaded = await store.load(cultures);
  expect(loaded.ok).toBe(true);
  expect(loaded.studies).toEqual({ sealed: good });
});

it("keeps to memory when there is no database, and still plays", async () => {
  const store = await connectStudyStore(undefined);
  expect(store.durable).toBe(false);
  const study = watch(beginStudy(heron, NOW), "c-feeding");
  await store.save(study, null);
  expect((await store.load(cultures)).studies).toEqual({ heron: study });
  await store.remove("heron");
  expect(await store.load(cultures)).toEqual({ studies: {}, revealed: [], ok: true });
});

it("loads nothing, and says so, when the database cannot be read", async () => {
  const db = fakeDb();
  const broken = { ...db, collection: () => ({ doc: db.doc, get: async () => Promise.reject(new Error("unavailable")) }) };
  const loaded = await (await connectStudyStore(withDb(broken))).load(cultures);
  expect(loaded).toEqual({ studies: {}, revealed: [], ok: false });
});

it("writes to one document one at a time, in the order asked", async () => {
  const order: string[] = [];
  const db = fakeDb();
  const slow = {
    ...db,
    doc: (path: string) => ({
      ...db.doc(path),
      set: async (data: Record<string, unknown>) => {
        const day = String((data as { day?: number }).day);
        order.push(`start ${day}`);
        await new Promise((resolve) => setTimeout(resolve, day === "1" ? 30 : 0));
        order.push(`end ${day}`);
      },
    }),
  };
  const store = await connectStudyStore(withDb(slow));
  const one = beginStudy(heron, NOW);
  const two = { ...one, day: 2 };
  await Promise.all([store.save(one, null), store.save(two, one)]);
  expect(order.filter((step) => step.endsWith("1") || step.endsWith("2")).slice(0, 4)).toEqual(["start 1", "end 1", "start 2", "end 2"]);
});
