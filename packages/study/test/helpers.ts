import { readFileSync } from "node:fs";
import { type Culture, parseCulture } from "@fieldwork/contracts";
import type { Ask, AskRequest } from "@fieldwork/villagers";
import { beginStudy, type Study } from "../src";

export const culture: Culture = parseCulture(JSON.parse(readFileSync("packages/contracts/test/fixtures/valid.culture.json", "utf8")));
export const NOW = "2026-12-08T09:00:00Z";
export const begin = (): Study => beginStudy(culture, NOW);

/** A reply drawn from something both villagers of the test culture know. */
export const reply = (over: Record<string, unknown> = {}) => ({
  reply: "The first fish goes to the heron. Then we eat.",
  basis: "canon",
  entries: ["e2"],
  myths: [],
  question: null,
  redirect: null,
  personalFacts: [],
  ...over,
});
export const refusal = (question = "What is done when a heron dies?", over: Record<string, unknown> = {}) =>
  reply({ reply: "That is for the shaman to say. I will ask.", basis: "deferral", entries: [], question, ...over });
export const STATEMENT = "When a heron dies it is left where it falls, and no one touches it.";
export const spirit = (over: Record<string, unknown> = {}) => ({ kind: "answer", statement: STATEMENT, topic: "a dead heron", entryKind: "custom", say: "anyone", entries: ["e2"], ...over });
export const telling = (entryId = "a1", over: Record<string, unknown> = {}) =>
  reply({ reply: "The shaman was silent. The spirits spoke: it is left where it falls.", entries: [entryId], ...over });

const CLEAN = { unsupported: [], explains: [], earned: [] };
const SPIRIT_CLEAN = { contradicts: [], explains: [], unfit: [] };

/** A stand-in for a model. It answers in order by purpose, remembers every request, and can be made to fail once. */
export function model(script: { answers?: unknown[]; verdicts?: unknown[]; spirits?: unknown[]; spiritVerdicts?: unknown[] } = {}) {
  const requests: AskRequest[] = [];
  const answers = [...(script.answers ?? [])];
  const verdicts = [...(script.verdicts ?? [])];
  const spirits = [...(script.spirits ?? [])];
  const spiritVerdicts = [...(script.spiritVerdicts ?? [])];
  let failure: Error | null = null;
  const take = (queue: unknown[], what: string) => {
    if (queue.length === 0) throw new Error(`the script has no more ${what}`);
    return queue.shift();
  };
  const ask: Ask = async (request) => {
    requests.push(request);
    if (failure) {
      const error = failure;
      failure = null;
      throw error;
    }
    if (request.purpose === "answer") return take(answers, "answers");
    if (request.purpose === "check") return verdicts.length > 0 ? verdicts.shift() : CLEAN;
    if (request.purpose === "spirits") return take(spirits, "spirit answers");
    if (request.purpose === "spirits_check") return spiritVerdicts.length > 0 ? spiritVerdicts.shift() : SPIRIT_CLEAN;
    throw new Error(`unexpected purpose ${request.purpose}`);
  };
  return {
    ask,
    requests,
    /** The next request, whatever it is, is refused. */
    failOnce: (error: Error = new Error("offline")) => void (failure = error),
    purposes: () => requests.map((r) => r.purpose),
  };
}

/** Freezes a value all the way down, so a function that changes what it was given throws. */
export function frozen<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) frozen(inner);
  }
  return value;
}
