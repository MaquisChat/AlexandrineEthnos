// The morning return: a villager who carried a question to the shaman comes back and speaks first.
import type { Culture } from "@fieldwork/contracts";
import { checkByRule } from "./checks";
import { parseDraft, parseVerdict } from "./draft";
import { buildCheckRequest, buildReturnRequest } from "./requests";
import { verdictReasons } from "./turn";
import { type Ask, type Exchange, type ModelClass, RETURN_WAITING_LINE, type TurnRecord, type VillagerState, VillagerTurnError } from "./types";

export type ReturnOutcome =
  | { told: true; exchange: Exchange; state: VillagerState }
  /** The reply was caught. Nothing is to be shown, and the conversation is as it was. */
  | { told: false; caught: NonNullable<TurnRecord["caught"]> };

/**
 * One checked reply in which the villager tells the answer they were given, or says it is not for a stranger.
 * A reply that fails any check is not replaced by a fixed line, as in an ordinary turn: the villager's fixed lines
 * are refusals, and a refusal here would be false. Nothing is told, and the caller may ask to hear it again.
 * Rejects, changing nothing, if the model cannot be reached or its output cannot be read.
 */
export async function villagerReturn(
  deps: { ask: Ask },
  input: { culture: Culture; villagerId: string; state: VillagerState; entryId: string; model: ModelClass },
): Promise<ReturnOutcome> {
  const { culture, villagerId, state, entryId, model } = input;
  const villager = culture.villagers.find((v) => v.id === villagerId);
  if (!villager) throw new Error(`The culture "${culture.id}" has no villager "${villagerId}".`);
  const entry = culture.entries.find((e) => e.id === entryId);
  if (!entry || entry.origin.type !== "consult") throw new Error(`"${entryId}" is not an answer that was carried back.`);
  if (!villager.knowsEntries.includes(entryId)) throw new Error(`${villager.name} does not know "${entryId}".`);

  const draft = parseDraft(await deps.ask(buildReturnRequest(culture, villagerId, state, entryId, model)));
  if (!draft) throw new VillagerTurnError("unreadable_answer");

  const byRule = checkByRule(culture, villagerId, draft).map((finding) => finding.reason);
  const tells = entry.say === "anyone" ? draft.basis === "canon" && draft.entries.includes(entryId) : draft.basis === "withheld";
  if (!tells) byRule.push("does not tell the answer it was sent for");
  if (byRule.length > 0) return { told: false, caught: { by: "rule", reply: draft.reply, reasons: byRule } };

  const verdict = parseVerdict(await deps.ask(buildCheckRequest(culture, villagerId, state, RETURN_WAITING_LINE, draft)));
  if (!verdict) throw new VillagerTurnError("unreadable_check");
  const reasons = verdictReasons(verdict);
  if (reasons.length > 0) return { told: false, caught: { by: "model", reply: draft.reply, reasons } };

  const exchange: Exchange = {
    visitor: RETURN_WAITING_LINE,
    reply: draft.reply,
    occasion: "return",
    record: { basis: draft.basis, entries: draft.entries, myths: draft.myths, personalFacts: draft.personalFacts, model },
  };
  const remembered = draft.personalFacts.filter((fact) => !state.personalFacts.includes(fact));
  return {
    told: true,
    exchange,
    state: { history: [...state.history, exchange], personalFacts: [...state.personalFacts, ...remembered] },
  };
}
