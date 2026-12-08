import { describe, expect, it } from "vitest";
import {
  beginStudy,
  endDay,
  ENCOUNTERS_PER_DAY,
  EXCHANGES_PER_TALK,
  FIELD_DAYS,
  hearReturn,
  leaveTalk,
  look,
  nightLeft,
  openTalk,
  QUESTIONS_PER_DAY,
  returnsWaiting,
  say,
  settleNext,
  type Study,
  StudyRuleError,
  TALK_MEMORY,
  watch,
} from "../src";
import { begin, culture, frozen, model, NOW, refusal, reply, spirit, STATEMENT, telling } from "./helpers";

/** The rule a call was refused under, or what it returned if it was not refused. */
const refused = (attempt: () => unknown) => {
  try {
    return attempt();
  } catch (error) {
    if (error instanceof StudyRuleError) return error.rule;
    throw error;
  }
};
const refusedLater = async (attempt: Promise<unknown>) => attempt.catch((error) => (error instanceof StudyRuleError ? error.rule : Promise.reject(error)));
const texts = (study: Study, kind?: string) => study.log.filter((line) => !kind || line.kind === kind).map((line) => line.text);

/** A study in which Maëlle has refused `count` different questions today. */
async function withQuestions(count: number, start: Study = begin()) {
  const m = model({ answers: Array.from({ length: count }, (_, i) => refusal(`Question ${i + 1}?`)) });
  let study = openTalk(start, "maelle");
  for (let i = 0; i < count; i += 1) study = await say({ ask: m.ask }, study, `Asking ${i + 1}`, "balanced");
  return study;
}
/** Ends the day and lets the spirits answer everything carried, each with a different statement. */
async function throughTheNight(study: Study, answers: unknown[]) {
  const m = model({ spirits: answers });
  let next = endDay(study);
  while (next.phase === "night") next = await settleNext({ ask: m.ask }, next, "balanced");
  return next;
}

describe("the numbers a study runs on", () => {
  it("are five days, three encounters, twelve exchanges and three questions", () => {
    expect([FIELD_DAYS, ENCOUNTERS_PER_DAY, EXCHANGES_PER_TALK, QUESTIONS_PER_DAY]).toEqual([5, 3, 12, 3]);
  });
});

describe("beginning", () => {
  it("starts on the first day with three encounters, nothing open and nothing carried", () => {
    const study = beginStudy(culture, NOW);
    expect(study).toMatchObject({ schemaVersion: 1, cultureId: "test-people", startedAt: NOW, phase: "day", day: 1, encountersLeft: 3, open: null, talks: {}, questions: [] });
    expect(study.notebook).toEqual({ evidence: [], cards: [], links: [] });
    expect(study.log).toEqual([{ id: "l1", day: 1, kind: "page", text: "Day 1." }]);
    expect(study.culture).toEqual(culture);
    expect(study.serial).toEqual({ line: 1, question: 0, note: 0 });
  });
});

