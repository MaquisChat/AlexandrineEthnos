import { describe, expect, it } from "vitest";
import { addCard, addLink, clip, endDay, fromSaved, hearReturn, look, openTalk, pin, say, settleNext, type Study, toSaved, watch } from "../src";
import { begin, culture, model, refusal, reply, spirit, STATEMENT, telling } from "./helpers";

/** What a store does: turn it to JSON and back. */
const through = (study: Study) => JSON.parse(JSON.stringify(toSaved(study))) as ReturnType<typeof toSaved>;

/** A day with everything in it, a night, a morning return, a notebook, and a talk left open on day 2. */
async function aLivedStudy() {
  const m = model({ answers: [reply(), refusal(), telling(), reply({ reply: "Sit, then." })], spirits: [spirit()] });
  let study = openTalk(begin(), "maelle");
  study = await say({ ask: m.ask }, study, "Who eats first?", "balanced");
  study = await say({ ask: m.ask }, study, "And when a heron dies?", "balanced");
  study = look(watch({ ...study, open: null }, "c1"), "v1");
  study = await settleNext({ ask: m.ask }, endDay(study), "balanced");
  study = (await hearReturn({ ask: m.ask }, study, "q1", "balanced")).study;
  study = clip(study, "l3");
  study = addLink(addCard(addCard(study, { kind: "thing", name: "heron" }), { kind: "act", name: "eating" }), { from: "n2", label: "goes with", to: "n3" });
  study = pin(study, { card: "n2" }, "n1");
  return say({ ask: m.ask }, openTalk(study, "tam"), "May I sit?", "balanced");
}

describe("a study saved and loaded", () => {
  it("is the same study", async () => {
    const study = await aLivedStudy();
    expect(fromSaved(through(study), culture)).toEqual(study);
  });

  it("is saved in parts: a core, the notebook, one talk for each villager and one log for each day", async () => {
    const saved = toSaved(await aLivedStudy());
    expect(Object.keys(saved.talks).sort()).toEqual(["maelle", "tam"]);
    expect(Object.keys(saved.logs)).toEqual(["1", "2"]);
    expect(saved.core).toMatchObject({ cultureId: "test-people", day: 2, phase: "day", open: { villagerId: "tam", exchanges: 1 } });
    expect(saved.notebook).toMatchObject({ evidence: [{ id: "n1" }] });
  });

  it("does not carry the culture as written, only the answers this study was given", async () => {
    const text = JSON.stringify(toSaved(await aLivedStudy()));
    expect(text).not.toContain(culture.myths[0]!.text);
    expect(text).not.toContain(culture.entries[0]!.statement); // a hidden meaning
    expect((toSaved(await aLivedStudy()).core as { additions: { statement: string }[] }).additions.map((e) => e.statement)).toEqual([STATEMENT]);
  });

  it("keeps each part of the longest possible study well under the size a saved document may have", async () => {
    // Fifteen talks of twelve exchanges, all with one villager, every reply long and every reply caught.
    const long = "x".repeat(400);
    const caughtReply = () => reply({ reply: long });
    const verdict = { unsupported: [long.slice(0, 120)], explains: [], earned: [] };
    let study = begin();
    for (let day = 1; day <= 5; day += 1) {
      const m = model({ answers: Array.from({ length: 36 }, caughtReply), verdicts: Array.from({ length: 36 }, () => verdict), spirits: Array.from({ length: 3 }, () => ({ kind: "no_answer" })) });
      for (let talk = 0; talk < 3; talk += 1) {
        study = openTalk(study, "maelle");
        for (let i = 0; i < 12; i += 1) study = await say({ ask: m.ask }, study, `${long.slice(0, 200)} ${day}-${talk}-${i}`, "balanced");
      }
      study = endDay(study);
      while (study.phase === "night") study = await settleNext({ ask: m.ask }, study, "balanced");
    }
    expect(study.phase).toBe("over");
    for (const line of study.log.filter((l) => l.kind === "reply").slice(0, 60)) study = clip(study, line.id);
    const saved = toSaved(study);
    const sizes = [saved.core, saved.notebook, ...Object.values(saved.talks), ...Object.values(saved.logs)].map((part) => JSON.stringify(part).length);
    expect(Math.max(...sizes)).toBeLessThan(200_000);
    expect(fromSaved(through(study), culture)).toEqual(study);
  });
});

