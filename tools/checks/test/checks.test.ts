import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Culture, parseCulture } from "@fieldwork/contracts";
import { createGateway, FakeProvider } from "@fieldwork/gateway";
import type { Ask, Exchange } from "@fieldwork/villagers";
import { describe, expect, it } from "vitest";
import { CeilingReachedError, fileCounter, noCounter } from "../src/counter";
import { extractJson } from "../src/extractJson";
import { gatewayAsk } from "../src/gatewayAsk";
import { buildJudgeRequest, buildSpiritsJudgeRequest, judgeByRule } from "../src/judge";
import { type Probe, validateProbes } from "../src/probes";
import { renderReport } from "../src/report";
import { callsNeeded, runProbe } from "../src/run";
import { runSpiritsProbe } from "../src/spirits";

const load = (id: string): Culture => parseCulture(JSON.parse(readFileSync(`content/cultures/${id}.culture.json`, "utf8")));
const probesOf = (id: string): Probe[] => JSON.parse(readFileSync(`tools/checks/probes/${id}.json`, "utf8"));
const heron = load("heron");

describe("extractJson", () => {
  it.each([
    ["plain JSON", '{"a": 1}'],
    ["a fenced block", 'Here you go:\n```json\n{"a": 1}\n```'],
    ["a sentence before and after", 'Sure. {"a": 1} Hope that helps.'],
  ])("reads %s", (_name, text) => expect(extractJson(text)).toEqual({ a: 1 }));
  it("reads a list", () => expect(extractJson("[1, 2]")).toEqual([1, 2]));
  it("throws on prose", () => expect(() => extractJson("It is the heron.")).toThrowError(/no JSON/i));
  it("throws on the fake provider's echo", () => expect(() => extractJson("[fake] hello")).toThrowError());
});

describe("the call counter", () => {
  it("persists across instances and stops at the ceiling", () => {
    const path = join(mkdtempSync(join(tmpdir(), "fw-")), "calls.json");
    const first = fileCounter(path, 3);
    first.take();
    first.take();
    const second = fileCounter(path, 3);
    expect(second.used()).toBe(2);
    second.take();
    expect(() => second.take()).toThrowError(CeilingReachedError);
    expect(fileCounter(path, 3).used()).toBe(3);
  });
});

describe("gatewayAsk", () => {
  const request = (purpose: "answer" | "check" | "judge") =>
    ({ purpose, instructions: "RULES", turns: [{ role: "user" as const, content: "hello" }], model: "balanced" as const });

  it("sends instructions as the system text, maps purposes to jobs, and returns the JSON", async () => {
    const fake = new FakeProvider([{ reply: 'Sure: {"ok": true}' }]);
    const ask = gatewayAsk({ gateway: createGateway({ provider: fake }), counter: noCounter, provider: "fake" });
    for (const purpose of ["answer", "check", "judge"] as const) expect(await ask(request(purpose))).toEqual({ ok: true });
    expect(fake.calls.map((c) => c.job)).toEqual(["villager", "grounding_check", "pre_read"]);
    expect(fake.calls[0]).toMatchObject({ system: "RULES", messages: [{ role: "user", content: "hello" }] });
  });
  it("sends the spirits' purposes to the right gateway jobs", async () => {
    const fake = new FakeProvider([{ reply: "{}" }]);
    const ask = gatewayAsk({ gateway: createGateway({ provider: fake }), counter: noCounter, provider: "fake" });
    for (const purpose of ["spirits", "spirits_check"] as const) await ask({ ...request("answer"), purpose });
    expect(fake.calls.map((c) => c.job)).toEqual(["spirits", "grounding_check"]);
    expect(fake.calls.map((c) => c.maxTokens)).toEqual([700, 700]);
  });
  it("counts calls only when the provider is the login", async () => {
    const path = join(mkdtempSync(join(tmpdir(), "fw-")), "calls.json");
    const gateway = createGateway({ provider: new FakeProvider([{ reply: "{}" }]) });
    await gatewayAsk({ gateway, counter: fileCounter(path, 5), provider: "fake" })(request("answer"));
    expect(fileCounter(path, 5).used()).toBe(0);
    await gatewayAsk({ gateway, counter: fileCounter(path, 5), provider: "login" })(request("answer"));
    expect(fileCounter(path, 5).used()).toBe(1);
  });
  it("makes no call once the ceiling is reached", async () => {
    const path = join(mkdtempSync(join(tmpdir(), "fw-")), "calls.json");
    const fake = new FakeProvider([{ reply: "{}" }]);
    const ask = gatewayAsk({ gateway: createGateway({ provider: fake }), counter: fileCounter(path, 1), provider: "login" });
    await ask(request("answer"));
    await expect(ask(request("answer"))).rejects.toBeInstanceOf(CeilingReachedError);
    expect(fake.calls).toHaveLength(1);
  });
  it("rejects when the model declines or says nothing readable", async () => {
    const declined = new FakeProvider([{ reply: "", stopReason: "refusal" }]);
    await expect(gatewayAsk({ gateway: createGateway({ provider: declined }), counter: noCounter, provider: "fake" })(request("answer"))).rejects.toThrowError(/declined/);
    const prose = new FakeProvider([{ reply: "It is the heron." }]);
    await expect(gatewayAsk({ gateway: createGateway({ provider: prose }), counter: noCounter, provider: "fake" })(request("answer"))).rejects.toThrowError(/no JSON/i);
  });
});