describe("talking", () => {
  it("opens a talk without spending an encounter", () => {
    const study = openTalk(begin(), "maelle");
    expect(study.open).toEqual({ villagerId: "maelle", exchanges: 0 });
    expect(study.encountersLeft).toBe(3);
  });

  it("costs its encounter at the first line, and nothing for the lines after it", async () => {
    const m = model({ answers: [reply(), reply({ reply: "Every day." })] });
    const first = await say({ ask: m.ask }, openTalk(begin(), "maelle"), "Who eats first?", "balanced");
    expect(first.encountersLeft).toBe(2);
    expect(first.open).toEqual({ villagerId: "maelle", exchanges: 1 });
    const second = await say({ ask: m.ask }, first, "Every day?", "balanced");
    expect(second.encountersLeft).toBe(2);
    expect(second.open).toEqual({ villagerId: "maelle", exchanges: 2 });
  });

  it("logs the line and the reply, and keeps the conversation", async () => {
    const m = model({ answers: [reply()] });
    const study = await say({ ask: m.ask }, openTalk(begin(), "maelle"), "  Who eats first?  ", "careful");
    expect(study.log.slice(1)).toEqual([
      { id: "l2", day: 1, kind: "said", about: "maelle", text: "Who eats first?" },
      {
        id: "l3",
        day: 1,
        kind: "reply",
        about: "maelle",
        text: "The first fish goes to the heron. Then we eat.",
        // The hidden record of the reply is kept with the line. The page never shows it during a study.
        record: { basis: "canon", entries: ["e2"], myths: [], personalFacts: [], model: "careful" },
      },
    ]);
    expect(study.talks.maelle!.history).toHaveLength(1);
    expect(study.talks.maelle!.history[0]!.record.model).toBe("careful");
    expect(m.purposes()).toEqual(["answer", "check"]);
  });

  it("leaves a talk that said nothing at no cost, and one that said something at the cost already paid", async () => {
    expect(leaveTalk(openTalk(begin(), "maelle"))).toMatchObject({ open: null, encountersLeft: 3 });
    const talked = await say({ ask: model({ answers: [reply()] }).ask }, openTalk(begin(), "maelle"), "Hello", "balanced");
    expect(leaveTalk(talked)).toMatchObject({ open: null, encountersLeft: 2 });
  });

  it("makes going back to the same villager a new encounter, and they remember what was said", async () => {
    const m = model({ answers: [reply(), reply({ reply: "As I told you." })] });
    let study = await say({ ask: m.ask }, openTalk(begin(), "maelle"), "Who eats first?", "balanced");
    study = openTalk(leaveTalk(study), "maelle");
    study = await say({ ask: m.ask }, study, "And again?", "balanced");
    expect(study.encountersLeft).toBe(1);
    expect(study.talks.maelle!.history).toHaveLength(2);
    expect(m.requests[2]!.turns.map((t) => t.content)).toEqual(["Who eats first?", expect.stringContaining("The first fish goes to the heron"), "And again?"]);
  });

  it("spends nothing and changes nothing when the reply cannot be had", async () => {
    const m = model({ answers: [reply()] });
    const before = frozen(openTalk(begin(), "maelle"));
    m.failOnce();
    await expect(say({ ask: m.ask }, before, "Hello", "balanced")).rejects.toThrow("offline");
    await expect(say({ ask: model({ answers: ["prose"] }).ask }, before, "Hello", "balanced")).rejects.toMatchObject({ name: "VillagerTurnError" });
    expect(before).toMatchObject({ encountersLeft: 3, open: { villagerId: "maelle", exchanges: 0 } });
    expect(before.log).toHaveLength(1);
  });

  it("closes itself after the twelfth exchange and refuses a thirteenth line", async () => {
    const m = model({ answers: Array.from({ length: 12 }, () => reply()) });
    let study = openTalk(begin(), "maelle");
    for (let i = 0; i < 11; i += 1) study = await say({ ask: m.ask }, study, `Line ${i + 1}`, "balanced");
    expect(study.open).toEqual({ villagerId: "maelle", exchanges: 11 });
    study = await say({ ask: m.ask }, study, "Line 12", "balanced");
    expect(study.open).toBeNull();
    expect(study.log.at(-1)).toMatchObject({ kind: "page", text: "The talk has run its length." });
    expect(await refusedLater(say({ ask: m.ask }, study, "Line 13", "balanced"))).toBe("no_talk_is_open");
    expect(m.requests.filter((r) => r.purpose === "answer")).toHaveLength(12);
  });

  it.each([
    ["a second talk while one is open", (s: Study) => openTalk(openTalk(s, "maelle"), "tam"), "an_encounter_is_open"],
    ["a villager who is not there", (s: Study) => openTalk(s, "nobody"), "no_such_villager"],
    ["leaving when no talk is open", (s: Study) => leaveTalk(s), "no_talk_is_open"],
  ])("refuses %s", (_name, attempt, rule) => expect(refused(() => attempt(begin()))).toBe(rule));

  it("refuses a blank line, and a line when no talk is open, without asking the model", async () => {
    const m = model({ answers: [reply()] });
    expect(await refusedLater(say({ ask: m.ask }, openTalk(begin(), "maelle"), "   ", "balanced"))).toBe("nothing_to_say");
    expect(await refusedLater(say({ ask: m.ask }, begin(), "Hello", "balanced"))).toBe("no_talk_is_open");
    expect(m.requests).toHaveLength(0);
  });
});

