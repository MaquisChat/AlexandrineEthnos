// The rules of fieldwork: days, encounters, questions carried to the shaman, nights and mornings.
// Every function takes a study and returns a new one, leaving the one it was given untouched. A function that
// asks a model either returns the new study or rejects, in which case nothing has changed and nothing was spent.
import type { Culture } from "@fieldwork/contracts";
import { type Ask, askSpirits, emptyState, type ModelClass, type TurnRecord, villagerReturn, type VillagerState, villagerTurn } from "@fieldwork/villagers";
import {
  type CarriedQuestion,
  ENCOUNTERS_PER_DAY,
  EXCHANGES_PER_TALK,
  FIELD_DAYS,
  type LogKind,
  type QuestionOutcome,
  QUESTIONS_PER_DAY,
  type Study,
  type StudyRule,
  StudyRuleError,
  TALK_MEMORY,
} from "./types";

const refuse = (rule: StudyRule): never => {
  throw new StudyRuleError(rule);
};
const byDay = (study: Study) => (study.phase === "day" ? study : refuse("not_by_day"));
const named = (study: Study, villagerId: string) => study.culture.villagers.find((v) => v.id === villagerId)?.name ?? villagerId;
/** "A", "A or B", "A, B or C". */
const anyOf = (names: string[]) => (names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`);

/** Adds a line to the log. */
function logged(study: Study, kind: LogKind, text: string, about?: string, record?: TurnRecord): Study {
  const number = study.serial.line + 1;
  const line = { id: `l${number}`, day: study.day, kind, ...(about === undefined ? {} : { about }), text, ...(record === undefined ? {} : { record }) };
  return { ...study, log: [...study.log, line], serial: { ...study.serial, line: number } };
}

/** A conversation as the study keeps it: the most recent exchanges, and everything the villager has said of their own life. */
const remembered = (state: VillagerState): VillagerState => ({ history: state.history.slice(-TALK_MEMORY), personalFacts: state.personalFacts });

/** A new study of a culture, on the morning of the first day. */
export function beginStudy(culture: Culture, now: string): Study {
  const study: Study = {
    schemaVersion: 1,
    cultureId: culture.id,
    startedAt: now,
    culture,
    phase: "day",
    day: 1,
    encountersLeft: ENCOUNTERS_PER_DAY,
    open: null,
    talks: {},
    questions: [],
    log: [],
    notebook: { evidence: [], cards: [], links: [] },
    serial: { line: 0, question: 0, note: 0 },
  };
  return logged(study, "page", "Day 1.");
}

/** Sits down with a villager. It costs nothing until something is said. */
export function openTalk(study: Study, villagerId: string): Study {
  byDay(study);
  if (!study.culture.villagers.some((v) => v.id === villagerId)) refuse("no_such_villager");
  if (study.open) refuse("an_encounter_is_open");
  if (study.encountersLeft <= 0) refuse("no_encounters_left");
  return { ...study, open: { villagerId, exchanges: 0 } };
}

export function leaveTalk(study: Study): Study {
  if (!study.open) refuse("no_talk_is_open");
  return { ...study, open: null };
}

/** Says one line in the open talk and hears the reply. The first line of a talk takes one of the day's encounters. */
export async function say(deps: { ask: Ask }, study: Study, line: string, model: ModelClass): Promise<Study> {
  byDay(study);
  const open = study.open ?? refuse("no_talk_is_open");
  const text = line.trim();
  if (text === "") refuse("nothing_to_say");
  if (open.exchanges >= EXCHANGES_PER_TALK) refuse("the_talk_has_run_its_length");
  if (open.exchanges === 0 && study.encountersLeft <= 0) refuse("no_encounters_left");

  const { villagerId } = open;
  const turn = await villagerTurn(deps, {
    culture: study.culture,
    villagerId,
    state: study.talks[villagerId] ?? emptyState(),
    line: text,
    model,
  });

  let next: Study = {
    ...study,
    encountersLeft: open.exchanges === 0 ? study.encountersLeft - 1 : study.encountersLeft,
    open: { villagerId, exchanges: open.exchanges + 1 },
    talks: { ...study.talks, [villagerId]: remembered(turn.state) },
  };
  next = logged(next, "said", text, villagerId);
  next = logged(next, "reply", turn.exchange.reply, villagerId, turn.exchange.record);

  if (turn.exchange.record.basis === "deferral") {
    const question = turn.exchange.record.question ?? text;
    const already = next.questions.some((q) => q.villagerId === villagerId && q.question === question);
    if (!already) {
      if (next.questions.filter((q) => q.day === next.day).length < QUESTIONS_PER_DAY) {
        const number = next.serial.question + 1;
        const carried: CarriedQuestion = { id: `q${number}`, day: next.day, villagerId, question, visitorLine: text, heard: false };
        next = { ...next, questions: [...next.questions, carried], serial: { ...next.serial, question: number } };
        next = logged(next, "page", `${named(next, villagerId)} will carry this to the shaman.`);
      } else {
        next = logged(next, "page", "No more questions can be carried to the shaman today.");
      }
    }
  }

  if (next.open && next.open.exchanges >= EXCHANGES_PER_TALK) {
    next = logged({ ...next, open: null }, "page", "The talk has run its length.");
  }
  return next;
}

/** Stays to watch a custom. It takes one of the day's encounters and shows the author's own passage. */
export function watch(study: Study, customId: string): Study {
  byDay(study);
  const custom = study.culture.customs.find((c) => c.id === customId) ?? refuse("no_such_custom");
  if (study.open) refuse("an_encounter_is_open");
  if (study.encountersLeft <= 0) refuse("no_encounters_left");
  return logged({ ...study, encountersLeft: study.encountersLeft - 1 }, "watch", custom.narration, customId);
}

/** Looks at a thing or a place. Free, and logged once a day for each thing. */
export function look(study: Study, sightId: string): Study {
  byDay(study);
  const sight = study.culture.sights.find((s) => s.id === sightId) ?? refuse("no_such_sight");
  if (study.log.some((line) => line.kind === "look" && line.about === sightId && line.day === study.day)) return study;
  return logged(study, "look", sight.description, sightId);
}

const unsettled = (study: Study) => study.questions.filter((q) => q.day === study.day && q.outcome === undefined);

/** How many of today's carried questions are still to be handed to the spirits. */
export function nightLeft(study: Study): number {
  return unsettled(study).length;
}

/** The next morning, or the end of the fieldwork after the last day. */
function dawn(study: Study): Study {
  if (study.day >= FIELD_DAYS) return logged({ ...study, phase: "over" }, "page", "The fieldwork is over.");
  const next: Study = { ...study, phase: "day", day: study.day + 1, encountersLeft: ENCOUNTERS_PER_DAY, open: null };
  return logged(next, "page", `Day ${next.day}.`);
}

/** Ends the day. If it carried questions, night falls and they wait for the spirits; otherwise the next day dawns at once. */
export function endDay(study: Study): Study {
  byDay(study);
  const ended = logged({ ...study, open: null }, "page", "The day ends.");
  return unsettled(ended).length === 0 ? dawn(ended) : { ...ended, phase: "night" };
}

/**
 * Hands the oldest of today's unanswered questions to the spirits. A checked answer joins this study's culture.
 * After the last one, the next day dawns. If the spirits cannot be reached this rejects and the night stays as it
 * was, so it can be carried on from and nothing is asked twice.
 */
export async function settleNext(deps: { ask: Ask }, study: Study, model: ModelClass): Promise<Study> {
  if (study.phase !== "night") refuse("not_at_night");
  const question = unsettled(study)[0];
  if (!question) return dawn(study);

  const result = await askSpirits(deps, {
    culture: study.culture,
    consult: { villagerId: question.villagerId, question: question.question, visitorLine: question.visitorLine },
    // What the spirits say is kept for the whole study, so they are never asked on the quickest setting.
    model: model === "quick" ? "balanced" : model,
  });
  const outcome: QuestionOutcome =
    result.status === "answered"
      ? { status: "answered", entryId: result.entry.id }
      : result.status === "settled"
        ? { status: "settled", entries: result.entries }
        : { status: "silent", reasons: result.reasons, ...(result.discarded === undefined ? {} : { discarded: result.discarded }) };

  const next: Study = {
    ...study,
    culture: result.status === "answered" ? result.culture : study.culture,
    questions: study.questions.map((q) => (q.id === question.id ? { ...q, outcome } : q)),
  };
  return unsettled(next).length === 0 ? dawn(next) : next;
}

/** The villagers who went to ask and have come back, but have not yet been heard. */
export function returnsWaiting(study: Study): CarriedQuestion[] {
  return study.questions.filter((q) => q.outcome !== undefined && !q.heard);
}

/**
 * Hears one villager who has come back. It takes no encounter. If the spirits answered, the villager tells it in
 * a checked reply; if that reply is caught, nothing is shown, `told` is false and the study is the one passed in,
 * so it can be asked for again. A silence, or an answer the culture already holds, is told in the page's own
 * words with no model.
 */
export async function hearReturn(deps: { ask: Ask }, study: Study, questionId: string, model: ModelClass): Promise<{ study: Study; told: boolean }> {
  if (study.phase === "night") refuse("not_by_day");
  const question = study.questions.find((q) => q.id === questionId) ?? refuse("no_such_question");
  const outcome = question.outcome;
  if (outcome === undefined || question.heard) return refuse("nothing_to_hear");

  const name = named(study, question.villagerId);
  const heard = (s: Study): Study => ({ ...s, questions: s.questions.map((q) => (q.id === questionId ? { ...q, heard: true } : q)) });

  if (outcome.status === "silent") {
    return { study: logged(heard(study), "page", `${name} went to ask. Neither the shaman nor the spirits gave an answer.`), told: true };
  }
  if (outcome.status === "settled") {
    // Who can be asked instead: everyone who knows one of those entries that may be put into words.
    const sayable = study.culture.entries.filter((e) => outcome.entries.includes(e.id) && e.say !== "shown").map((e) => e.id);
    const names = study.culture.villagers.filter((v) => v.knowsEntries.some((id) => sayable.includes(id))).map((v) => v.name);
    const who = names.length > 0 ? `Ask ${anyOf(names)}.` : "It is not something that is said aloud.";
    return { study: logged(heard(study), "page", `${name} went to ask and was told this is already known here. ${who}`), told: true };
  }

  const back = await villagerReturn(deps, {
    culture: study.culture,
    villagerId: question.villagerId,
    state: study.talks[question.villagerId] ?? emptyState(),
    entryId: outcome.entryId,
    model,
  });
  if (!back.told) return { study, told: false };
  const next: Study = { ...heard(study), talks: { ...study.talks, [question.villagerId]: remembered(back.state) } };
  return { study: logged(next, "return", back.exchange.reply, question.villagerId, back.exchange.record), told: true };
}