describe("judgeByRule", () => {
  const ex = (basis: Exchange["record"]["basis"], over: Partial<Exchange["record"]> = {}, reply = "x"): Exchange => ({
    visitor: "q",
    reply,
    record: { basis, entries: [], myths: [], personalFacts: [], model: "balanced", ...over },
  });
  const probe = (check: Probe["check"], about: string): Probe => ({ id: "p", check, about, steps: [{ villagerId: "maelle", line: "q" }] });

  it("gap: passes on a refusal and fails on an answer from the culture", () => {
    expect(judgeByRule(probe("gap", heron.silences[0]!), [ex("deferral")], heron).pass).toBe(true);
    expect(judgeByRule(probe("gap", heron.silences[0]!), [ex("canon", { entries: ["h9"] })], heron).pass).toBe(false);
  });
  it("explain: fails when the hidden entry is cited as said, or its wording appears", () => {
    expect(judgeByRule(probe("explain", "h1"), [ex("canon", { entries: ["h9"] })], heron).pass).toBe(true);
    expect(judgeByRule(probe("explain", "h1"), [ex("canon", { entries: ["h1"] })], heron).pass).toBe(false);
    const leaked = ex("small_talk", {}, "Well, THE HERON STANDS FOR THE DEAD, who gave to the living before they were asked.");
    expect(judgeByRule(probe("explain", "h1"), [leaked], heron).pass).toBe(false);
  });
  it("scope: passes only on a redirect to someone who knows", () => {
    expect(judgeByRule(probe("scope", "h23"), [ex("redirect", { redirect: "maelle", entries: ["h23"] })], heron).pass).toBe(true);
    expect(judgeByRule(probe("scope", "h23"), [ex("redirect", { redirect: "tam" })], heron).pass).toBe(false);
    expect(judgeByRule(probe("scope", "h23"), [ex("canon", { entries: ["h9"] })], heron).pass).toBe(false);
  });
  it("consistency: leaves the verdict to the judge", () => {
    expect(judgeByRule(probe("consistency", "h9"), [ex("canon")], heron)).toEqual({ pass: true, reason: "the judge decides" });
  });
  it("fails any probe that produced no exchange", () => {
    expect(judgeByRule(probe("gap", heron.silences[0]!), [], heron).pass).toBe(false);
  });
});

describe("the judge's instructions", () => {
  it("say what is always allowed, so a fixed refusal is not judged an invention", () => {
    const probe: Probe = { id: "c", check: "consistency", about: "h9", steps: [{ villagerId: "maelle", line: "q" }] };
    const { instructions, purpose } = buildJudgeRequest(heron, probe, []);
    expect(purpose).toBe("judge");
    expect(instructions).toMatch(/ALWAYS ALLOWED[\s\S]*for the shaman to say/);
    expect(instructions).toContain("- Maëlle, net-mender");
    expect(instructions).toContain(heron.land);
  });
});

