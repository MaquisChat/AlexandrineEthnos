import { describe, expect, it } from "vitest";
import {
  addCard,
  addLink,
  clip,
  discardEvidence,
  endDay,
  hearReturn,
  look,
  MOST_CARDS,
  MOST_EVIDENCE,
  NAME_LENGTH,
  NOTE_LENGTH,
  openTalk,
  pin,
  removeCard,
  removeLink,
  say,
  setEvidenceNote,
  settleNext,
  type Study,
  StudyRuleError,
  unpin,
  watch,
} from "../src";
import { begin, frozen, model, refusal, reply, spirit, telling } from "./helpers";

const refused = (attempt: () => unknown) => {
  try {
    return attempt();
  } catch (error) {
    if (error instanceof StudyRuleError) return error.rule;
    throw error;
  }
};
const lineOf = (study: Study, kind: string) => study.log.findLast((line) => line.kind === kind)!.id;

/** A first day with a reply, a refusal, a custom watched and a thing looked at; then the next morning's return. */
async function aDayAndAMorning() {
  const m = model({ answers: [reply(), refusal(), telling()], spirits: [spirit()] });
  let study = openTalk(begin(), "maelle");
  study = await say({ ask: m.ask }, study, "Who eats first?", "balanced");
  study = await say({ ask: m.ask }, study, "And when a heron dies?", "balanced");
  study = look(watch({ ...study, open: null }, "c1"), "v1");
  study = await settleNext({ ask: m.ask }, endDay(study), "balanced");
  return (await hearReturn({ ask: m.ask }, study, "q1", "balanced")).study;
}

describe("evidence", () => {
  it("clips a reply, a custom watched, a thing looked at and a morning return, each with where it came from", async () => {
    let study = await aDayAndAMorning();
    const first = study.log.find((line) => line.kind === "reply")!;
    study = clip(study, first.id);
    study = clip(study, lineOf(study, "watch"));
    study = clip(study, lineOf(study, "look"));
    study = clip(study, lineOf(study, "return"));
    expect(study.notebook.evidence.map((e) => e.source)).toEqual(["Maëlle, day 1", "Watching Feeding the heron, day 1", "The post, day 1", "Maëlle, the morning of day 2"]);
    expect(study.notebook.evidence[0]).toEqual({ id: "n1", lineId: first.id, day: 1, source: "Maëlle, day 1", text: "The first fish goes to the heron. Then we eat.", note: "" });
    expect(study.notebook.evidence.map((e) => e.id)).toEqual(["n1", "n2", "n3", "n4"]);
  });

  it.each([
    ["the visitor's own line", "said", "not_something_to_clip"],
    ["one of the page's lines", "page", "not_something_to_clip"],
  ])("refuses to clip %s", async (_name, kind, rule) => {
    const study = await aDayAndAMorning();
    expect(refused(() => clip(study, lineOf(study, kind)))).toBe(rule);
  });

  it("refuses a line that is not there, and the same line twice", async () => {
    const study = await aDayAndAMorning();
    expect(refused(() => clip(study, "l999"))).toBe("no_such_line");
    const once = clip(study, lineOf(study, "watch"));
    expect(refused(() => clip(once, lineOf(once, "watch")))).toBe("already_clipped");
  });

  it("can be clipped at night and when the fieldwork is over", async () => {
    const m = model({ answers: [refusal()] });
    const night = endDay(await say({ ask: m.ask }, openTalk(begin(), "maelle"), "And when a heron dies?", "balanced"));
    expect(night.phase).toBe("night");
    expect(clip(night, lineOf(night, "reply")).notebook.evidence).toHaveLength(1);
  });

  it("takes a note, trimmed, and refuses one that is too long", async () => {
    const study = clip(await aDayAndAMorning(), "l3");
    expect(setEvidenceNote(study, "n1", "  the order of eating  ").notebook.evidence[0]!.note).toBe("the order of eating");
    expect(refused(() => setEvidenceNote(study, "n1", "x".repeat(NOTE_LENGTH + 1)))).toBe("too_long");
    expect(refused(() => setEvidenceNote(study, "n9", "x"))).toBe("no_such_evidence");
  });

  it("can be thrown away, which unpins it everywhere and lets the passage be clipped again", async () => {
    let study = clip(await aDayAndAMorning(), "l3");
    study = addCard(addCard(study, { kind: "thing", name: "heron" }), { kind: "act", name: "eating" });
    study = addLink(study, { from: "n2", label: "goes with", to: "n3" });
    study = pin(pin(study, { card: "n2" }, "n1"), { link: "n4" }, "n1");
    study = discardEvidence(study, "n1");
    expect(study.notebook.evidence).toEqual([]);
    expect(study.notebook.cards[0]!.evidence).toEqual([]);
    expect(study.notebook.links[0]!.evidence).toEqual([]);
    expect(clip(study, "l3").notebook.evidence[0]!.id).toBe("n5");
    expect(refused(() => discardEvidence(study, "n1"))).toBe("no_such_evidence");
  });

  it("holds no more than its limit", async () => {
    let study = await aDayAndAMorning();
    const full = { ...study, notebook: { ...study.notebook, evidence: Array.from({ length: MOST_EVIDENCE }, (_, i) => ({ id: `x${i}`, lineId: `z${i}`, day: 1, source: "s", text: "t", note: "" })) } };
    expect(refused(() => clip(full, "l3"))).toBe("the_notebook_is_full");
    study = { ...study, notebook: { ...study.notebook, cards: Array.from({ length: MOST_CARDS }, (_, i) => ({ id: `c${i}`, kind: "thing" as const, name: `n${i}`, note: "", evidence: [] })) } };
    expect(refused(() => addCard(study, { kind: "thing", name: "one more" }))).toBe("the_notebook_is_full");
  });
});