describe("watching and looking", () => {
  it("costs an encounter to watch, and logs the author's passage", () => {
    const study = watch(begin(), "c1");
    expect(study.encountersLeft).toBe(2);
    expect(study.log.at(-1)).toEqual({ id: "l2", day: 1, kind: "watch", about: "c1", text: culture.customs[0]!.narration });
  });

  it("is free to look, and logs a thing once a day", () => {
    const once = look(begin(), "v1");
    expect(once.encountersLeft).toBe(3);
    expect(once.log.at(-1)).toEqual({ id: "l2", day: 1, kind: "look", about: "v1", text: culture.sights[0]!.description });
    expect(look(once, "v1").log).toHaveLength(once.log.length);
    const nextDay = endDay(once);
    expect(look(nextDay, "v1").log.at(-1)).toMatchObject({ day: 2, kind: "look" });
  });

  it("can look while a talk is open", () => expect(look(openTalk(begin(), "maelle"), "v1").log).toHaveLength(2));

  it.each([
    ["watching while a talk is open", (s: Study) => watch(openTalk(s, "maelle"), "c1"), "an_encounter_is_open"],
    ["a custom that is not there", (s: Study) => watch(s, "c9"), "no_such_custom"],
    ["a thing that is not there", (s: Study) => look(s, "v9"), "no_such_sight"],
  ])("refuses %s", (_name, attempt, rule) => expect(refused(() => attempt(begin()))).toBe(rule));

  it("refuses a fourth encounter of either kind", () => {
    const spent = watch(watch(watch(begin(), "c1"), "c1"), "c1");
    expect(spent.encountersLeft).toBe(0);
    expect(refused(() => watch(spent, "c1"))).toBe("no_encounters_left");
    expect(refused(() => openTalk(spent, "maelle"))).toBe("no_encounters_left");
    expect(look(spent, "v1").encountersLeft).toBe(0);
  });
});

describe("questions carried to the shaman", () => {
  it("carries a refusal, and the page says so", async () => {
    const study = await withQuestions(1);
    expect(study.questions).toEqual([{ id: "q1", day: 1, villagerId: "maelle", question: "Question 1?", visitorLine: "Asking 1", heard: false }]);
    expect(study.log.at(-1)).toMatchObject({ kind: "page", text: "Maëlle will carry this to the shaman." });
  });

  it("carries the same question from the same villager only once in a study", async () => {
    const m = model({ answers: [refusal("Same?"), refusal("Same?"), refusal("Same?")] });
    let study = openTalk(begin(), "maelle");
    study = await say({ ask: m.ask }, study, "one", "balanced");
    study = await say({ ask: m.ask }, study, "two", "balanced");
    expect(study.questions).toHaveLength(1);
    study = openTalk(leaveTalk(study), "tam");
    study = await say({ ask: m.ask }, study, "three", "balanced");
    expect(study.questions.map((q) => q.villagerId)).toEqual(["maelle", "tam"]);
  });

  it("does not carry a fourth question in a day, and says so", async () => {
    const study = await withQuestions(4);
    expect(study.questions).toHaveLength(3);
    expect(study.log.at(-1)).toMatchObject({ kind: "page", text: "No more questions can be carried to the shaman today." });
    expect(study.log.at(-2)).toMatchObject({ kind: "reply", text: "That is for the shaman to say. I will ask." });
  });

  it("counts questions by the day, so a new day carries three more", async () => {
    const dayOne = await throughTheNight(await withQuestions(3), [{ kind: "no_answer" }, { kind: "no_answer" }, { kind: "no_answer" }]);
    expect(dayOne.day).toBe(2);
    const m = model({ answers: [refusal("A new one?")] });
    const dayTwo = await say({ ask: m.ask }, openTalk(dayOne, "tam"), "Asking", "balanced");
    expect(dayTwo.questions).toHaveLength(4);
    expect(dayTwo.questions[3]).toMatchObject({ day: 2, villagerId: "tam" });
  });

  it("carries the visitor's own words when a reply was caught and replaced by a refusal", async () => {
    const m = model({ answers: [reply({ reply: "We burn the bones at midwinter." })], verdicts: [{ unsupported: ["burning bones"], explains: [], earned: [] }] });
    const study = await say({ ask: m.ask }, openTalk(begin(), "maelle"), "What else do you do?", "balanced");
    expect(study.questions[0]).toMatchObject({ question: "What else do you do?", visitorLine: "What else do you do?" });
    expect(texts(study, "reply")).toEqual(["That is for the shaman to say."]);
  });
});