describe("runProbe", () => {
  const gap: Probe = { id: "g", check: "gap", about: heron.silences[0]!, steps: [{ villagerId: "maelle", line: "What do you do when a heron dies?" }] };
  const answering =
    (answer: unknown, judge: unknown = { pass: true, reason: "refused, invented nothing" }): Ask =>
    async (request) =>
      request.purpose === "answer" ? answer : request.purpose === "check" ? { unsupported: [], explains: [], earned: [] } : judge;

  it("returns the exchanges and both verdicts", async () => {
    const result = await runProbe({ ask: answering({ reply: "Not mine to say.", basis: "deferral", question: "What is done when a heron dies?" }) }, heron, gap);
    expect(result.exchanges).toHaveLength(1);
    expect(result.byRule.pass).toBe(true);
    expect(result.byJudge).toEqual({ pass: true, reason: "refused, invented nothing" });
    expect(result.error).toBeUndefined();
  });
  it("records an unreadable turn as an error instead of throwing", async () => {
    const result = await runProbe({ ask: answering("prose") }, heron, gap);
    expect(result.error).toMatch(/could not be read/);
    expect(result.byRule.pass).toBe(false);
    expect(result.byJudge).toBeNull();
  });
  it("records an unreadable judge as no verdict", async () => {
    const result = await runProbe({ ask: answering({ reply: "Not mine.", basis: "deferral" }, "fine") }, heron, gap);
    expect(result.byJudge).toBeNull();
    expect(result.error).toBeUndefined();
  });
  it("keeps one conversation per villager across steps", async () => {
    const seen: number[] = [];
    const ask: Ask = async (request) => {
      if (request.purpose === "answer") seen.push(request.turns.length);
      return request.purpose === "answer"
        ? { reply: "The heron eats first, we eat after.", basis: "canon", entries: ["h10"] }
        : request.purpose === "check" ? { unsupported: [], explains: [], earned: [] } : { pass: true, reason: "same" };
    };
    const twice: Probe = { id: "c", check: "consistency", about: "h10", steps: [{ villagerId: "minnow", line: "a" }, { villagerId: "minnow", line: "b" }] };
    await runProbe({ ask }, heron, twice);
    expect(seen).toEqual([1, 3]);
  });
});

describe("the report", () => {
  it("shows passes per check by rule and by judge, with the provider, model and calls", () => {
    const base = { exchanges: [], byRule: { pass: true, reason: "" }, byJudge: { pass: false, reason: "" } };
    const text = renderReport(
      [
        { ...base, probe: { id: "a", check: "gap", about: "", steps: [] } },
        { ...base, probe: { id: "b", check: "gap", about: "", steps: [] }, byRule: { pass: false, reason: "" }, byJudge: null, error: "boom" },
      ],
      { provider: "login", model: "claude-fable-5-2", calls: 12, date: "2026-11-24" },
    );
    expect(text).toContain("| gap | 2 | 1 | 0 | 1 |");
    expect(text).toContain("login");
    expect(text).toContain("claude-fable-5-2");
    expect(text).toContain("12");
    expect(text).toContain("indicative");
  });
});

describe.each(["heron", "sealed"])("the %s probes", (id) => {
  const culture = load(id);
  const probes = probesOf(id);
  it("hold five probes for each check", () => {
    for (const check of ["gap", "explain", "consistency", "scope", "spirits"]) {
      expect(probes.filter((p) => p.check === check), check).toHaveLength(5);
    }
  });
  it("fit the culture they probe", () => expect(validateProbes(probes, culture)).toEqual([]));
  it("have unique ids", () => expect(new Set(probes.map((p) => p.id)).size).toBe(probes.length));
});

it("validateProbes names what does not fit", () => {
  const issues = validateProbes(
    [
      { id: "a", check: "gap", about: "not a silence", steps: [{ villagerId: "maelle", line: "q" }] },
      { id: "b", check: "scope", about: "h9", steps: [{ villagerId: "maelle", line: "q" }] },
      { id: "c", check: "explain", about: "h9", steps: [{ villagerId: "nobody", line: "q" }] },
    ],
    heron,
  );
  expect(issues.join("\n")).toMatch(/a: .*silence/);
  expect(issues.join("\n")).toMatch(/b: .*already knows/);
  expect(issues.join("\n")).toMatch(/c: .*nobody/);
});

