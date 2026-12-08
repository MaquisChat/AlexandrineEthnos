import { expect, type Page, test } from "@playwright/test";
import { type FakeScript, installFakeClaude } from "./fakeRuntime";

const reply = (over: Record<string, unknown> = {}) => ({
  reply: "The first fish goes to the heron. Then we eat.",
  basis: "canon",
  entries: ["h9"],
  myths: [],
  question: null,
  redirect: null,
  personalFacts: [],
  ...over,
});
const refusal = (question = "What is done when a heron dies?", over: Record<string, unknown> = {}) =>
  reply({ basis: "deferral", entries: [], reply: "That is not mine to say. I will ask.", question, ...over });
const STATEMENT = "When a heron dies it is left where it falls, and no one touches it.";
const spirit = (over: Record<string, unknown> = {}) => ({ kind: "answer", statement: STATEMENT, topic: "a dead heron", entryKind: "custom", say: "anyone", entries: ["h9"], ...over });
/** The first answer of a study is always the entry a1. */
const telling = (over: Record<string, unknown> = {}) => reply({ reply: "The shaman was silent. The spirits spoke: it is left where it falls.", entries: ["a1"], ...over });

const field = (page: Page) => page.getByRole("region", { name: "Field study" });
const today = (page: Page) => page.getByRole("log", { name: "Today" });
const calls = (page: Page) => page.evaluate(() => window.__fake.calls);
const saved = (page: Page, prefix: string) =>
  page.evaluate((start) => Object.fromEntries(Object.entries(window.__fake.db()).filter(([path]) => path.startsWith(start))), prefix);

const openField = async (page: Page, script: FakeScript) => {
  await page.addInitScript(installFakeClaude, script);
  await page.goto("/");
  await page.getByRole("tab", { name: "Field study" }).click();
  await expect(page.getByRole("heading", { name: "Field study", level: 1 })).toBeVisible();
};
const begin = async (page: Page, script: FakeScript = {}) => {
  await openField(page, script);
  await page.getByRole("button", { name: "Begin the study" }).click();
  await expect(field(page)).toContainText("Day 1 of 5");
};
const talkTo = (page: Page, name: RegExp) => page.getByRole("navigation", { name: "People" }).getByRole("button", { name }).click();
const say = async (page: Page, line: string) => {
  const box = page.getByRole("textbox", { name: /^Say something to/ });
  await box.fill(line);
  await box.press("Enter");
};
/** Ends the day, agreeing to give up any encounters that are left. */
const endTheDay = async (page: Page) => {
  await page.getByRole("button", { name: "End the day" }).click();
  const sure = page.getByRole("button", { name: "Yes, end the day" });
  if (await sure.isVisible().catch(() => false)) await sure.click();
};

