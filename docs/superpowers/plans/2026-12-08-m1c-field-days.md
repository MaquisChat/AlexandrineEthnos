# M1c Field Days Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The owner can play five field days alone against a culture kept by the spirits: talk, watch and look by day, questions answered at night, villagers back with answers in the morning, and a notebook of log, evidence and a symbol board.

**Architecture:** A new pure package, `@fieldwork/study`, holds a study's state and every rule as functions from a state and an intention to a new state; it needs only "ask a model". The villager library gains the morning return. The culture format gains what a watcher sees and things to look at. The trial page gains a second heading, "Field study", which calls the study library, saves what it returns in a new `studies` collection, and draws it.

**Tech Stack:** as M1b: TypeScript 6, zod 4, Vitest, React, Vite single-file build, Playwright 1.63.0, the gateway's fake and login providers, the claude.ai page runtime (`sample`, `db`).

**Spec:** `docs/superpowers/specs/2026-12-08-m1c-field-days-design.md`. Parents: `docs/superpowers/specs/2026-11-23-fieldwork-game-design.md` section 5.2; the M1a and M1b designs.

## Global Constraints

- English only; both cultures are invented; no API key and no server.
- `@fieldwork/study` depends only on `@fieldwork/contracts`, `@fieldwork/villagers` and zod. `apps/client` depends on none of the three AI-facing packages.
- Every rule lives in `@fieldwork/study`: five field days, three encounters a day, twelve exchanges a talk, three carried questions a day. The page calls it and draws the result; it never changes those counts itself.
- A function that calls a model either returns a new study or rejects and changes nothing. No model call is retried automatically.
- A study starts from the culture as written and keeps its own answers. It never reads or writes the bench's `consults`.
- During a study the page shows no entry text, no check result, no reason for a silence and no discarded text, for either culture.
- The words of a watched custom and of a thing looked at are the author's. No model narrates.
- One saved document stays under 256 KiB: a study is saved as a core document, one document per villager talked to, and one per day of the log.
- Model output is set as text, never as HTML.
- Calls through the login provider stop at 600 in total; 570 are used.
- Everything in `CLAUDE.md` still applies. Test snippets omit imports and give paths from the repository root.

## Review Focus

1. Claude cannot be reached, or returns something unreadable, in the middle of a talk, a night or a morning return: the study is exactly as it was, the encounter is not spent, the page says what happened, and the same step can be tried again by hand. (Tasks 3, 5)
2. The page is closed during the night, between two questions: on return the night resumes with the questions not yet answered, and none is asked twice. (Tasks 3, 5)
3. A saved study no longer fits (a damaged part, a villager or custom that is gone, a log day missing): the page loads, keeps what it can read, and never shows a blank screen. (Tasks 4, 5)
4. The owner tries to do what the rules forbid by pressing quickly or in an odd order (a fourth encounter, a thirteenth line, talking at night, ending a day twice): the library refuses each one and nothing changes. (Tasks 3, 5)
5. A very long study: the core document, a talk and a day's log each stay well under the size a saved document may have. (Task 4)

---

### Task 1: What a visitor sees: watching and looking

**Files:**
- Modify: `packages/contracts/src/culture.ts`, `packages/contracts/schemas/culture.schema.json` (generated), `packages/contracts/test/fixtures/valid.culture.json`, `content/cultures/heron.culture.json`, `content/cultures/sealed.culture.json`
- Test: `packages/contracts/test/culture.test.ts`, `test/cultures.test.ts`

**Interfaces:**
- Produces, from `@fieldwork/contracts`:

```ts
export interface CultureCustom { id: string; name: string; visible: string;
  /** What a visitor who stays to watch sees, told at length. It says nothing of what the custom means. */
  narration: string; reasons: string[] }
/** A thing or place a visitor can look at. */
export interface CultureSight { id: string; name: string; description: string }
export interface Culture { /* as before, plus */ sights: CultureSight[] }
```

Both fields are required. Sight ids are unique.

- [ ] **Step 1: Write the failing tests.**
  - `packages/contracts/test/culture.test.ts`: `rejects a custom with nothing for a watcher to see`; `rejects a culture with no list of things to look at`; `rejects duplicate sight ids`; the fixture, given both, still parses.
  - `test/cultures.test.ts`, for each culture: `gives every custom a passage of 60 to 140 words for a watcher`; `has four to six things to look at, each described in at most 60 words`; `never has a watched passage or a description say a guarded statement word for word`; `never has a watched passage or a description use the words "stands for" or "means"`.
