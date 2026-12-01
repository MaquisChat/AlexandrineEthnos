// What became of each question a villager refused to invent an answer to, as the trial page saves it.
import type { Culture, CultureEntry } from "@fieldwork/contracts";
import { addConsultEntry } from "@fieldwork/villagers";
import { fingerprint } from "./ids";

/** What was decided about a question. "withdrawn" means an answer was taken out of the culture again. */
export type Outcome =
  | { status: "answered"; by: "shaman" | "spirits"; entry: CultureEntry }
  | { status: "settled"; entries: string[] }
  | { status: "silent"; reasons: string[]; discarded?: string }
  | { status: "withdrawn" };

/**
 * One question from one villager, what was last decided about it, and everything decided before that.
 * Nothing is thrown away: a silence that was asked again and an answer that was withdrawn stay in `past`,
 * oldest first, so they can be read back.
 */
export interface ConsultRecord {
  cultureId: string;
  villagerId: string;
  /** The question as it would be put to the shaman. */
  question: string;
  at: string;
  outcome: Outcome;
  past?: { at: string; outcome: Outcome }[];
}

export type Which = Pick<ConsultRecord, "cultureId" | "villagerId" | "question">;

const plain = (id: string) => id.replace(/[^A-Za-z0-9_]/g, "_");

/** Stable for one question from one villager, and safe as a database document id. */
export function consultId(of: Which): string {
  return `${plain(of.cultureId)}__${plain(of.villagerId)}__${fingerprint(of.question)}`;
}

export function findConsult(consults: ConsultRecord[], of: Which): ConsultRecord | undefined {
  return consults.find((c) => c.cultureId === of.cultureId && c.villagerId === of.villagerId && c.question === of.question);
}

/** The base culture plus every saved answer for it, oldest first. An answer that no longer fits is left out. */
export function withAdditions(base: Culture, consults: ConsultRecord[]): Culture {
  const answers = consults
    .filter((c) => c.cultureId === base.id && c.outcome.status === "answered")
    .sort((x, y) => x.at.localeCompare(y.at));
  let culture = base;
  for (const record of answers) {
    if (record.outcome.status !== "answered") continue;
    culture = addConsultEntry(culture, record.outcome.entry) ?? culture;
  }
  return culture;
}

/** The record after a new outcome. The outcome it replaces moves to `past`; the earlier record is not changed. */
export function nextRecord(previous: ConsultRecord | undefined, which: Which, outcome: Outcome, at: string): ConsultRecord {
  const past = previous ? [...(previous.past ?? []), { at: previous.at, outcome: previous.outcome }] : [];
  return { cultureId: which.cultureId, villagerId: which.villagerId, question: which.question, at, outcome, past };
}

/** How many answers a question has been given so far, withdrawn ones included. */
export function answersGiven(record: ConsultRecord | undefined): number {
  if (!record) return 0;
  return [...(record.past ?? []).map((p) => p.outcome), record.outcome].filter((o) => o.status === "answered").length;
}

/**
 * What a saved outcome means now, in the culture as it stands. Undefined means the question is open:
 * nothing was decided, an answer was withdrawn, a saved answer is not in the culture (it could not be added),
 * or everything that was said to settle the question is gone.
 */
export function standing(record: ConsultRecord | undefined, culture: Culture): Exclude<Outcome, { status: "withdrawn" }> | undefined {
  const outcome = record?.outcome;
  if (!outcome || outcome.status === "withdrawn") return undefined;
  if (outcome.status === "answered") {
    const added = culture.entries.find((e) => e.id === outcome.entry.id);
    return added && added.statement === outcome.entry.statement && added.origin.type === "consult" ? outcome : undefined;
  }
  if (outcome.status === "settled") return outcome.entries.some((id) => culture.entries.some((e) => e.id === id)) ? outcome : undefined;
  return outcome;
}