describe("the night", () => {
  it("dawns at once when the day carried nothing", () => {
    const study = endDay(watch(begin(), "c1"));
    expect(study).toMatchObject({ phase: "day", day: 2, encountersLeft: 3, open: null });
    expect(texts(study, "page").slice(-2)).toEqual(["The day ends.", "Day 2."]);
    expect(study.log.at(-1)!.day).toBe(2);
  });

  it("closes an open talk when the day ends", async () => {
    const talked = await say({ ask: model({ answers: [reply()] }).ask }, openTalk(begin(), "maelle"), "Hello", "balanced");
    expect(endDay(talked).open).toBeNull();
  });

  it("falls when questions were carried, and nothing of the day can be done in it", async () => {
    const night = endDay(await withQuestions(2));
    expect(night).toMatchObject({ phase: "night", day: 1, open: null });
    expect(nightLeft(night)).toBe(2);
    expect(refused(() => openTalk(night, "tam"))).toBe("not_by_day");
    expect(refused(() => watch(night, "c1"))).toBe("not_by_day");
    expect(refused(() => look(night, "v1"))).toBe("not_by_day");
    expect(refused(() => endDay(night))).toBe("not_by_day");
    expect(await refusedLater(hearReturn({ ask: model().ask }, night, "q1", "balanced"))).toBe("not_by_day");
  });

  it("hands questions to the spirits one at a time, oldest first, and dawns after the last", async () => {
    const m = model({ spirits: [spirit(), spirit({ statement: "A heron is never eaten.", topic: "eating a heron" })] });
    const night = endDay(await withQuestions(2));
    const one = await settleNext({ ask: m.ask }, night, "balanced");
    expect(one.phase).toBe("night");
    expect(nightLeft(one)).toBe(1);
    expect(one.questions[0]!.outcome).toEqual({ status: "answered", entryId: "a1" });
    expect(one.questions[1]!.outcome).toBeUndefined();
    expect(m.requests[0]!.turns[0]!.content).toContain("Question 1?");
    const two = await settleNext({ ask: m.ask }, one, "balanced");
    expect(two).toMatchObject({ phase: "day", day: 2, encountersLeft: 3 });
    expect(two.questions[1]!.outcome).toEqual({ status: "answered", entryId: "a2" });
    expect(two.culture.entries.slice(-2).map((e) => e.statement)).toEqual([STATEMENT, "A heron is never eaten."]);
    expect(two.culture.villagers.find((v) => v.id === "maelle")!.knowsEntries).toEqual(expect.arrayContaining(["a1", "a2"]));
    expect(m.purposes()).toEqual(["spirits", "spirits_check", "spirits", "spirits_check"]);
  });

  it("shows the spirits the answers already given this study, so a second can build on the first", async () => {
    const m = model({ spirits: [spirit(), spirit({ statement: "A heron is never eaten.", topic: "eating a heron", entries: ["a1"] })] });
    let study = endDay(await withQuestions(2));
    study = await settleNext({ ask: m.ask }, study, "balanced");
    study = await settleNext({ ask: m.ask }, study, "balanced");
    expect(m.requests[2]!.instructions).toContain(STATEMENT);
    expect(study.questions[1]!.outcome).toEqual({ status: "answered", entryId: "a2" });
  });

  it("records a silence with its reasons, and a question the spirits call already known", async () => {
    const m = model({ spirits: [spirit({ statement: "A dead heron is eaten." }), { kind: "already_settled", entries: ["e2"] }], spiritVerdicts: [{ contradicts: ["the heron is fed"], explains: [], unfit: [] }] });
    let study = endDay(await withQuestions(2));
    study = await settleNext({ ask: m.ask }, study, "balanced");
    study = await settleNext({ ask: m.ask }, study, "balanced");
    expect(study.questions[0]!.outcome).toEqual({ status: "silent", reasons: ["contradicts the culture: the heron is fed"], discarded: "A dead heron is eaten." });
    expect(study.questions[1]!.outcome).toEqual({ status: "settled", entries: ["e2"] });
    expect(study.culture.entries).toHaveLength(culture.entries.length);
  });

  it("never asks the spirits on the quickest setting", async () => {
    const m = model({ spirits: [spirit(), spirit({ statement: "Another.", topic: "another" })] });
    let study = endDay(await withQuestions(2));
    study = await settleNext({ ask: m.ask }, study, "quick");
    await settleNext({ ask: m.ask }, study, "careful");
    expect(m.requests.filter((r) => r.purpose === "spirits").map((r) => r.model)).toEqual(["balanced", "careful"]);
  });

  it("keeps what was settled when it fails partway, and asks nothing twice", async () => {
    const m = model({ spirits: [spirit(), spirit({ statement: "A heron is never eaten.", topic: "eating a heron" })] });
    const night = endDay(await withQuestions(2));
    const one = frozen(await settleNext({ ask: m.ask }, night, "balanced"));
    m.failOnce();
    await expect(settleNext({ ask: m.ask }, one, "balanced")).rejects.toThrow("offline");
    expect(one.phase).toBe("night");
    expect(nightLeft(one)).toBe(1);
    const two = await settleNext({ ask: m.ask }, one, "balanced");
    expect(two.phase).toBe("day");
    const asked = m.requests.filter((r) => r.purpose === "spirits").map((r) => (r.turns[0]!.content.includes("Question 1?") ? 1 : 2));
    expect(asked).toEqual([1, 2, 2]); // the second was asked again only because its first asking failed
  });

  it("refuses to settle anything by day", async () => {
    expect(await refusedLater(settleNext({ ask: model().ask }, begin(), "balanced"))).toBe("not_at_night");
  });

  it("keeps an answer in this study's culture and no other", async () => {
    const study = await throughTheNight(await withQuestions(1), [spirit()]);
    expect(study.culture.entries.some((e) => e.id === "a1")).toBe(true);
    expect(culture.entries.some((e) => e.id === "a1")).toBe(false);
    expect(begin().culture.entries.some((e) => e.id === "a1")).toBe(false);
  });
});

