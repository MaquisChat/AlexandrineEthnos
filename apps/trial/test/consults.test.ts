import { readFileSync } from "node:fs";
import { type CultureEntry, parseCulture } from "@fieldwork/contracts";
import { expect, it } from "vitest";
import { answersGiven, type ConsultRecord, consultId, findConsult, nextRecord, standing, withAdditions } from "../src/consults";
import { answerId } from "../src/ids";

const heron = parseCulture(JSON.parse(readFileSync("content/cultures/heron.culture.json", "utf8")));
const entry = (id: string, askedBy = "maelle", statement = "A dead heron is left where it falls."): CultureEntry => ({
  id,
  kind: "custom",
  topic: "a dead heron",
  statement,
  origin: { type: "consult", by: "spirits", question: "What is done when a heron dies?", askedBy },
  say: "anyone",
});
const answered = (e: CultureEntry, at: string, over: Partial<ConsultRecord> = {}): ConsultRecord => ({
  cultureId: "heron",
  villagerId: e.origin.type === "consult" ? e.origin.askedBy : "maelle",
  question: `question about ${e.id}`,
  at,
  outcome: { status: "answered", by: "spirits", entry: e },
  ...over,
});

it("gives the same id for the same question and a different one for another villager or culture", () => {
  const of = { cultureId: "heron", villagerId: "maelle", question: "What is done when a heron dies?" };
  expect(consultId(of)).toBe(consultId({ ...of }));
  expect(consultId({ ...of, villagerId: "tam" })).not.toBe(consultId(of));
  expect(consultId({ ...of, cultureId: "sealed" })).not.toBe(consultId(of));
  expect(consultId({ ...of, question: "What is done when a heron is born?" })).not.toBe(consultId(of));
});

it("uses only letters, digits and underscores in an id", () => {
  expect(consultId({ cultureId: "heron", villagerId: "maelle", question: "Qu'est-ce qu'on fait / quand un héron meurt ?" })).toMatch(/^[A-Za-z0-9_]+$/);
});

it("adds saved answers to the base culture in the order they were given", () => {
  const culture = withAdditions(heron, [answered(entry("a2", "tam"), "2026-11-24T10:00:00Z"), answered(entry("a1"), "2026-11-24T09:00:00Z")]);
  expect(culture.entries.slice(-2).map((e) => e.id)).toEqual(["a1", "a2"]);
  expect(culture.villagers.find((v) => v.id === "maelle")!.knowsEntries).toContain("a1");
  expect(culture.villagers.find((v) => v.id === "tam")!.knowsEntries).toContain("a2");
  expect(() => parseCulture(culture)).not.toThrow();
});

it("leaves out an answer whose villager is gone or whose id is taken, and keeps the rest", () => {
  const culture = withAdditions(heron, [
    answered(entry("a1", "nobody"), "2026-11-24T09:00:00Z"),
    answered(entry("h1"), "2026-11-24T09:01:00Z"),
    answered(entry("a2"), "2026-11-24T09:02:00Z"),
  ]);
  expect(culture.entries.map((e) => e.id).filter((id) => id.startsWith("a"))).toEqual(["a2"]);
  expect(culture.entries).toHaveLength(heron.entries.length + 1);
});

it("takes only answers given to this culture, and nothing from a silence or a settled question", () => {
  const culture = withAdditions(heron, [
    answered(entry("a1"), "2026-11-24T09:00:00Z", { cultureId: "sealed" }),
    { cultureId: "heron", villagerId: "maelle", question: "q", at: "2026-11-24T09:00:00Z", outcome: { status: "silent", reasons: ["x"] } },
    { cultureId: "heron", villagerId: "maelle", question: "r", at: "2026-11-24T09:00:00Z", outcome: { status: "settled", entries: ["h9"] } },
  ]);
  expect(culture.entries).toHaveLength(heron.entries.length);
});

it("does not change the base culture", () => {
  const before = JSON.stringify(heron);
  withAdditions(heron, [answered(entry("a1"), "2026-11-24T09:00:00Z")]);
  expect(JSON.stringify(heron)).toBe(before);
});