test("the bench is still there, and the field study is a second heading", async ({ page }) => {
  await page.addInitScript(installFakeClaude, {});
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Villager trial" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Villager bench" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: "Field study" }).click();
  await expect(page.getByRole("heading", { name: "Field study", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Villager trial" })).toBeHidden();
  await page.getByRole("tab", { name: "Villager bench" }).click();
  await expect(page.getByRole("heading", { name: "Villager trial" })).toBeVisible();
});

test("a study begins on day 1 with three encounters", async ({ page }) => {
  await begin(page);
  await expect(field(page)).toContainText("The heron people");
  await expect(field(page)).toContainText("3 encounters left");
  await expect(today(page)).toContainText("Day 1.");
});

test("a talk costs an encounter at the first line, and not when it is opened", async ({ page }) => {
  await begin(page, { answers: [reply(), reply({ reply: "Every day." })] });
  await talkTo(page, /^Maëlle/);
  await expect(field(page)).toContainText("3 encounters left");
  await say(page, "Who eats first?");
  await expect(today(page)).toContainText("The first fish goes to the heron. Then we eat.");
  await expect(field(page)).toContainText("2 encounters left");
  await expect(field(page)).toContainText("11 exchanges left in this talk");
  await say(page, "Every day?");
  await expect(today(page)).toContainText("Every day.");
  await expect(field(page)).toContainText("2 encounters left");
  await page.getByRole("button", { name: "Leave" }).click();
  await expect(page.getByRole("textbox", { name: /^Say something to/ })).toHaveCount(0);
});

test("watching costs an encounter and shows the author's passage", async ({ page }) => {
  await begin(page);
  await page.getByRole("navigation", { name: "To watch" }).getByRole("button", { name: "Feeding the heron" }).click();
  await expect(today(page)).toContainText("The light is going when the boats are pulled up, and nobody has eaten.");
  await expect(field(page)).toContainText("2 encounters left");
  expect(await calls(page)).toEqual([]);
});

test("looking is free", async ({ page }) => {
  await begin(page);
  await page.getByRole("navigation", { name: "To look at" }).getByRole("button", { name: "The post" }).click();
  await expect(today(page)).toContainText("A heron is cut into it, long neck and folded wings");
  await expect(field(page)).toContainText("3 encounters left");
});

test("after three encounters no more can be opened, but looking goes on", async ({ page }) => {
  await begin(page);
  const watch = page.getByRole("navigation", { name: "To watch" });
  await watch.getByRole("button", { name: "Feeding the heron" }).click();
  await watch.getByRole("button", { name: "The open knot" }).click();
  await watch.getByRole("button", { name: "The birth knot" }).click();
  await expect(field(page)).toContainText("No encounters left");
  await expect(watch.getByRole("button", { name: "Feeding the guest" })).toBeDisabled();
  await expect(page.getByRole("navigation", { name: "People" }).getByRole("button", { name: /^Maëlle/ })).toBeDisabled();
  await expect(page.getByRole("navigation", { name: "To look at" }).getByRole("button", { name: "The jetty" })).toBeEnabled();
});

test("a refusal is carried to the shaman, and the fourth in a day is not", async ({ page }) => {
  await begin(page, { answers: [1, 2, 3, 4].map((n) => refusal(`Question ${n}?`)) });
  await talkTo(page, /^Maëlle/);
  await say(page, "One");
  await expect(today(page)).toContainText("Maëlle will carry this to the shaman.");
  await say(page, "Two");
  await say(page, "Three");
  await expect(today(page).getByText("Maëlle will carry this to the shaman.")).toHaveCount(3);
  await say(page, "Four");
  await expect(today(page)).toContainText("No more questions can be carried to the shaman today.");
  await expect(today(page).getByText("Maëlle will carry this to the shaman.")).toHaveCount(3);
});

test("ending the day asks the spirits, and the next morning the villager comes back", async ({ page }) => {
  await begin(page, { answers: [refusal(), telling()], spirits: [spirit()] });
  await talkTo(page, /^Maëlle/);
  await say(page, "What happens when a heron dies?");
  await expect(today(page)).toContainText("Maëlle will carry this to the shaman.");
  await endTheDay(page);
  await expect(field(page)).toContainText("Day 2 of 5");
  await expect(field(page)).toContainText("3 encounters left");
  const morning = page.getByRole("region", { name: "This morning" });
  await expect(morning).toContainText("Maëlle has come back.");
  await expect(page.locator("body")).not.toContainText(STATEMENT); // heard only from the villager
  await morning.getByRole("button", { name: "Hear Maëlle" }).click();
  await expect(today(page)).toContainText("The shaman was silent. The spirits spoke: it is left where it falls.");
  await expect(field(page)).toContainText("3 encounters left");
  await expect(page.getByRole("region", { name: "This morning" })).toHaveCount(0);
  expect(await calls(page)).toEqual(["answer", "check", "spirits", "spirits_check", "answer", "check"]);
});

test("a return the check catches shows nothing and can be heard again", async ({ page }) => {
  await begin(page, {
    answers: [refusal(), telling({ reply: "It is left, and its feathers are burned." }), telling()],
    verdicts: [{ unsupported: [], explains: [], earned: [] }, { unsupported: ["burning feathers"], explains: [], earned: [] }],
    spirits: [spirit()],
  });
  await talkTo(page, /^Maëlle/);
  await say(page, "What happens when a heron dies?");
  await endTheDay(page);
  const morning = page.getByRole("region", { name: "This morning" });
  await morning.getByRole("button", { name: "Hear Maëlle" }).click();
  await expect(morning).toContainText("Maëlle could not find the words. Ask to hear it again.");
  await expect(page.locator("body")).not.toContainText("feathers are burned");
  await morning.getByRole("button", { name: "Hear Maëlle" }).click();
  await expect(today(page)).toContainText("The spirits spoke: it is left where it falls.");
});

test("a silence, and an answer the culture already holds, are told by the page with no call", async ({ page }) => {
  await begin(page, { answers: [refusal("One?"), refusal("Two?")], spirits: [{ kind: "no_answer" }, { kind: "already_settled", entries: ["h21"] }] });
  await talkTo(page, /^Maëlle/);
  await say(page, "One");
  await say(page, "Two");
  await endTheDay(page);
  await expect(field(page)).toContainText("Day 2 of 5");
  const before = (await calls(page)).length;
  const morning = page.getByRole("region", { name: "This morning" });
  await morning.getByRole("button", { name: "Hear Maëlle" }).first().click();
  await expect(today(page)).toContainText("Maëlle went to ask. Neither the shaman nor the spirits gave an answer.");
  await morning.getByRole("button", { name: "Hear Maëlle" }).click();
  await expect(today(page)).toContainText("Maëlle went to ask and was told this is already known here. Ask Ysolt, Corin or Besa.");
  expect((await calls(page)).length).toBe(before);
});

test("a night that fails partway can be carried on from, and nothing is asked twice", async ({ page }) => {
  // Calls 1 to 4 are the two refusals and their checks; 5 and 6 settle the first question; 7 is refused.
  await begin(page, { answers: [refusal("One?"), refusal("Two?")], spirits: [spirit(), spirit({ statement: "A heron is never eaten.", topic: "eating a heron" })], failOnCalls: [7] });
  await talkTo(page, /^Maëlle/);
  await say(page, "One");
  await say(page, "Two");
  await endTheDay(page);
  await expect(field(page)).toContainText("Night.");
  await expect(page.getByRole("alert")).toContainText("usage limit");
  await expect(field(page)).toContainText("1 of 2");
  await page.waitForTimeout(500);
  expect(await calls(page)).toHaveLength(7); // nothing tried again by itself
  await page.getByRole("button", { name: "Carry on" }).click();
  await expect(field(page)).toContainText("Day 2 of 5");
  expect((await calls(page)).filter((c) => c === "spirits")).toHaveLength(3);
  const core = (await saved(page, "studies/heron"))["studies/heron"] as { questions: { outcome?: { status: string; entryId?: string } }[] };
  expect(core.questions.map((q) => q.outcome?.entryId)).toEqual(["a1", "a2"]);
});

test("a night interrupted by closing the page is carried on from where it stopped", async ({ page }) => {
  await begin(page, { answers: [refusal("One?"), refusal("Two?")], spirits: [spirit(), spirit({ statement: "A heron is never eaten.", topic: "eating a heron" })], failOnCalls: [7] });
  await talkTo(page, /^Maëlle/);
  await say(page, "One");
  await say(page, "Two");
  await endTheDay(page);
  await expect(page.getByRole("alert")).toContainText("usage limit");
  await page.reload();
  await page.getByRole("tab", { name: "Field study" }).click();
  await expect(field(page)).toContainText("Night.");
  await expect(field(page)).toContainText("1 of 2");
  expect(await calls(page)).toEqual([]); // nothing is asked on arrival
  await page.getByRole("button", { name: "Carry on" }).click();
  await expect(field(page)).toContainText("Day 2 of 5");
});

test("a study is still there after a reload, in the middle of a talk", async ({ page }) => {
  await begin(page, { answers: [reply(), reply({ reply: "Every day." })] });
  await talkTo(page, /^Maëlle/);
  await say(page, "Who eats first?");
  await expect(today(page)).toContainText("Then we eat.");
  await page.reload();
  await page.getByRole("tab", { name: "Field study" }).click();
  await expect(field(page)).toContainText("2 encounters left");
  await expect(today(page)).toContainText("Who eats first?");
  await expect(today(page)).toContainText("Then we eat.");
  await say(page, "Every day?");
  await expect(field(page)).toContainText("10 exchanges left in this talk");
});

test("the sealed culture's study is blind: no name, no hidden text, no reasons", async ({ page }) => {
  await openField(page, {
    // The first reply draws on something Oreth knows, so it passes the rules and reaches the check, which catches it.
    answers: [reply({ reply: "The wind is what forgets for us.", entries: ["s9"] }), refusal("What is done when lightning strikes a cairn?")],
    verdicts: [{ unsupported: [], explains: ["says what the wind stands for"], earned: [] }],
    spirits: [spirit({ statement: "A struck cairn is abandoned for good.", topic: "a struck cairn", entries: ["s9"] })],
    spiritVerdicts: [{ contradicts: ["cairns are always mended"], explains: [], unfit: [] }],
  });
  await page.getByRole("radio", { name: "The sealed culture" }).check();
  await page.getByRole("button", { name: "Begin the study" }).click();
  await expect(field(page)).toContainText("The sealed culture");
  await expect(field(page)).not.toContainText("salt road people");
  await talkTo(page, /^Oreth/);
  await say(page, "What is the wind?");
  await expect(today(page)).toContainText("That is not told to someone passing through.");
  await say(page, "And lightning?");
  await endTheDay(page);
  await page.getByRole("region", { name: "This morning" }).getByRole("button", { name: "Hear Oreth" }).click();
  await expect(today(page)).toContainText("Neither the shaman nor the spirits gave an answer.");
  await page.getByText("Notebook", { exact: true }).click();
  const body = page.locator("body");
  await expect(body).not.toContainText("forgets for us");
  await expect(body).not.toContainText("says what the wind stands for");
  await expect(body).not.toContainText("abandoned for good");
  await expect(body).not.toContainText("cairns are always mended");
  await expect(page.getByText("Behind the curtain")).toBeHidden();
});

test("a passage can be clipped, noted and thrown away", async ({ page }) => {
  await begin(page);
  await page.getByRole("navigation", { name: "To watch" }).getByRole("button", { name: "Feeding the heron" }).click();
  await today(page).getByRole("button", { name: "Clip" }).click();
  await expect(today(page)).toContainText("Clipped");
  await page.getByText("Notebook", { exact: true }).click();
  const evidence = page.getByRole("list", { name: "Evidence" });
  await expect(evidence).toContainText("Watching Feeding the heron, day 1");
  await evidence.getByRole("textbox", { name: "Note" }).fill("Nobody speaks.");
  await evidence.getByRole("button", { name: "Save the note" }).click();
  await page.reload();
  await page.getByRole("tab", { name: "Field study" }).click();
  await page.getByText("Notebook", { exact: true }).click();
  await expect(page.getByRole("list", { name: "Evidence" }).getByRole("textbox", { name: "Note" })).toHaveValue("Nobody speaks.");
  await page.getByRole("list", { name: "Evidence" }).getByRole("button", { name: "Throw away" }).click();
  await expect(page.getByRole("list", { name: "Evidence" })).toHaveCount(0);
  await expect(today(page).getByRole("button", { name: "Clip" })).toBeVisible();
});

test("the board holds cards and links, and evidence can be pinned to them", async ({ page }) => {
  await begin(page);
  await page.getByRole("navigation", { name: "To look at" }).getByRole("button", { name: "The post" }).click();
  await today(page).getByRole("button", { name: "Clip" }).click();
  await page.getByText("Notebook", { exact: true }).click();
  const card = page.getByRole("form", { name: "A new card" });
  await card.getByRole("textbox", { name: "Name" }).fill("heron");
  await card.getByRole("button", { name: "Add the card" }).click();
  await card.getByRole("combobox", { name: "Kind" }).selectOption("person");
  await card.getByRole("textbox", { name: "Name" }).fill("the dead");
  await card.getByRole("button", { name: "Add the card" }).click();
  const link = page.getByRole("form", { name: "A new link" });
  await link.getByRole("combobox", { name: "From" }).selectOption({ label: "heron" });
  await link.getByRole("combobox", { name: "Link" }).selectOption("stands for");
  await link.getByRole("combobox", { name: "To", exact: true }).selectOption({ label: "the dead" });
  await link.getByRole("button", { name: "Add the link" }).click();
  await expect(page.getByRole("list", { name: "Links" })).toContainText("heron stands for the dead");
  const evidence = page.getByRole("list", { name: "Evidence" });
  await evidence.getByRole("combobox", { name: "Pin to" }).selectOption({ label: "heron" });
  await evidence.getByRole("button", { name: "Pin" }).click();
  const cards = page.getByRole("list", { name: "Cards" });
  await expect(cards.getByRole("listitem").filter({ hasText: "heron" })).toContainText("The post, day 1");
  await cards.getByRole("listitem").filter({ hasText: "heron" }).getByRole("button", { name: "Remove the card" }).click();
  await expect(page.getByRole("list", { name: "Links" })).toHaveCount(0);
  await expect(cards).not.toContainText("heron");
});

test("a card needs a name, and the page says why it was refused", async ({ page }) => {
  await begin(page);
  await page.getByText("Notebook", { exact: true }).click();
  const card = page.getByRole("form", { name: "A new card" });
  await card.getByRole("textbox", { name: "Name" }).fill("   ");
  await card.getByRole("button", { name: "Add the card" }).click();
  await expect(page.getByRole("status").filter({ hasText: "It needs a name." })).toBeVisible();
});

test("starting a new study asks first, and then throws the old one away", async ({ page }) => {
  await begin(page);
  await page.getByRole("navigation", { name: "To watch" }).getByRole("button", { name: "Feeding the heron" }).click();
  await page.getByRole("button", { name: "Start a new study" }).click();
  await expect(field(page)).toContainText("This throws away the whole study");
  await page.getByRole("button", { name: "Keep it" }).click();
  await expect(field(page)).toContainText("2 encounters left");
  await page.getByRole("button", { name: "Start a new study" }).click();
  await page.getByRole("button", { name: "Yes, start again" }).click();
  await expect(page.getByRole("button", { name: "Begin the study" })).toBeVisible();
  expect(Object.keys(await saved(page, "studies/heron"))).toEqual([]);
});

test("a damaged saved study does not break the page", async ({ page }) => {
  await openField(page, { db: { "studies/heron": { schemaVersion: 1, day: "tomorrow" }, "studies/heron__log__1": { lines: 7 } } });
  await expect(page.getByRole("button", { name: "Begin the study" })).toBeVisible();
  await page.getByRole("button", { name: "Begin the study" }).click();
  await expect(field(page)).toContainText("Day 1 of 5");
});

test("when saved studies cannot be read, the page says so and writes over nothing", async ({ page }) => {
  await openField(page, { dbFails: true, db: { "studies/heron": { kept: true } } });
  await expect(page.getByRole("status").filter({ hasText: "could not be loaded" })).toBeVisible();
  await page.getByRole("button", { name: "Begin the study" }).click();
  await page.getByRole("navigation", { name: "To watch" }).getByRole("button", { name: "Feeding the heron" }).click();
  await expect(field(page)).toContainText("2 encounters left");
  expect(await saved(page, "studies/")).toEqual({ "studies/heron": { kept: true } });
});

test("the fifth night ends the fieldwork, and the notebook stays open", async ({ page }) => {
  await begin(page);
  for (let day = 1; day <= 5; day += 1) {
    await expect(field(page)).toContainText(`Day ${day} of 5`);
    await endTheDay(page);
  }
  await expect(field(page)).toContainText("The fieldwork is over. The notebook stays open.");
  await expect(page.getByRole("button", { name: "End the day" })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "People" }).getByRole("button", { name: /^Maëlle/ })).toBeDisabled();
  await page.getByText("Notebook", { exact: true }).click();
  await expect(page.getByRole("region", { name: "The log" })).toContainText("The fieldwork is over.");
});