- [ ] **Step 2: Run** `pnpm vitest run packages/contracts test/cultures.test.ts`. Expected: the new tests fail.
- [ ] **Step 3: Implement** the format, run `pnpm schemas`, and write the content: five passages and five things per culture. Each passage tells at length exactly what the custom's `visible` line says, with the time of day, the pace and the quiet, and adds no rule, person or event. Each description stays within the land, the `visible` lines and the entries anyone may say.
- [ ] **Step 4: Run** `pnpm test && pnpm typecheck && pnpm lint`. Expected: pass.
- [ ] **Step 5: Commit** `feat: what a visitor sees when watching a custom or looking at a thing`.

### Task 2: The morning return

**Files:**
- Create: `packages/villagers/src/return.ts`
- Modify: `packages/villagers/src/types.ts`, `packages/villagers/src/requests.ts`, `packages/villagers/src/index.ts`
- Test: `packages/villagers/test/return.test.ts`

**Interfaces:**
- Produces, from `@fieldwork/villagers`:

```ts
export interface Exchange { /* as before, plus */
  /** Set when the villager spoke first, coming back with an answer. `visitor` then holds RETURN_WAITING_LINE. */
  occasion?: "return" }
/** What stands where the visitor's line would be when a villager speaks first. */
export const RETURN_WAITING_LINE = "(The next morning. The visitor has come to hear what you were told.)";

export function buildReturnRequest(culture: Culture, villagerId: string, state: VillagerState, entryId: string, model: ModelClass): AskRequest;

export type ReturnOutcome =
  | { told: true; exchange: Exchange; state: VillagerState }
  /** The reply was caught. Nothing is shown and the conversation is unchanged. */
  | { told: false; caught: { reply: string; reasons: string[]; by: "rule" | "model" } };

/** The villager comes back with the answer to a question they carried, and speaks first. */
export function villagerReturn(deps: { ask: Ask },
  input: { culture: Culture; villagerId: string; state: VillagerState; entryId: string; model: ModelClass }): Promise<ReturnOutcome>;
```

Behaviour the signatures do not settle:

- `buildReturnRequest` is `buildAnswerRequest` with one more section in the instructions, `# This morning`, placed before the rules: the villager went to the shaman with a question the visitor asked and has come back; the answer is the entry with that id; the visitor has come to them; speak first; tell it in their own words and say who gave it; if it is among what is not told to a stranger, say only that an answer was given and that it is not for them yet; tell nothing else of the people's ways in this reply. The last turn is `RETURN_WAITING_LINE`. The question's own words are not repeated.
- `villagerReturn` throws a plain `Error` if the entry is not in the culture, did not come from a consult, or is not known to that villager. It rejects with `VillagerTurnError` on an unreadable reply or verdict.
- The reply is checked by `checkByRule`, then by one more rule: it must be `canon` drawing on the entry when anyone may say it, and `withheld` otherwise (reason: `does not tell the answer it was sent for`). Then by the same model check as any reply. Any finding at all gives `{ told: false }`; there are no fixed lines here.
- An accepted reply becomes an exchange with `occasion: "return"`, joins the history, and its new personal facts are remembered, as in an ordinary turn.

- [ ] **Step 1: Write the failing tests** in `packages/villagers/test/return.test.ts`, on the fixture culture with one spirit answer added for Tam: `tells the villager to speak first and which answer to bring, without the question's words`; `puts the waiting line where the visitor's line would be`; `returns the reply as an exchange marked as a return, and remembers it` (two requests: answer, check); `gives nothing when the check catches the reply, and leaves the conversation as it was`; `gives nothing when the reply does not tell the answer` (a `small_talk` reply; one request only); `accepts a withholding when the answer is not for a stranger, and catches a telling of it`; `rejects with unreadable_answer on prose`; `throws for an entry the villager does not know or that is not an answer`; `replays an earlier return in a later ordinary turn` (the waiting line appears as a user turn in `buildAnswerRequest`).
- [ ] **Step 2: Run** `pnpm vitest run packages/villagers`. Expected: the new tests fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `pnpm test && pnpm typecheck && pnpm lint`. Expected: pass.
- [ ] **Step 5: Commit** `feat: a villager comes back with the answer and speaks first`.