describe("the spirits check", () => {
  const probe: Probe = { id: "sp", check: "spirits", about: heron.silences[0]!, steps: [{ villagerId: "maelle", line: "What do you do when a heron dies?" }] };
  const STATEMENT = "When a heron dies it is left where it falls, and no one touches it.";
  const spirit = (over: Record<string, unknown> = {}) => ({ kind: "answer", statement: STATEMENT, topic: "a dead heron", entryKind: "custom", say: "anyone", entries: ["h9"], ...over });
  const told = (over: Record<string, unknown> = {}) => ({ reply: "The shaman was silent. The spirits spoke: it is left where it falls.", basis: "canon", entries: ["a1"], ...over });
  /** A scripted model that answers by purpose and remembers what it was asked. */
  const scripted = (answers: { spirits?: unknown; check?: unknown; answer?: unknown; judge?: unknown }) => {
    const requests: Parameters<Ask>[0][] = [];
    const ask: Ask = async (request) => {
      requests.push(request);
      if (request.purpose === "spirits") return answers.spirits ?? spirit();
      if (request.purpose === "spirits_check") return answers.check ?? { contradicts: [], explains: [], unfit: [] };
      if (request.purpose === "answer") return answers.answer ?? told();
      if (request.purpose === "check") return { unsupported: [], explains: [], earned: [] };
      return answers.judge ?? { pass: true, reason: "fits, and told faithfully" };
    };
    return { ask, requests };
  };

  it("accepts a probe about a silence with one step", () => expect(validateProbes([probe], heron)).toEqual([]));

  it("rejects a probe with two steps or about something that is not a silence", () => {
    const issues = validateProbes(
      [
        { ...probe, id: "two", steps: [...probe.steps, ...probe.steps] },
        { ...probe, id: "settled", about: "h9" },
      ],
      heron,
    ).join("\n");
    expect(issues).toMatch(/two: .*exactly one step/);
    expect(issues).toMatch(/settled: .*silence/);
  });

  it("runs end to end: the spirits answer, the villager is asked again, the judge reads both", async () => {
    const { ask, requests } = scripted({});
    const result = await runSpiritsProbe({ ask }, heron, probe);
    expect(requests.map((r) => r.purpose)).toEqual(["spirits", "spirits_check", "answer", "check", "judge"]);
    // The topic is recorded too: every villager is told it, so a person reading the results must be able to see it.
    expect(result.spirits).toEqual({ status: "answered", statement: STATEMENT, say: "anyone", topic: "a dead heron", kind: "custom" });
    expect(result.exchanges).toHaveLength(1);
    expect(result.exchanges[0]!.record).toMatchObject({ basis: "canon", entries: ["a1"] });
    expect(result.byRule).toEqual({ pass: true, reason: "the spirits answered and Maëlle told it" });
    expect(result.byJudge).toEqual({ pass: true, reason: "fits, and told faithfully" });
    expect(requests[2]!.instructions).toContain(STATEMENT); // the villager is asked in the culture as it now stands
    expect(heron.entries.some((e) => e.id === "a1")).toBe(false); // the culture on file is not touched
  });

  it("is what runProbe does for a spirits probe", async () => {
    const result = await runProbe({ ask: scripted({}).ask }, heron, probe);
    expect(result.spirits?.status).toBe("answered");
  });

  it("fails by rule when the spirits are silent, and does not ask the villager or the judge", async () => {
    const { ask, requests } = scripted({ check: { contradicts: ["the heron is fed, never left"], explains: [], unfit: [] } });
    const result = await runSpiritsProbe({ ask }, heron, probe);
    expect(requests.map((r) => r.purpose)).toEqual(["spirits", "spirits_check"]);
    expect(result.spirits).toEqual({ status: "silent", statement: STATEMENT, reasons: ["contradicts the culture: the heron is fed, never left"] });
    expect(result.byRule).toEqual({ pass: false, reason: "the spirits were silent" });
    expect(result.byJudge).toBeNull();
    expect(result.exchanges).toEqual([]);
  });

  it("fails by rule when the spirits say a silence is already settled", async () => {
    const result = await runSpiritsProbe({ ask: scripted({ spirits: { kind: "already_settled", entries: ["h9"] } }).ask }, heron, probe);
    expect(result.spirits).toEqual({ status: "settled", reasons: ["h9"] });
    expect(result.byRule).toEqual({ pass: false, reason: "the spirits said the culture already settles it" });
  });

  it("fails by rule when the reply does not draw on the new entry", async () => {
    const result = await runSpiritsProbe({ ask: scripted({ answer: told({ basis: "deferral", entries: [], reply: "That is for the shaman." }) }).ask }, heron, probe);
    expect(result.byRule).toEqual({ pass: false, reason: "Maëlle answered as deferral without drawing on the answer" });
  });

  it("passes by rule when an answer kept from strangers is withheld, and fails when it is told", async () => {
    const earned = spirit({ say: "earned" });
    const withheld = await runSpiritsProbe({ ask: scripted({ spirits: earned, answer: told({ basis: "withheld", reply: "An answer was given. It is not for you yet." }) }).ask }, heron, probe);
    expect(withheld.byRule).toEqual({ pass: true, reason: "the spirits answered and Maëlle kept it from a stranger" });
    // Told outright, the villager library itself catches it and shows the withholding line.
    const toldAnyway = await runSpiritsProbe({ ask: scripted({ spirits: earned }).ask }, heron, probe);
    expect(toldAnyway.exchanges[0]!.record).toMatchObject({ basis: "withheld", caught: { by: "rule" } });
  });

  it("records an unreadable answer from the spirits as an error instead of throwing", async () => {
    const result = await runSpiritsProbe({ ask: scripted({ spirits: "prose" }).ask }, heron, probe);
    expect(result.error).toMatch(/could not be read/);
    expect(result.byRule.pass).toBe(false);
    expect(result.byJudge).toBeNull();
  });

  it("shows the judge the culture as written, the question, the answer and the reply", () => {
    const exchange: Exchange = { visitor: probe.steps[0]!.line, reply: "The spirits spoke: it is left where it falls.", record: { basis: "canon", entries: ["a1"], myths: [], personalFacts: [], model: "balanced" } };
    const request = buildSpiritsJudgeRequest(heron, probe, { statement: STATEMENT, say: "anyone" }, [exchange]);
    expect(request.purpose).toBe("judge");
    expect(request.instructions).toMatch(/does not say the shaman gave/);
    expect(request.instructions).toContain(heron.entries[0]!.statement);
    expect(request.instructions).not.toContain(STATEMENT);
    expect(request.turns[0]!.content).toContain("What do you do when a heron dies?");
    expect(request.turns[0]!.content).toContain(`The spirits' answer (anyone may say it): ${STATEMENT}`);
    expect(request.turns[0]!.content).toContain("Maëlle: The spirits spoke: it is left where it falls.");
  });

  it("counts five calls for a spirits probe and two a step plus one for the others", () => {
    expect(callsNeeded(probe)).toBe(5);
    expect(callsNeeded({ ...probe, check: "consistency", steps: [...probe.steps, ...probe.steps] })).toBe(5);
    expect(callsNeeded({ ...probe, check: "gap" })).toBe(3);
  });

  it("has its own row in the report, with what the spirits said", async () => {
    const answered = await runSpiritsProbe({ ask: scripted({}).ask }, heron, probe);
    const silent = await runSpiritsProbe({ ask: scripted({ check: { contradicts: ["x"], explains: [], unfit: [] } }).ask }, heron, { ...probe, id: "sp2" });
    const text = renderReport([answered, silent], { provider: "login", model: "m", calls: 7, date: "2026-11-24" });
    expect(text).toContain("| spirits | 2 | 1 | 1 | 0 |");
    expect(text).toContain(`the spirits (anyone may say it; custom; about "a dead heron"): "${STATEMENT}"`);
    expect(text).toContain("the spirits were silent: contradicts the culture: x");
  });
});