test("nothing else can be done while a reply is on its way", async ({ page }) => {
  await begin(page, { answers: [reply()], delayMs: 500 });
  await talkTo(page, /^Maëlle/);
  await say(page, "Who eats first?");
  await expect(today(page)).toContainText("Maëlle is thinking…");
  await expect(page.getByRole("button", { name: "End the day" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Leave" })).toBeDisabled();
  await expect(page.getByRole("navigation", { name: "To watch" }).getByRole("button", { name: "Feeding the heron" })).toBeDisabled();
  await expect(page.getByRole("tab", { name: "Villager bench" })).toBeEnabled();
  await expect(today(page)).toContainText("Then we eat.");
  await expect(page.getByRole("button", { name: "End the day" })).toBeEnabled();
});

test("when Claude cannot be reached in a talk, the line is kept and the encounter is not spent", async ({ page }) => {
  await begin(page, { answers: [reply()], failWith: "rate_limited" });
  await talkTo(page, /^Maëlle/);
  await say(page, "Who eats first?");
  await expect(page.getByRole("alert")).toContainText("usage limit");
  await expect(page.getByRole("textbox", { name: /^Say something to/ })).toHaveValue("Who eats first?");
  await expect(field(page)).toContainText("3 encounters left");
  await page.waitForTimeout(500);
  expect(await calls(page)).toEqual(["answer"]);
  await page.evaluate(() => (window.__fake.failWith = null));
  await page.getByRole("textbox", { name: /^Say something to/ }).press("Enter");
  await expect(today(page)).toContainText("Then we eat.");
  await expect(field(page)).toContainText("2 encounters left");
});

test("a reply can be marked as wrong, with the day noted", async ({ page }) => {
  await begin(page, { answers: [reply()] });
  await talkTo(page, /^Maëlle/);
  await say(page, "Who eats first?");
  await today(page).getByRole("button", { name: "That's wrong" }).click();
  await expect(today(page)).toContainText("Marked as wrong");
  const flags = Object.values(await saved(page, "flags/")) as { note: string; villagerId: string; exchange: { visitor: string; reply: string } }[];
  expect(flags).toHaveLength(1);
  expect(flags[0]).toMatchObject({ note: "field study, day 1", villagerId: "maelle", exchange: { visitor: "Who eats first?", reply: "The first fish goes to the heron. Then we eat." } });
});

test("a marked reply in a study does not disturb the bench", async ({ page }) => {
  await begin(page, { answers: [reply()] });
  await talkTo(page, /^Maëlle/);
  await say(page, "Who eats first?");
  await today(page).getByRole("button", { name: "That's wrong" }).click();
  await page.getByRole("tab", { name: "Villager bench" }).click();
  await expect(page.getByRole("log")).not.toContainText("Who eats first?");
  await expect(page.getByText("Say something to begin.")).toBeVisible();
});