describe("a saved study that no longer fits", () => {
  const edited = async (edit: (saved: any) => void) => {
    const saved = through(await aLivedStudy()) as any;
    edit(saved);
    return fromSaved(saved, culture);
  };

  it.each([
    ["a core that is not a record", (s: any) => (s.core = "lost")],
    ["a core for another culture", (s: any) => (s.core.cultureId = "someone-else")],
    ["a day that does not exist", (s: any) => (s.core.day = 9)],
    ["a phase that does not exist", (s: any) => (s.core.phase = "dusk")],
    ["a version this code does not know", (s: any) => (s.core.schemaVersion = 2)],
    ["questions that are not a list", (s: any) => (s.core.questions = {})],
  ])("gives no study for %s", async (_name, edit) => expect(await edited(edit)).toBeNull());

  it("leaves out a damaged talk and keeps the rest", async () => {
    const study = (await edited((s) => (s.talks.maelle = { history: "gone" })))!;
    expect(Object.keys(study.talks)).toEqual(["tam"]);
    expect(study.log.length).toBeGreaterThan(5);
  });

  it("leaves out a damaged day of the log and never reuses a line's id", async () => {
    const whole = await aLivedStudy();
    const study = (await edited((s) => (s.logs["1"] = [{ id: 7 }])))!;
    expect(study.log.every((line) => line.day === 2)).toBe(true);
    const next = look(study, "v1");
    expect(next.log.at(-1)!.id).toBe(`l${whole.log.length + 1}`);
  });

  it("starts an empty notebook when the saved one is damaged", async () => {
    const study = (await edited((s) => (s.notebook = { evidence: 3 })))!;
    expect(study.notebook).toEqual({ evidence: [], cards: [], links: [] });
    expect(study.day).toBe(2);
  });

  it("drops a pin or a link that points at nothing", async () => {
    const study = (await edited((s) => {
      s.notebook.cards[0].evidence.push("n99");
      s.notebook.links.push({ id: "n50", from: "n2", label: "goes with", to: "n77", evidence: [] });
    }))!;
    expect(study.notebook.cards[0]!.evidence).toEqual(["n1"]);
    expect(study.notebook.links.map((l) => l.id)).toEqual(["n4"]);
  });

  it("loads without a villager who is gone: their talk, their questions and an open talk with them", async () => {
    const saved = through(await aLivedStudy());
    const smaller = { ...culture, villagers: culture.villagers.filter((v) => v.id !== "tam") };
    const study = fromSaved(saved, smaller)!;
    expect(Object.keys(study.talks)).toEqual(["maelle"]);
    expect(study.open).toBeNull();
    const withoutMaelle = fromSaved(saved, { ...culture, villagers: culture.villagers.filter((v) => v.id !== "maelle") })!;
    expect(withoutMaelle.questions).toEqual([]);
    expect(withoutMaelle.culture.entries.some((e) => e.id === "a1")).toBe(false);
  });

  it("treats a question whose answer will not go into the culture as one the spirits were silent on", async () => {
    const study = (await edited((s) => (s.core.additions[0].id = "e2")))!; // an id the culture as written already uses
    expect(study.culture.entries).toHaveLength(culture.entries.length);
    expect(study.questions[0]!.outcome).toEqual({ status: "silent", reasons: ["the answer could not be kept"] });
  });

  it("gives no study for nothing at all", () => {
    expect(fromSaved({ core: undefined, notebook: undefined, talks: {}, logs: {} }, culture)).toBeNull();
  });
});