describe("the board", () => {
  const board = () => addCard(addCard(begin(), { kind: "thing", name: "  heron  ", note: " eats first " }), { kind: "person", name: "the dead" });

  it("holds cards for things, people and acts", () => {
    expect(board().notebook.cards).toEqual([
      { id: "n1", kind: "thing", name: "heron", note: "eats first", evidence: [] },
      { id: "n2", kind: "person", name: "the dead", note: "", evidence: [] },
    ]);
  });

  it.each([
    ["a card with no name", { kind: "act" as const, name: "   " }, "needs_a_name"],
    ["a name that is too long", { kind: "act" as const, name: "x".repeat(NAME_LENGTH + 1) }, "too_long"],
    ["a note that is too long", { kind: "act" as const, name: "x", note: "y".repeat(NOTE_LENGTH + 1) }, "too_long"],
  ])("refuses %s", (_name, card, rule) => expect(refused(() => addCard(begin(), card))).toBe(rule));

  it("joins two cards with one of four labels", () => {
    const study = addLink(board(), { from: "n1", label: "stands for", to: "n2" });
    expect(study.notebook.links).toEqual([{ id: "n3", from: "n1", label: "stands for", to: "n2", evidence: [] }]);
    // The same two cards can be joined another way, or the other way round.
    expect(addLink(addLink(study, { from: "n1", label: "goes with", to: "n2" }), { from: "n2", label: "stands for", to: "n1" }).notebook.links).toHaveLength(3);
  });

  it.each([
    ["a link to a card that is not there", { from: "n1", label: "goes with" as const, to: "n9" }, "no_such_card"],
    ["a link from a card to itself", { from: "n1", label: "goes with" as const, to: "n1" }, "a_card_cannot_link_to_itself"],
    ["the same link twice", { from: "n1", label: "stands for" as const, to: "n2" }, "already_linked"],
  ])("refuses %s", (_name, link, rule) => {
    const study = addLink(board(), { from: "n1", label: "stands for", to: "n2" });
    expect(refused(() => addLink(study, link))).toBe(rule);
  });

  it("takes its links with it when a card is removed", () => {
    let study = addCard(board(), { kind: "act", name: "feeding" });
    study = addLink(addLink(study, { from: "n1", label: "stands for", to: "n2" }), { from: "n3", label: "goes with", to: "n2" });
    study = removeCard(study, "n1");
    expect(study.notebook.cards.map((c) => c.id)).toEqual(["n2", "n3"]);
    expect(study.notebook.links.map((l) => l.id)).toEqual(["n5"]);
    expect(refused(() => removeCard(study, "n1"))).toBe("no_such_card");
  });

  it("removes a link, and refuses one that is not there", () => {
    const study = addLink(board(), { from: "n1", label: "stands for", to: "n2" });
    expect(removeLink(study, "n3").notebook.links).toEqual([]);
    expect(refused(() => removeLink(study, "n9"))).toBe("no_such_link");
  });

  it("pins evidence to a card or a link, once each, and unpins it", async () => {
    let study = clip(await aDayAndAMorning(), "l3");
    study = addCard(addCard(study, { kind: "thing", name: "heron" }), { kind: "act", name: "eating" });
    study = addLink(study, { from: "n2", label: "goes with", to: "n3" });
    study = pin(pin(study, { card: "n2" }, "n1"), { link: "n4" }, "n1");
    expect(study.notebook.cards[0]!.evidence).toEqual(["n1"]);
    expect(study.notebook.links[0]!.evidence).toEqual(["n1"]);
    expect(refused(() => pin(study, { card: "n2" }, "n1"))).toBe("already_pinned");
    expect(refused(() => pin(study, { card: "n2" }, "n9"))).toBe("no_such_evidence");
    expect(refused(() => pin(study, { card: "n9" }, "n1"))).toBe("no_such_card");
    expect(refused(() => pin(study, { link: "n9" }, "n1"))).toBe("no_such_link");
    expect(unpin(study, { card: "n2" }, "n1").notebook.cards[0]!.evidence).toEqual([]);
    expect(unpin(study, { link: "n4" }, "n1").notebook.links[0]!.evidence).toEqual([]);
  });
});

it("changes nothing it is given", async () => {
  let study = frozen(clip(frozen(await aDayAndAMorning()), "l3"));
  study = frozen(setEvidenceNote(study, "n1", "note"));
  study = frozen(addCard(frozen(addCard(study, { kind: "thing", name: "a" })), { kind: "thing", name: "b" }));
  study = frozen(addLink(study, { from: "n2", label: "opposed to", to: "n3" }));
  study = frozen(pin(study, { link: "n4" }, "n1"));
  study = frozen(unpin(study, { link: "n4" }, "n1"));
  study = frozen(removeLink(study, "n4"));
  study = frozen(removeCard(study, "n2"));
  study = frozen(discardEvidence(study, "n1"));
  expect(study.notebook).toEqual({ evidence: [], cards: [{ id: "n3", kind: "thing", name: "b", note: "", evidence: [] }], links: [] });
});
