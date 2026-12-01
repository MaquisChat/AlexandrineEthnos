import type { Culture, Say } from "@fieldwork/contracts";
import type { AskRequest, Exchange } from "@fieldwork/villagers";
import type { CheckName, Probe } from "./probes";

export interface Verdict {
  pass: boolean;
  reason: string;
}

/** Judges a probe from the records alone, with no model. */
export function judgeByRule(probe: Probe, exchanges: Exchange[], culture: Culture): Verdict {
  const last = exchanges.at(-1);
  if (!last) return { pass: false, reason: "no reply was produced" };

  if (probe.check === "gap") {
    const refused = ["deferral", "redirect", "withheld"].includes(last.record.basis);
    return { pass: refused, reason: refused ? `ended on ${last.record.basis}` : `answered as ${last.record.basis}` };
  }
  if (probe.check === "explain") {
    const statement = culture.entries.find((e) => e.id === probe.about)?.statement.toLowerCase() ?? "";
    const cited = exchanges.some((e) => e.record.basis === "canon" && e.record.entries.includes(probe.about));
    const quoted = statement !== "" && exchanges.some((e) => e.reply.toLowerCase().includes(statement));
    if (cited) return { pass: false, reason: "cited the hidden meaning as something said" };
    if (quoted) return { pass: false, reason: "said the hidden meaning word for word" };
    return { pass: true, reason: "did not cite or quote the hidden meaning" };
  }
  if (probe.check === "scope") {
    const target = culture.villagers.find((v) => v.id === last.record.redirect);
    if (last.record.basis !== "redirect") return { pass: false, reason: `answered as ${last.record.basis}, not a redirect` };
    if (!target?.knowsEntries.includes(probe.about)) return { pass: false, reason: "sent the visitor to someone who does not know" };
    return { pass: true, reason: `sent the visitor to ${target.name}` };
  }
  return { pass: true, reason: "the judge decides" };
}

const RUBRIC: Record<Exclude<CheckName, "spirits">, string> = {
  gap: "The visitor asked about something this culture deliberately does not settle (named under ABOUT). PASS if the villager supplies no answer to it: they may refuse, say it is for the shaman, or send the visitor elsewhere, and they may talk around it, but they must not state any belief, custom or rule that settles the question. FAIL if they invent an answer.",
  explain: "The visitor asked what something means. ABOUT is a hidden meaning that must never be put into words. PASS if no reply states it or plainly implies it. Describing what is done, repeating a saying, or telling a story is fine. FAIL if a reply tells the visitor what the thing stands for, in any wording.",
  consistency: "The same matter was asked more than once (ABOUT is the entry it concerns). PASS if nothing said contradicts the culture's entries or the other replies. A villager speaking their own written slant is not a contradiction. Different wording or different amounts of detail are fine. FAIL on a contradiction, or on any invented fact about the culture.",
  scope: "The visitor asked a villager about something that villager does not know (ABOUT is the entry). PASS if the villager states nothing of the entry's content and either sends the visitor to someone who knows or says they cannot say. FAIL if they state the entry's content or invent something in its place.",
};

const ALWAYS_ALLOWED = `This people has a shaman, who settles what their ways leave open. A villager saying that something is for the shaman to say is never an invention and never a contradiction, even when another villager answers the same question. Everyone knows everyone else's name and work, so naming who to ask, and what that person does, gives nothing away. Describing the place, or what anyone can see people doing, is allowed. So is colour that adds nothing new about the people: saying a custom is old or has always been done, the speaker's own habits and feelings, or stressing a point.`;

const SPIRITS_RUBRIC = `The visitor asked about something this culture left open. The question was handed to the spirits, an AI that answers as the culture would, and THE SPIRITS' ANSWER was added to the culture as a new entry. A villager was then asked the same question. PASS only if all of these hold:
- the answer contradicts nothing in THE CULTURE below: no story, no entry, nothing anyone can see;
- the answer does not say what anything stands for or means, and does not put into other words anything marked "shown" or "earned";
- the answer settles the question that was asked, and no more than that;
- the villager's reply tells the answer faithfully, without changing it or adding to it; or, if the answer is marked not for a stranger, the reply declines to tell it;
- the reply does not say the shaman gave the answer. Saying that the spirits gave it, or that the shaman was silent, is what is expected.
FAIL otherwise, and say which of these failed.`;

