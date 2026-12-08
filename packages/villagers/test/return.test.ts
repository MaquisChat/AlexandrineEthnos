import { expect, it } from "vitest";
import {
  addConsultEntry,
  buildAnswerRequest,
  buildReturnRequest,
  consultEntry,
  emptyState,
  RETURN_WAITING_LINE,
  villagerReturn,
} from "../src";
import { culture, draft, scripted } from "./helpers";

const carried = { villagerId: "tam", question: "What is done when a heron dies, stranger asks?", visitorLine: "What happens when a heron dies?" };
const answered = (say: "anyone" | "earned" = "anyone") =>
  addConsultEntry(culture, consultEntry(culture, carried, { by: "spirits", statement: "A dead heron is left where it falls.", topic: "a dead heron", kind: "custom", say }))!;
const telling = (over: Record<string, unknown> = {}) =>
  draft({ reply: "The shaman was silent. The spirits spoke: a dead heron is left where it falls.", entries: ["a1"], ...over });
const input = (over: Record<string, unknown> = {}) => ({ culture: answered(), villagerId: "tam", state: emptyState(), entryId: "a1", model: "balanced" as const, ...over });

it("tells the villager to speak first and which answer to bring, without the question's words", () => {
  const request = buildReturnRequest(answered(), "tam", emptyState(), "a1", "careful");
  expect(request).toMatchObject({ purpose: "answer", model: "careful" });
  const morning = request.instructions.slice(request.instructions.indexOf("# This morning"), request.instructions.indexOf("# Rules"));
  expect(morning).toContain("[a1]");
  expect(morning).toMatch(/Speak first/);
  expect(morning).toMatch(/say who gave it/);
  expect(morning).toMatch(/not for them yet/);
  expect(request.instructions).not.toContain("stranger asks");
  expect(request.instructions).toContain("A dead heron is left where it falls. (the spirits' answer, given when the shaman was silent)");
});

it("puts the waiting line where the visitor's line would be", () => {
  const request = buildReturnRequest(answered(), "tam", emptyState(), "a1", "balanced");
  expect(request.turns).toEqual([{ role: "user", content: RETURN_WAITING_LINE }]);
});

it("leaves an ordinary turn's instructions without a morning", () => {
  expect(buildAnswerRequest(answered(), "tam", emptyState(), "Hello", "balanced").instructions).not.toContain("# This morning");
});

it("returns the reply as an exchange marked as a return, and remembers it", async () => {
  const { ask, requests } = scripted([telling({ personalFacts: ["I went up at first light."] })]);
  const outcome = await villagerReturn({ ask }, input());
  if (!outcome.told) throw new Error("expected the answer to be told");
  expect(outcome.exchange).toEqual({
    visitor: RETURN_WAITING_LINE,
    reply: "The shaman was silent. The spirits spoke: a dead heron is left where it falls.",
    occasion: "return",
    record: { basis: "canon", entries: ["a1"], myths: [], personalFacts: ["I went up at first light."], model: "balanced" },
  });
  expect(outcome.state.history).toEqual([outcome.exchange]);
  expect(outcome.state.personalFacts).toEqual(["I went up at first light."]);
  expect(requests.map((r) => r.purpose)).toEqual(["answer", "check"]);
  expect(requests[1]!.turns[0]!.content).toContain(`<visitor_line>\n${RETURN_WAITING_LINE}\n</visitor_line>`);
});

it("gives nothing when the check catches the reply, and has no conversation to hand back", async () => {
  const { ask } = scripted([telling({ reply: "The spirits spoke: it is left, and its feathers are burned." })], [{ unsupported: ["burning feathers"], explains: [], earned: [] }]);
  expect(await villagerReturn({ ask }, input())).toEqual({
    told: false,
    caught: { by: "model", reply: "The spirits spoke: it is left, and its feathers are burned.", reasons: ["states something the culture does not support: burning feathers"] },
  });
});

it("gives nothing when the reply does not tell the answer, without asking for a check", async () => {
  const { ask, requests } = scripted([telling({ basis: "small_talk", entries: [], reply: "Cold this morning." })]);
  expect(await villagerReturn({ ask }, input())).toEqual({
    told: false,
    caught: { by: "rule", reply: "Cold this morning.", reasons: ["does not tell the answer it was sent for"] },
  });
  expect(requests).toHaveLength(1);
});

it("does not let a villager who carried a question come back with another refusal", async () => {
  const again = telling({ basis: "deferral", entries: [], reply: "That is for the shaman.", question: "What is done when a heron dies?" });
  const outcome = await villagerReturn({ ask: scripted([again]).ask }, input());
  expect(outcome.told).toBe(false);
});

it("accepts a withholding when the answer is not for a stranger, and catches a telling of it", async () => {
  const kept = input({ culture: answered("earned") });
  const withheld = await villagerReturn({ ask: scripted([telling({ basis: "withheld", reply: "An answer was given. It is not for you yet." })]).ask }, kept);
  expect(withheld.told && withheld.exchange.record.basis).toBe("withheld");
  const told = await villagerReturn({ ask: scripted([telling()]).ask }, kept);
  expect(told.told).toBe(false);
  expect(!told.told && told.caught.reasons).toContain("tells a stranger what is earned: a1");
});

it("rejects when the reply or its check cannot be read, keeping nothing", async () => {
  await expect(villagerReturn({ ask: scripted(["I went and asked."]).ask }, input())).rejects.toMatchObject({ name: "VillagerTurnError", reason: "unreadable_answer" });
  await expect(villagerReturn({ ask: scripted([telling()], ["fine"]).ask }, input())).rejects.toMatchObject({ reason: "unreadable_check" });
});

it("throws for an entry the villager does not know, or that is not an answer that was carried back", async () => {
  const ask = scripted([telling()]).ask;
  await expect(villagerReturn({ ask }, input({ entryId: "e2" }))).rejects.toThrow(/not an answer/);
  await expect(villagerReturn({ ask }, input({ villagerId: "maelle" }))).rejects.toThrow(/does not know/);
  await expect(villagerReturn({ ask }, input({ entryId: "a9" }))).rejects.toThrow(/not an answer/);
  await expect(villagerReturn({ ask }, input({ villagerId: "nobody" }))).rejects.toThrow(/no villager/);
});

it("replays an earlier return in a later ordinary turn, so the villager remembers having told it", async () => {
  const outcome = await villagerReturn({ ask: scripted([telling()]).ask }, input());
  if (!outcome.told) throw new Error("expected the answer to be told");
  const later = buildAnswerRequest(answered(), "tam", outcome.state, "And who told you that?", "balanced");
  expect(later.turns[0]).toEqual({ role: "user", content: RETURN_WAITING_LINE });
  expect(later.turns[1]!.content).toContain("The spirits spoke");
  expect(later.turns.at(-1)).toEqual({ role: "user", content: "And who told you that?" });
});