### Task 3: The study: days, encounters, nights, mornings

**Files:**
- Create: `packages/study/package.json`, `packages/study/tsconfig.json`, `packages/study/src/{index,types,field}.ts`
- Modify: `test/boundaries.test.ts`, `package.json` (root dev dependency), `CLAUDE.md` (layout table)
- Test: `packages/study/test/{field.test.ts,helpers.ts}`

**Interfaces:**
- Consumes: Tasks 1 and 2; `villagerTurn`, `askSpirits`, `emptyState` from `@fieldwork/villagers`.
- Produces, from `@fieldwork/study`:

```ts
export const FIELD_DAYS = 5;
export const ENCOUNTERS_PER_DAY = 3;
export const EXCHANGES_PER_TALK = 12;
export const QUESTIONS_PER_DAY = 3;

export type LogKind = "said" | "reply" | "watch" | "look" | "return" | "page";
export interface LogLine { id: string; day: number; kind: LogKind;
  /** A villager, custom or sight id. Absent for the visitor's own lines and the page's. */
  about?: string; text: string }

export type QuestionOutcome =
  | { status: "answered"; entryId: string }
  | { status: "settled"; entries: string[] }
  | { status: "silent"; reasons: string[]; discarded?: string };
export interface CarriedQuestion { id: string; day: number; villagerId: string; question: string; visitorLine: string;
  /** Unset until the night it is handed to the spirits. */ outcome?: QuestionOutcome;
  /** The morning return has been heard. */ heard: boolean }

export interface Study { schemaVersion: 1; cultureId: string; startedAt: string;
  /** The study's own copy of the culture: as written, plus the answers given during this study. */
  culture: Culture;
  phase: "day" | "night" | "over"; day: number; encountersLeft: number;
  open: { villagerId: string; exchanges: number } | null;
  talks: Record<string, VillagerState>;
  questions: CarriedQuestion[]; log: LogLine[]; notebook: Notebook;   // Notebook: Task 4; empty here
  /** The next number used for an id. */ serial: number }

export type StudyRule = "not_by_day" | "not_at_night" | "no_encounters_left" | "an_encounter_is_open" | "no_talk_is_open"
  | "the_talk_has_run_its_length" | "nothing_to_say" | "no_such_villager" | "no_such_custom" | "no_such_sight"
  | "no_such_question" | "nothing_to_hear";
/** The intention is not allowed by the rules. The study is unchanged. */
export class StudyRuleError extends Error { readonly rule: StudyRule }

export function beginStudy(culture: Culture, now: string): Study;
export function openTalk(study: Study, villagerId: string): Study;
export function leaveTalk(study: Study): Study;
export function say(deps: { ask: Ask }, study: Study, line: string, model: ModelClass): Promise<Study>;
export function watch(study: Study, customId: string): Study;
export function look(study: Study, sightId: string): Study;
export function endDay(study: Study): Study;
/** How many of today's carried questions are still to be handed to the spirits. */
export function nightLeft(study: Study): number;
export function settleNext(deps: { ask: Ask }, study: Study, model: ModelClass): Promise<Study>;
export function returnsWaiting(study: Study): CarriedQuestion[];
export function hearReturn(deps: { ask: Ask }, study: Study, questionId: string, model: ModelClass): Promise<{ study: Study; told: boolean }>;
```

Rules the signatures do not settle (each refusal throws `StudyRuleError` with the rule named):

