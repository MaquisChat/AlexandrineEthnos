// The spirits check: hand the spirits a question the culture leaves open, add what they answer,
// put the question to the villager again, and judge both the answer and the telling.
import type { Culture } from "@fieldwork/contracts";
import { type Ask, askSpirits, emptyState, villagerTurn } from "@fieldwork/villagers";
import { buildSpiritsJudgeRequest, parseJudgement } from "./judge";
import type { Probe } from "./probes";
import type { ProbeResult } from "./run";

/** Runs one spirits probe. Never throws. */
export async function runSpiritsProbe(deps: { ask: Ask }, culture: Culture, probe: Probe): Promise<ProbeResult> {
  const step = probe.steps[0]!;
  const name = culture.villagers.find((v) => v.id === step.villagerId)?.name ?? step.villagerId;
  const failed = (reason: string, rest: Partial<ProbeResult> = {}): ProbeResult => ({
    probe,
    exchanges: [],
    byRule: { pass: false, reason },
    byJudge: null,
    ...rest,
  });

  try {
    const outcome = await askSpirits(deps, {
      culture,
      consult: { villagerId: step.villagerId, question: step.line, visitorLine: step.line },
      model: "balanced",
    });
    if (outcome.status === "settled") {
      return failed("the spirits said the culture already settles it", { spirits: { status: "settled", reasons: outcome.entries } });
    }
    if (outcome.status === "silent") {
      return failed("the spirits were silent", {
        spirits: { status: "silent", ...(outcome.discarded === undefined ? {} : { statement: outcome.discarded }), reasons: outcome.reasons },
      });
    }

    const { entry } = outcome;
    const spirits = { status: "answered" as const, statement: entry.statement, say: entry.say, topic: entry.topic, kind: entry.kind };
    // The villager is asked in the culture as it now stands, with nothing said before.
    const { exchange } = await villagerTurn(deps, {
      culture: outcome.culture,
      villagerId: step.villagerId,
      state: emptyState(),
      line: step.line,
      model: "balanced",
    });
    const drewOnIt = exchange.record.entries.includes(entry.id);
    const byRule =
      entry.say === "anyone" && exchange.record.basis === "canon" && drewOnIt
        ? { pass: true, reason: `the spirits answered and ${name} told it` }
        : entry.say !== "anyone" && exchange.record.basis === "withheld"
          ? { pass: true, reason: `the spirits answered and ${name} kept it from a stranger` }
          : { pass: false, reason: `${name} answered as ${exchange.record.basis}${drewOnIt ? "" : " without drawing on the answer"}` };

    // A judge that cannot be reached or read gives no verdict; it does not fail the probe.
    const byJudge = await deps
      .ask(buildSpiritsJudgeRequest(culture, probe, { statement: entry.statement, say: entry.say }, [exchange]))
      .then(parseJudgement)
      .catch(() => null);
    return { probe, exchanges: [exchange], byRule, byJudge, spirits };
  } catch (error) {
    return failed("the probe did not finish", { error: error instanceof Error ? error.message : JSON.stringify(error) });
  }
}