describe("the morning", () => {
  it("lists who has come back, until they are heard", async () => {
    const study = await throughTheNight(await withQuestions(2), [spirit(), { kind: "no_answer" }]);
    expect(returnsWaiting(study).map((q) => q.id)).toEqual(["q1", "q2"]);
    expect(returnsWaiting(await withQuestions(1))).toEqual([]);
  });

  it("lets the villager tell the answer, free of any encounter, and remembers that they did", async () => {
    const morning = await throughTheNight(await withQuestions(1), [spirit()]);
    const m = model({ answers: [telling()] });
    const { study, told } = await hearReturn({ ask: m.ask }, morning, "q1", "balanced");
    expect(told).toBe(true);
    expect(study.encountersLeft).toBe(3);
    expect(study.log.at(-1)).toMatchObject({ day: 2, kind: "return", about: "maelle", text: "The shaman was silent. The spirits spoke: it is left where it falls." });
    expect(study.questions[0]!.heard).toBe(true);
    expect(returnsWaiting(study)).toEqual([]);
    expect(study.talks.maelle!.history.at(-1)).toMatchObject({ occasion: "return" });
    expect(m.requests[0]!.instructions).toContain("# This morning");
    expect(m.purposes()).toEqual(["answer", "check"]);
  });

  it("leaves the question waiting when the telling is caught", async () => {
    const morning = frozen(await throughTheNight(await withQuestions(1), [spirit()]));
    const m = model({ answers: [telling("a1", { reply: "It is left, and its feathers are burned." })], verdicts: [{ unsupported: ["burning feathers"], explains: [], earned: [] }] });
    const { study, told } = await hearReturn({ ask: m.ask }, morning, "q1", "balanced");
    expect(told).toBe(false);
    expect(study).toBe(morning);
    expect(returnsWaiting(study)).toHaveLength(1);
  });

  it("changes nothing when the telling cannot be had", async () => {
    const morning = frozen(await throughTheNight(await withQuestions(1), [spirit()]));
    const m = model({ answers: [telling()] });
    m.failOnce();
    await expect(hearReturn({ ask: m.ask }, morning, "q1", "balanced")).rejects.toThrow("offline");
    expect(returnsWaiting(morning)).toHaveLength(1);
  });

  it("tells a silence and an already-known answer in the page's own words, with no call", async () => {
    const morning = await throughTheNight(await withQuestions(3), [{ kind: "no_answer" }, { kind: "already_settled", entries: ["e4", "e1"] }, { kind: "already_settled", entries: ["e1"] }]);
    const m = model();
    let { study } = await hearReturn({ ask: m.ask }, morning, "q1", "balanced");
    expect(study.log.at(-1)).toMatchObject({ kind: "page", text: "Maëlle went to ask. Neither the shaman nor the spirits gave an answer." });
    ({ study } = await hearReturn({ ask: m.ask }, study, "q2", "balanced"));
    expect(study.log.at(-1)!.text).toBe("Maëlle went to ask and was told this is already known here. Ask Old Tam.");
    ({ study } = await hearReturn({ ask: m.ask }, study, "q3", "balanced"));
    expect(study.log.at(-1)!.text).toBe("Maëlle went to ask and was told this is already known here. It is not something that is said aloud.");
    expect(m.requests).toHaveLength(0);
    expect(returnsWaiting(study)).toEqual([]);
  });

  it.each([
    ["a question that is not there", "q9", "no_such_question"],
    ["a return already heard", "q1", "nothing_to_hear"],
  ])("refuses %s", async (_name, id, rule) => {
    const morning = await throughTheNight(await withQuestions(1), [{ kind: "no_answer" }]);
    const { study } = await hearReturn({ ask: model().ask }, morning, "q1", "balanced");
    expect(await refusedLater(hearReturn({ ask: model().ask }, study, id, "balanced"))).toBe(rule);
  });

  it("refuses to hear a question that has not yet been through a night", async () => {
    expect(await refusedLater(hearReturn({ ask: model().ask }, await withQuestions(1), "q1", "balanced"))).toBe("nothing_to_hear");
  });
});

