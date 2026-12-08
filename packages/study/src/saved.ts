// A study as it is saved and loaded. It is saved in parts, each small enough to be one document, and without the
// culture as written: only the answers this study was given are kept, and the culture is rebuilt from the file.
// Loading trusts nothing: every field is checked, and a part that no longer fits is left out, not fatal.
import { type Culture, CultureEntrySchema } from "@fieldwork/contracts";
import { addConsultEntry, BASES, type VillagerState } from "@fieldwork/villagers";
import { z } from "zod";
import { BOARD_KINDS, ENCOUNTERS_PER_DAY, EXCHANGES_PER_TALK, FIELD_DAYS, LINK_LABELS, type LogLine, type Notebook, type Study } from "./types";

export interface SavedStudy {
  /** Everything but the three parts below, plus `additions`: the answers given during this study, in order. */
  core: Record<string, unknown>;
  notebook: Record<string, unknown>;
  /** Each villager's conversation, by villager id. */
  talks: Record<string, unknown>;
  /** Each day's log lines, by day number. */
  logs: Record<string, unknown>;
}

const text = z.string();
const count = z.number().int().min(0);

const record = z.object({
  basis: z.enum(BASES as [string, ...string[]]),
  entries: z.array(text),
  myths: z.array(text),
  question: text.optional(),
  redirect: text.optional(),
  personalFacts: z.array(text),
  caught: z.object({ reply: text, reasons: z.array(text), by: z.enum(["rule", "model"]) }).optional(),
  model: z.enum(["quick", "balanced", "careful"]),
});
const talk = z.object({
  history: z.array(z.object({ visitor: text, reply: text, record, occasion: z.literal("return").optional() })),
  personalFacts: z.array(text),
});
const lines = z.array(
  z.object({
    id: text,
    day: z.number().int().min(1).max(FIELD_DAYS),
    kind: z.enum(["said", "reply", "watch", "look", "return", "page"]),
    about: text.optional(),
    text,
    record: record.optional(),
  }),
);
const outcome = z.union([
  z.object({ status: z.literal("answered"), entryId: text }),
  z.object({ status: z.literal("settled"), entries: z.array(text) }),
  z.object({ status: z.literal("silent"), reasons: z.array(text), discarded: text.optional() }),
]);
const core = z.object({
  schemaVersion: z.literal(1),
  cultureId: text,
  startedAt: text,
  phase: z.enum(["day", "night", "over"]),
  day: z.number().int().min(1).max(FIELD_DAYS),
  encountersLeft: z.number().int().min(0).max(ENCOUNTERS_PER_DAY),
  open: z.object({ villagerId: text, exchanges: z.number().int().min(0).max(EXCHANGES_PER_TALK) }).nullable(),
  questions: z.array(
    z.object({ id: text, day: z.number().int().min(1).max(FIELD_DAYS), villagerId: text, question: text, visitorLine: text, outcome: outcome.optional(), heard: z.boolean() }),
  ),
  additions: z.array(CultureEntrySchema),
  serial: z.object({ line: count, question: count, note: count }),
});
const notebook = z.object({
  evidence: z.array(z.object({ id: text, lineId: text, day: z.number().int(), source: text, text, note: text })),
  cards: z.array(z.object({ id: text, kind: z.enum(BOARD_KINDS), name: text, note: text, evidence: z.array(text) })),
  links: z.array(z.object({ id: text, from: text, label: z.enum(LINK_LABELS), to: text, evidence: z.array(text) })),
});

/** The study in parts, ready to be written. */
export function toSaved(study: Study): SavedStudy {
  const { culture, talks, log, notebook: pages, ...rest } = study;
  const logs: Record<string, LogLine[]> = {};
  for (const line of log) (logs[String(line.day)] ??= []).push(line);
  return {
    core: { ...rest, additions: culture.entries.filter((e) => e.origin.type === "consult") },
    notebook: pages as unknown as Record<string, unknown>,
    talks,
    logs,
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
/** The number at the end of an id such as "l12", or 0. */
const numberOf = (id: string) => Number(/(\d+)$/.exec(id)?.[1] ?? 0);

/**
 * Rebuilds a study on the culture as written. Returns null if the core cannot be used or is for another culture.
 * A damaged talk, day of the log or notebook is left out; so is anything that belongs to a villager who is gone,
 * and an answer that will no longer go into the culture.
 */
export function fromSaved(saved: { core: unknown; notebook: unknown; talks: unknown; logs: unknown }, base: Culture): Study | null {
  const parsed = core.safeParse(saved.core);
  if (!parsed.success || parsed.data.cultureId !== base.id) return null;
  const { additions, ...kept } = parsed.data;
  const here = (villagerId: string) => base.villagers.some((v) => v.id === villagerId);

  let culture = base;
  for (const entry of additions) culture = addConsultEntry(culture, entry) ?? culture;

  const questions = kept.questions
    .filter((q) => here(q.villagerId))
    .map((q) =>
      q.outcome?.status === "answered" && !culture.entries.some((e) => e.id === (q.outcome as { entryId: string }).entryId)
        ? { ...q, outcome: { status: "silent" as const, reasons: ["the answer could not be kept"] } }
        : q,
    );

  const talks: Record<string, VillagerState> = {};
  for (const [villagerId, value] of Object.entries(isRecord(saved.talks) ? saved.talks : {})) {
    const state = talk.safeParse(value);
    if (state.success && here(villagerId)) talks[villagerId] = state.data as VillagerState;
  }

  const log: LogLine[] = [];
  const days = Object.entries(isRecord(saved.logs) ? saved.logs : {}).sort(([a], [b]) => Number(a) - Number(b));
  for (const [, value] of days) {
    const day = lines.safeParse(value);
    if (day.success) log.push(...(day.data as LogLine[]));
  }

  const pages = notebook.safeParse(saved.notebook);
  let book: Notebook = { evidence: [], cards: [], links: [] };
  if (pages.success) {
    const evidence = new Set(pages.data.evidence.map((e) => e.id));
    const cards = new Set(pages.data.cards.map((c) => c.id));
    const pinned = (ids: string[]) => ids.filter((id) => evidence.has(id));
    book = {
      evidence: pages.data.evidence,
      cards: pages.data.cards.map((c) => ({ ...c, evidence: pinned(c.evidence) })),
      links: pages.data.links.filter((l) => cards.has(l.from) && cards.has(l.to)).map((l) => ({ ...l, evidence: pinned(l.evidence) })),
    };
  }

  // No id may ever be used twice, even if the counts that were saved are behind what was found.
  const most = (ids: string[]) => Math.max(0, ...ids.map(numberOf));
  const serial = {
    line: Math.max(kept.serial.line, most(log.map((l) => l.id))),
    question: Math.max(kept.serial.question, most(kept.questions.map((q) => q.id))),
    note: Math.max(kept.serial.note, most([...book.evidence, ...book.cards, ...book.links].map((item) => item.id))),
  };

  return {
    ...kept,
    open: kept.open && here(kept.open.villagerId) ? kept.open : null,
    culture,
    questions,
    talks,
    log,
    notebook: book,
    serial,
  } as Study;
}