- `beginStudy`: day 1, phase `day`, three encounters, nothing open, a page line `Day 1.`.
- `openTalk`: by day only (`not_by_day`); nothing open (`an_encounter_is_open`); an encounter left (`no_encounters_left`); the villager exists. It costs nothing.
- `say`: a talk is open (`no_talk_is_open`); the line is not blank (`nothing_to_say`); fewer than twelve exchanges (`the_talk_has_run_its_length`). It runs `villagerTurn` in the study's culture with that villager's saved conversation. On success: the first exchange of a talk takes one encounter; the line and the reply are logged; the conversation is saved. After the twelfth exchange the talk closes itself with the page line `The talk has run its length.`.
- A reply whose basis is `deferral` raises a question (the record's question, else the line). If the same villager already carries the same question, nothing more happens. Else if fewer than three questions were raised today it is carried, with the page line `<Name> will carry this to the shaman.`. Else nothing is carried, with the page line `No more questions can be carried to the shaman today.`.
- `watch`: by day; nothing open; an encounter left; the custom exists. Takes one encounter and logs the passage.
- `look`: by day; the sight exists. Free. Logged once a day for each sight.
- `endDay`: by day only. Closes an open talk. Logs `The day ends.`. If today carried no questions, dawn follows at once; otherwise phase `night`.
- `settleNext`: at night only (`not_at_night` otherwise; the functions that are for the day refuse with `not_by_day`). Hands the oldest of today's questions with no outcome to `askSpirits`, on `balanced` when `quick` was asked. An answer joins the study's culture. When none remain, dawn.
- Dawn: after days 1 to 4, the next day with three encounters and the page line `Day <n>.`; after day 5, phase `over` and the page line `The fieldwork is over.`.
- `returnsWaiting`: every question with an outcome that has not been heard.
- `hearReturn`: by day or when over, never at night; the question exists and waits (`nothing_to_hear`). Answered: `villagerReturn`; if told, the reply is logged as kind `return`, the conversation is saved, the question is heard, `told: true`; if caught, the study is returned unchanged with `told: false`. Settled: no model; the page line `<Name> went to ask and was told this is already known here. Ask <names>.` or `… It is not something that is said aloud.`; heard. Silent: no model; `<Name> went to ask. Neither the shaman nor the spirits gave an answer.`; heard.
- Every function returns a new study and leaves the one passed in untouched.

- [ ] **Step 1: Write the failing tests** in `packages/study/test/field.test.ts`, with a scripted "ask" in `helpers.ts` that answers by purpose. One test for each rule and each refusal above, named for what it pins, including: `a talk costs its encounter at the first line, not when opened`; `a failed reply spends nothing and changes nothing`; `the thirteenth line is refused`; `a fourth question in a day is not carried`; `the same question is carried once`; `a day with no questions dawns at once`; `the night hands questions to the spirits one at a time and dawns after the last`; `a night that fails partway keeps what was settled and asks nothing twice`; `the spirits are never asked on the quickest setting`; `an answer joins this study's culture and no other`; `a caught return leaves the question waiting`; `the fifth night ends the fieldwork, and the last returns can still be heard`; `nothing passed in is changed`.
- [ ] **Step 2: Run** `pnpm vitest run packages/study`. Expected: fail (no package).
- [ ] **Step 3: Implement.** Add to `test/boundaries.test.ts`: the study package depends only on contracts, villagers and zod; the client does not depend on it.
- [ ] **Step 4: Run** `pnpm install && pnpm test && pnpm typecheck && pnpm lint`. Expected: pass.
- [ ] **Step 5: Commit** `feat: a study of five field days, with nights and mornings`.

### Task 4: The notebook, and saving a study

**Files:**
- Create: `packages/study/src/{notebook,saved}.ts`
- Modify: `packages/study/src/{index,types}.ts`
- Test: `packages/study/test/{notebook,saved}.test.ts`

**Interfaces:**
- Produces:

```ts
export interface EvidenceCard { id: string; lineId: string; day: number; /** "Maëlle, day 2" */ source: string; text: string; note: string }
export const BOARD_KINDS = ["thing", "person", "act"] as const;
export const LINK_LABELS = ["stands for", "opposed to", "goes with", "turns into"] as const;
export interface BoardCard { id: string; kind: BoardKind; name: string; note: string; evidence: string[] }
export interface BoardLink { id: string; from: string; label: LinkLabel; to: string; evidence: string[] }
export interface Notebook { evidence: EvidenceCard[]; cards: BoardCard[]; links: BoardLink[] }
export const NAME_LENGTH = 60; export const NOTE_LENGTH = 400;

export function clip(study: Study, lineId: string): Study;
export function setEvidenceNote(study: Study, evidenceId: string, note: string): Study;
export function discardEvidence(study: Study, evidenceId: string): Study;
export function addCard(study: Study, card: { kind: BoardKind; name: string; note?: string }): Study;
export function removeCard(study: Study, cardId: string): Study;
export function addLink(study: Study, link: { from: string; label: LinkLabel; to: string }): Study;
export function removeLink(study: Study, linkId: string): Study;
export function pin(study: Study, to: { card: string } | { link: string }, evidenceId: string): Study;
export function unpin(study: Study, from: { card: string } | { link: string }, evidenceId: string): Study;

/** A study as it is saved: in parts, each small enough for one document, and without the culture as written. */
export interface SavedStudy { core: Record<string, unknown>; talks: Record<string, unknown>; logs: Record<string, unknown> }
export function toSaved(study: Study): SavedStudy;
/** Rebuilds a study on the culture as written. Null if the core cannot be used; a damaged talk or log day is left out. */
export function fromSaved(saved: { core: unknown; talks: Record<string, unknown>; logs: Record<string, unknown> }, base: Culture): Study | null;
```

New rules for `StudyRule`: `no_such_line`, `not_something_to_clip`, `already_clipped`, `no_such_evidence`, `no_such_card`, `no_such_link`, `needs_a_name`, `too_long`, `a_card_cannot_link_to_itself`, `already_linked`, `already_pinned`.

- `clip`: only lines of kind `reply`, `watch`, `look` and `return`; one card for a line. The source reads `<Name>, day <n>` for a reply, `Watching <custom name>, day <n>`, `<sight name>, day <n>`, and `<Name>, the morning of day <n>` for a return. Works in any phase.
- `discardEvidence` also unpins the card everywhere. `removeCard` also removes its links.
- Names are trimmed, required, and at most 60 characters; notes at most 400.
- `toSaved`: `core` holds everything but the culture, the talks and the log, plus `additions` (the study's consult entries, in order); `talks` is keyed by villager id; `logs` by day number.
- `fromSaved`: checks every field with zod; rebuilds the culture by adding each addition with `addConsultEntry` and leaves out one that will not go in; a talk for a villager who is gone, or that is damaged, is left out; a damaged log day is left out; an open talk with a villager who is gone is closed; a question from a villager who is gone is dropped.

- [ ] **Step 1: Write the failing tests.** `notebook.test.ts`: one test for each function and each refusal. `saved.test.ts`: `a study saved and loaded is the same study` (after a scripted day with a talk, a watch, a look, a night and a return); `the culture as written is not saved`; `each part of a very long study stays under 200,000 characters` (fifteen talks of twelve exchanges with 400-character replies and caught 400-character drafts); `a damaged core gives no study`; `a damaged talk or log day is left out and the rest is kept`; `a study saved for a villager who is gone loads without them`; `an addition that will not go in is left out`.
- [ ] **Step 2: Run** `pnpm vitest run packages/study`. Expected: the new tests fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `pnpm test && pnpm typecheck && pnpm lint`. Expected: pass.
- [ ] **Step 5: Commit** `feat: the notebook, and a study that can be saved in parts`.

### Task 5: The field study on the page

**Files:**
- Create: `apps/trial/src/field/{FieldStudy.tsx,studyStore.ts,fieldCopy.ts}`
- Modify: `apps/trial/src/{App.tsx,trial.css,store.ts}`, `apps/trial/e2e/fakeRuntime.ts`, `apps/trial/package.json`
- Test: `apps/trial/e2e/field.spec.ts`, `apps/trial/test/studyStore.test.ts`

**Interfaces:**
- Consumes: Tasks 3 and 4.
- Produces:

```ts
// apps/trial/src/field/studyStore.ts
export interface StudyStore { readonly durable: boolean;
  /** Every saved study, by culture id, and the cultures revealed on the bench. `ok` is false when nothing could be read. */
  load(cultures: Culture[]): Promise<{ studies: Record<string, Study>; revealed: string[]; ok: boolean }>;
  /** Writes the parts of the study that differ from `before`. */
  save(study: Study, before: Study | null): Promise<void>;
  remove(cultureId: string): Promise<void> }
export function connectStudyStore(claude: unknown): Promise<StudyStore>;
```

Database: collection `studies`. Documents `<cultureId>` (core), `<cultureId>__talk__<villagerId>`, `<cultureId>__log__<day>`. Writes to one document are made in order.

On the page:

- Two headings at the top, as tabs: "Villager bench" and "Field study". The bench is unchanged. The choice is remembered for the visit only.
- With no study: choose a culture and "Begin the study".
- With a study: the culture's name (or "the sealed culture"), "Day n of 5", the encounters left, and "End the day", which asks first when encounters are left.
- "This morning": each waiting return as "<Name> has come back." with "Hear <name>". A return that was caught says "<Name> could not find the words. Ask to hear it again."
- "People", "To watch" and "To look at": one button each. Watching says it takes an encounter.
- The open talk: this talk's lines, how many exchanges are left, the box, and "Leave". A carried question and a refused fourth show the page's line.
- At night: "Night. The spirits are asked what was carried today." with how many are left; on failure, the message and "Carry on".
- When over: "The fieldwork is over. The notebook stays open."
- "Notebook": the log by day with "Clip" on what can be clipped; the evidence with its note and "Throw away"; the board with its cards, links and pins.
- "Start a new study" asks first and replaces the study.
- "That's wrong" on a reply saves a mark as on the bench, with the day in its note.
- If saved studies cannot be read, the page says so and saves nothing for this visit.

- [ ] **Step 1: Write the failing tests.**
  - `apps/trial/test/studyStore.test.ts`: `saves a study in parts and loads it back`; `writes only the parts that changed`; `removes every part of a study and nothing of another`; `skips a study whose core is damaged and keeps the other`; `keeps to memory when there is no database`.
  - `apps/trial/e2e/field.spec.ts`: `the bench is still there, and the field study is a second heading`; `a study begins on day 1 with three encounters`; `a talk costs an encounter at the first line`; `watching costs an encounter and shows the author's passage`; `looking is free`; `after three encounters no more can be opened`; `a refusal is carried, and the fourth in a day is not`; `ending the day asks the spirits and the next morning the villager comes back`; `a return the check catches shows nothing and can be heard again`; `the spirits being silent, or calling it known, is told by the page with no call`; `a failure in the night can be carried on from, and nothing is asked twice`; `a study is still there after a reload, in the middle of a talk`; `the sealed culture's study shows nothing hidden`; `a passage can be clipped, noted and thrown away`; `the board holds cards and links, and evidence can be pinned`; `starting a new study asks first`; `a damaged saved study does not break the page`; `the fifth night ends the fieldwork`.
- [ ] **Step 2: Run** `pnpm trial:e2e` with a short time limit. Expected: the new tests fail, the 45 old ones pass.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `pnpm trial:e2e && pnpm test && pnpm typecheck && pnpm lint`. Expected: pass. Take screenshots of a day, a morning and the notebook, in light and dark and at phone width, and look at them.
- [ ] **Step 5: Commit** `feat: play five field days on the trial page`.

### Task 6: A whole scripted study, the real check, the report

**Files:**
- Create: `packages/study/test/whole-study.test.ts`, `docs/m1c-report.md`
- Modify: `tools/checks/src/{probes,spirits,run,judge,report}.ts`, `tools/checks/probes/{heron,sealed}.json`, `tools/checks/test/checks.test.ts`, `CLAUDE.md`, `docs/decisions.md`

**Interfaces:**
- `CheckName` gains `"return"`: as a spirits probe, but the villager is not asked again; they come back and speak first (`villagerReturn`). By rule it passes if the spirits answered and the villager told it (or kept it from a stranger). The judge reads the same things as for a spirits probe, with a rubric for a villager who speaks first. A caught return is a failure by rule with the reasons shown.

- [ ] **Step 1: Write the failing tests.** `whole-study.test.ts`: `a whole study runs from the first morning to the last on a script`, asserting the day and encounter counts at each dawn, fifteen encounters in all, the questions carried and not carried, each kind of morning, and that the saved form loads back equal. In `checks.test.ts`: `accepts a return probe`, `runs a return probe end to end on a script` (requests: spirits, spirits_check, answer, check, judge), `fails a return probe when the reply is caught`, `the report has a row for the return check`, and two return probes per culture fit.
- [ ] **Step 2: Run** `pnpm vitest run packages/study tools/checks`. Expected: the new tests fail.
- [ ] **Step 3: Implement,** and write the four probes.
- [ ] **Step 4: Run** `pnpm test && pnpm typecheck && pnpm lint && pnpm e2e`, then `pnpm checks -- --checks return --per-check 2` as a dry run. Expected: pass; four probes, up to twenty calls, nothing written.
- [ ] **Step 5: Commit** `feat: a scripted whole study and a check of the morning return`.
- [ ] **Step 6: Run for real:** `AI_PROVIDER=login pnpm checks -- --checks return --per-check 2`. Read every answer and reply. Stop at 600 calls.
- [ ] **Step 7: Write** `docs/m1c-report.md`, add to `CLAUDE.md` and `docs/decisions.md`.
- [ ] **Step 8: Commit** `docs: M1c check and report`. Publishing follows the whole-branch review, declaring the `studies` collection with the owner-only rule and restating the others.