describe("the end of the fieldwork", () => {
  const toTheEnd = async () => {
    let study = begin();
    for (let day = 1; day < FIELD_DAYS; day += 1) study = endDay(study);
    return study;
  };

  it("comes after the fifth night, and the last returns can still be heard", async () => {
    const fifth = await toTheEnd();
    expect(fifth).toMatchObject({ phase: "day", day: 5 });
    const over = await throughTheNight(await withQuestions(1, fifth), [spirit()]);
    expect(over).toMatchObject({ phase: "over", day: 5 });
    expect(over.log.at(-1)).toMatchObject({ kind: "page", text: "The fieldwork is over." });
    const { told, study } = await hearReturn({ ask: model({ answers: [telling()] }).ask }, over, "q1", "balanced");
    expect(told).toBe(true);
    expect(study.phase).toBe("over");
  });

  it("allows nothing of the day once it is over", async () => {
    const over = endDay(await toTheEnd());
    expect(over.phase).toBe("over");
    expect(refused(() => openTalk(over, "maelle"))).toBe("not_by_day");
    expect(refused(() => watch(over, "c1"))).toBe("not_by_day");
    expect(refused(() => look(over, "v1"))).toBe("not_by_day");
    expect(refused(() => endDay(over))).toBe("not_by_day");
  });
});

it("changes nothing it is given", async () => {
  const m = model({ answers: [refusal(), reply(), telling()], spirits: [spirit()] });
  let study = frozen(begin());
  study = frozen(look(study, "v1"));
  study = frozen(openTalk(study, "maelle"));
  study = frozen(await say({ ask: m.ask }, study, "What is done when a heron dies?", "balanced"));
  study = frozen(await say({ ask: m.ask }, study, "Who eats first?", "balanced"));
  study = frozen(leaveTalk(study));
  study = frozen(watch(study, "c1"));
  study = frozen(endDay(study));
  study = frozen(await settleNext({ ask: m.ask }, study, "balanced"));
  study = frozen((await hearReturn({ ask: m.ask }, study, "q1", "balanced")).study);
  expect(study).toMatchObject({ day: 2, phase: "day" });
  expect(study.log.map((line) => line.id)).toEqual(study.log.map((_, i) => `l${i + 1}`));
});

it("keeps only the most recent exchanges of a long conversation, and the record of every reply in the log", async () => {
  // Three talks of twelve with one villager, over a day: thirty-six exchanges.
  const m = model({ answers: Array.from({ length: 36 }, (_, i) => reply({ reply: `Reply ${i + 1}.`, personalFacts: i === 0 ? ["I have a brother upriver."] : [] })) });
  let study = begin();
  for (let talk = 0; talk < 3; talk += 1) {
    study = openTalk(study, "maelle");
    for (let i = 0; i < 12; i += 1) study = await say({ ask: m.ask }, study, `Line ${talk * 12 + i + 1}`, "balanced");
  }
  expect(study.talks.maelle!.history).toHaveLength(TALK_MEMORY);
  expect(study.talks.maelle!.history.at(-1)!.reply).toBe("Reply 36.");
  expect(study.talks.maelle!.personalFacts).toEqual(["I have a brother upriver."]);
  const replies = study.log.filter((line) => line.kind === "reply");
  expect(replies).toHaveLength(36);
  expect(replies.every((line) => line.record?.basis === "canon")).toBe(true);
});