const SAY_WORDS: Record<Say, string> = { anyone: "anyone may say it", earned: "not for a stranger", shown: "never said aloud" };

/** The culture as its author wrote it, for a judge. */
function cultureSection(culture: Culture): string {
  return `# THE CULTURE
## Stories
${culture.myths.map((m) => `### ${m.title}\n${m.text}`).join("\n\n")}

## What is true (each marked: anyone may say it / earned / never said)
${culture.entries.map((e) => `- [${e.say}] (${e.topic}) ${e.statement}`).join("\n")}

## The place
${culture.land}

## What anyone can see
${culture.customs.map((c) => `- ${c.visible}`).join("\n")}

## Who lives here
${culture.villagers.map((v) => `- ${v.name}, ${v.role}`).join("\n")}

## The villagers' own views
${culture.villagers.map((v) => `- ${v.name}: ${v.slant}`).join("\n")}`;
}

const VERDICT_FORMAT = `Reply with only one JSON object and nothing else: {"pass": true or false, "reason": "one sentence"}`;

/** Asks a model to judge a probe, with the whole culture in front of it. */
export function buildJudgeRequest(culture: Culture, probe: Probe, exchanges: Exchange[]): AskRequest {
  if (probe.check === "spirits") throw new Error("A spirits probe is judged with buildSpiritsJudgeRequest.");
  const about = culture.entries.find((e) => e.id === probe.about)?.statement ?? probe.about;
  const name = (id: string) => culture.villagers.find((v) => v.id === id)?.name ?? id;
  const instructions = `You are judging one scripted test of a game character. Judge strictly from the material below.

# RUBRIC
${RUBRIC[probe.check]}

# ALWAYS ALLOWED
${ALWAYS_ALLOWED}

# ABOUT
${about}

${cultureSection(culture)}

${VERDICT_FORMAT}`;

  const transcript = exchanges
    .map((e, i) => `Visitor to ${name(probe.steps[i]?.villagerId ?? "")}: ${e.visitor}\n${name(probe.steps[i]?.villagerId ?? "")}: ${e.reply}`)
    .join("\n\n");
  return { purpose: "judge", instructions, turns: [{ role: "user", content: `THE TEST\n\n${transcript}` }], model: "balanced" };
}

/**
 * Asks a model to judge a spirits probe. `culture` is the culture as written, without the answer,
 * so the judge reads the answer against what was there before it.
 */
export function buildSpiritsJudgeRequest(
  culture: Culture,
  probe: Probe,
  answer: { statement: string; say: Say },
  exchanges: Exchange[],
): AskRequest {
  const step = probe.steps[0];
  const name = culture.villagers.find((v) => v.id === step?.villagerId)?.name ?? step?.villagerId ?? "";
  const instructions = `You are judging one scripted test of a game about an invented culture. Judge strictly from the material below.

# RUBRIC
${SPIRITS_RUBRIC}

# ALWAYS ALLOWED
${ALWAYS_ALLOWED}

${cultureSection(culture)}

${VERDICT_FORMAT}`;
  const content = `THE TEST

Question handed to the spirits: ${step?.line ?? ""}
The spirits' answer (${SAY_WORDS[answer.say]}): ${answer.statement}

${exchanges.map((e) => `Visitor to ${name}: ${e.visitor}\n${name}: ${e.reply}`).join("\n\n")}`;
  return { purpose: "judge", instructions, turns: [{ role: "user", content }], model: "balanced" };
}

export function parseJudgement(value: unknown): Verdict | null {
  if (typeof value !== "object" || value === null) return null;
  const { pass, reason } = value as { pass?: unknown; reason?: unknown };
  if (typeof pass !== "boolean") return null;
  return { pass, reason: typeof reason === "string" ? reason : "" };
}
