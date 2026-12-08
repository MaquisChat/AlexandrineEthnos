// A study: one anthropologist's fieldwork in one culture. Everything here is plain data, so it can be saved,
// sent, and later held by the service unchanged.
import type { Culture } from "@fieldwork/contracts";
import type { TurnRecord, VillagerState } from "@fieldwork/villagers";

export const FIELD_DAYS = 5;
export const ENCOUNTERS_PER_DAY = 3;
export const EXCHANGES_PER_TALK = 12;
/** How many new questions a day may carry to the shaman. */
export const QUESTIONS_PER_DAY = 3;
/**
 * How many exchanges of a villager's conversation are kept: twice what is replayed to the model. The words of
 * every exchange, and the hidden record of every reply, stay in the log, so nothing is lost by this.
 */
export const TALK_MEMORY = 24;
export const NAME_LENGTH = 60;
export const NOTE_LENGTH = 400;
/** The notebook's limits, which keep it small enough to be saved as one document. */
export const MOST_EVIDENCE = 60;
export const MOST_CARDS = 60;
export const MOST_LINKS = 120;

/**
 * "said": the visitor's line. "reply": a villager's reply. "watch": a custom watched. "look": a thing looked at.
 * "return": a villager back with an answer. "page": the game's own line, never a villager's and never a model's.
 */
export type LogKind = "said" | "reply" | "watch" | "look" | "return" | "page";

export interface LogLine {
  id: string;
  day: number;
  kind: LogKind;
  /** A villager, custom or sight id. Absent for the page's own lines. */
  about?: string;
  text: string;
  /** For a reply or a return: what it was based on. Hidden from the visitor for as long as the study lasts. */
  record?: TurnRecord;
}

export type QuestionOutcome =
  /** The spirits answered, and the answer is the entry with this id in the study's culture. */
  | { status: "answered"; entryId: string }
  | { status: "settled"; entries: string[] }
  | { status: "silent"; reasons: string[]; discarded?: string };

/** A question a villager would not answer, carried to the shaman. */
export interface CarriedQuestion {
  id: string;
  /** The day it was raised. */
  day: number;
  villagerId: string;
  /** The question as it would be put to the shaman. */
  question: string;
  /** What the visitor actually said. */
  visitorLine: string;
  /** Unset until the night it is handed to the spirits. */
  outcome?: QuestionOutcome;
  /** The villager has come back and been heard. */
  heard: boolean;
}

/** A passage clipped from the log. It carries its own copy of the words. */
export interface EvidenceCard {
  id: string;
  lineId: string;
  day: number;
  /** Where it came from, in words: "Maëlle, day 2". */
  source: string;
  text: string;
  note: string;
}

export const BOARD_KINDS = ["thing", "person", "act"] as const;
export type BoardKind = (typeof BOARD_KINDS)[number];
export const LINK_LABELS = ["stands for", "opposed to", "goes with", "turns into"] as const;
export type LinkLabel = (typeof LINK_LABELS)[number];

export interface BoardCard {
  id: string;
  kind: BoardKind;
  name: string;
  note: string;
  /** Ids of evidence pinned to this card. */
  evidence: string[];
}

export interface BoardLink {
  id: string;
  from: string;
  label: LinkLabel;
  to: string;
  evidence: string[];
}

export interface Notebook {
  evidence: EvidenceCard[];
  cards: BoardCard[];
  links: BoardLink[];
}

export interface Study {
  schemaVersion: 1;
  cultureId: string;
  startedAt: string;
  /** The study's own copy of the culture: as written, plus the answers given during this study. */
  culture: Culture;
  /** "night": the day has ended and its questions are with the spirits. "over": the fieldwork is done. */
  phase: "day" | "night" | "over";
  /** 1 to FIELD_DAYS. It stays at the last day once the fieldwork is over. */
  day: number;
  encountersLeft: number;
  /** The talk in progress. It has cost an encounter once `exchanges` is above zero. */
  open: { villagerId: string; exchanges: number } | null;
  /** Each villager's whole conversation with the visitor, by villager id. */
  talks: Record<string, VillagerState>;
  questions: CarriedQuestion[];
  log: LogLine[];
  notebook: Notebook;
  /** How many log lines, questions and notebook items there have ever been. The next id comes from these, so none is used twice. */
  serial: { line: number; question: number; note: number };
}

export type StudyRule =
  | "not_by_day"
  | "not_at_night"
  | "no_encounters_left"
  | "an_encounter_is_open"
  | "no_talk_is_open"
  | "the_talk_has_run_its_length"
  | "nothing_to_say"
  | "no_such_villager"
  | "no_such_custom"
  | "no_such_sight"
  | "no_such_question"
  | "nothing_to_hear"
  | "no_such_line"
  | "not_something_to_clip"
  | "already_clipped"
  | "no_such_evidence"
  | "no_such_card"
  | "no_such_link"
  | "needs_a_name"
  | "too_long"
  | "a_card_cannot_link_to_itself"
  | "already_linked"
  | "already_pinned"
  | "the_notebook_is_full";

const RULE_WORDS: Record<StudyRule, string> = {
  not_by_day: "That can only be done by day.",
  not_at_night: "That can only be done at night.",
  no_encounters_left: "There are no encounters left today.",
  an_encounter_is_open: "A talk is already under way.",
  no_talk_is_open: "No talk is under way.",
  the_talk_has_run_its_length: "The talk has run its length.",
  nothing_to_say: "There is nothing to say.",
  no_such_villager: "There is no such person here.",
  no_such_custom: "There is no such custom to watch.",
  no_such_sight: "There is no such thing to look at.",
  no_such_question: "No such question was carried.",
  nothing_to_hear: "There is nothing to hear yet.",
  no_such_line: "There is no such line in the log.",
  not_something_to_clip: "Only what was said to you or seen can be clipped.",
  already_clipped: "That passage is already in the evidence.",
  no_such_evidence: "There is no such evidence.",
  no_such_card: "There is no such card.",
  no_such_link: "There is no such link.",
  needs_a_name: "It needs a name.",
  too_long: "That is too long.",
  a_card_cannot_link_to_itself: "A card cannot be linked to itself.",
  already_linked: "Those two cards are already linked that way.",
  already_pinned: "That evidence is already pinned there.",
  the_notebook_is_full: "The notebook is full. Throw something away first.",
};

/** The intention is not allowed by the rules. The study is unchanged. */
export class StudyRuleError extends Error {
  readonly rule: StudyRule;
  constructor(rule: StudyRule) {
    super(RULE_WORDS[rule]);
    this.name = "StudyRuleError";
    this.rule = rule;
  }
}