it("finds the outcome for one question from one villager", () => {
  const record = answered(entry("a1"), "2026-11-24T09:00:00Z");
  expect(findConsult([record], { cultureId: "heron", villagerId: "maelle", question: "question about a1" })).toBe(record);
  expect(findConsult([record], { cultureId: "heron", villagerId: "tam", question: "question about a1" })).toBeUndefined();
});

const which = { cultureId: "heron", villagerId: "maelle", question: "What is done when a heron dies?" };
const silent = { status: "silent" as const, reasons: ["contradicts the culture: x"], discarded: "A dead heron is eaten." };

it("keeps what came before when a question gets a new outcome", () => {
  const first = nextRecord(undefined, which, silent, "2026-12-01T09:00:00Z");
  expect(first).toEqual({ ...which, at: "2026-12-01T09:00:00Z", outcome: silent, past: [] });
  const second = nextRecord(first, which, { status: "answered", by: "spirits", entry: entry("a1") }, "2026-12-01T09:05:00Z");
  expect(second.outcome.status).toBe("answered");
  expect(second.past).toEqual([{ at: "2026-12-01T09:00:00Z", outcome: silent }]);
  const third = nextRecord(second, which, { status: "withdrawn" }, "2026-12-01T09:10:00Z");
  expect(third.past!.map((p) => p.outcome.status)).toEqual(["silent", "answered"]);
  expect(first.past).toEqual([]); // the earlier record is not changed
});

it("counts every answer a question has been given, withdrawn ones included", () => {
  const answeredOnce = nextRecord(undefined, which, { status: "answered", by: "spirits", entry: entry("a1") }, "t1");
  const withdrawn = nextRecord(answeredOnce, which, { status: "withdrawn" }, "t2");
  expect(answersGiven(undefined)).toBe(0);
  expect(answersGiven(nextRecord(undefined, which, silent, "t0"))).toBe(0);
  expect(answersGiven(answeredOnce)).toBe(1);
  expect(answersGiven(withdrawn)).toBe(1);
  expect(answersGiven(nextRecord(withdrawn, which, { status: "answered", by: "shaman", entry: entry("a2") }, "t3"))).toBe(2);
});

it("gives a later answer to the same question a different id, so an old reply never points at it", () => {
  expect(answerId(which)).toBe(answerId(which, 0));
  expect(answerId(which, 1)).not.toBe(answerId(which));
  expect(answerId(which, 2)).not.toBe(answerId(which, 1));
  expect(answerId(which, 1)).toMatch(/^a[a-z0-9]+$/);
});

it("says what a saved outcome means now: a withdrawn answer leaves the question open", () => {
  const answered = nextRecord(undefined, which, { status: "answered", by: "spirits", entry: entry("a1") }, "t1");
  expect(standing(answered, withAdditions(heron, [answered]))?.status).toBe("answered");
  expect(standing(nextRecord(answered, which, { status: "withdrawn" }, "t2"), heron)).toBeUndefined();
  expect(standing(undefined, heron)).toBeUndefined();
  expect(standing(nextRecord(undefined, which, silent, "t0"), heron)).toEqual(silent);
});

it("treats an answer that is not in the culture as it stands as no answer", () => {
  // The saved entry could not be added: its id belongs to another entry.
  const clash = nextRecord(undefined, which, { status: "answered", by: "spirits", entry: entry("h1") }, "t1");
  expect(standing(clash, withAdditions(heron, [clash]))).toBeUndefined();
  // Another answer holds the id: only the one that is really there stands.
  const first = answered(entry("a1"), "2026-11-24T09:00:00Z");
  const second = answered(entry("a1", "maelle", "A different statement."), "2026-11-24T09:01:00Z", { question: "another" });
  const culture = withAdditions(heron, [first, second]);
  expect(standing(first, culture)?.status).toBe("answered");
  expect(standing(second, culture)).toBeUndefined();
});

it("treats a question as open again when everything said to settle it is gone", () => {
  const settled = (entries: string[]) => nextRecord(undefined, which, { status: "settled", entries }, "t1");
  expect(standing(settled(["h9"]), heron)).toEqual({ status: "settled", entries: ["h9"] });
  expect(standing(settled(["a1"]), heron)).toBeUndefined();
  expect(standing(settled(["a1", "h9"]), heron)?.status).toBe("settled");
});
