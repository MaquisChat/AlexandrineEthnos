// The field study: five days of fieldwork, played alone against a culture kept by the spirits.
// Every rule is decided by @fieldwork/study. This file asks it, saves what it returns, and draws it.
// Nothing of the culture's hidden record is ever drawn here: no entry text, no check result, no reason.
import type { Culture } from "@fieldwork/contracts";
import {
  addCard,
  addLink,
  beginStudy,
  BOARD_KINDS,
  type BoardKind,
  clip,
  discardEvidence,
  endDay,
  EXCHANGES_PER_TALK,
  FIELD_DAYS,
  hearReturn,
  leaveTalk,
  LINK_LABELS,
  type LinkLabel,
  type LogLine,
  look,
  nightLeft,
  openTalk,
  pin,
  removeCard,
  removeLink,
  returnsWaiting,
  say,
  setEvidenceNote,
  settleNext,
  type Study,
  StudyRuleError,
  unpin,
  watch,
} from "@fieldwork/study";
import { type Ask, type Exchange, type ModelClass, RETURN_WAITING_LINE, VillagerTurnError } from "@fieldwork/villagers";
import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { FAILURE_COPY, SPEEDS, SPIRITS_UNREADABLE } from "../copy";
import { AskError, type AskFailure } from "../runtime";
import type { Flag } from "../store";
import { memoryStudyStore, type StudyStore } from "./studyStore";

type Working = { kind: "reply"; line: string } | { kind: "night" } | { kind: "return"; questionId: string };

const CLIPPABLE = ["reply", "watch", "look", "return"];
const encountersWords = (left: number) => (left === 0 ? "No encounters left" : left === 1 ? "1 encounter left" : `${left} encounters left`);

/** One line of the log, as the visitor sees it. */
function Line({
  line,
  study,
  tools,
}: {
  line: LogLine;
  study: Study;
  /** Buttons that go with a line that can be clipped or marked. */
  tools?: ReactNode;
}) {
  const { culture } = study;
  const villager = culture.villagers.find((v) => v.id === line.about)?.name ?? line.about ?? "";
  if (line.kind === "page") return <p className="stage">{line.text}</p>;
  if (line.kind === "said") {
    return (
      <p className="visitor">
        <span className="who">You</span> {line.text}
      </p>
    );
  }
  if (line.kind === "watch" || line.kind === "look") {
    const name = line.kind === "watch" ? culture.customs.find((c) => c.id === line.about)?.name : culture.sights.find((s) => s.id === line.about)?.name;
    return (
      <div className="seen">
        <p className="who">{line.kind === "watch" ? `Watching: ${name ?? ""}` : (name ?? "")}</p>
        <p>{line.text}</p>
        {tools}
      </div>
    );
  }
  return (
    <div className="heard">
      <p className="reply">
        <span className="who">{line.kind === "return" ? `${villager}, back from asking` : villager}</span> {line.text}
      </p>
      {tools}
    </div>
  );
}

/** One piece of evidence in the notebook, with its note and where it can be pinned. */
function EvidenceItem({
  study,
  evidenceId,
  act,
}: {
  study: Study;
  evidenceId: string;
  act: (change: (study: Study) => Study) => boolean;
}) {
  const id = useId();
  const evidence = study.notebook.evidence.find((e) => e.id === evidenceId)!;
  const [note, setNote] = useState(evidence.note);
  const { cards, links } = study.notebook;
  const cardName = (cardId: string) => cards.find((c) => c.id === cardId)?.name ?? "";
  const targets = [
    ...cards.filter((c) => !c.evidence.includes(evidenceId)).map((c) => ({ value: `card:${c.id}`, label: c.name })),
    ...links.filter((l) => !l.evidence.includes(evidenceId)).map((l) => ({ value: `link:${l.id}`, label: `${cardName(l.from)} ${l.label} ${cardName(l.to)}` })),
  ];
  const [target, setTarget] = useState("");
  const chosen = targets.some((t) => t.value === target) ? target : (targets[0]?.value ?? "");

  return (
    <li>
      <p>
        <strong>{evidence.source}</strong>
      </p>
      <p className="story">{evidence.text}</p>
      <form
        className="row"
        onSubmit={(event) => {
          event.preventDefault();
          act((s) => setEvidenceNote(s, evidenceId, note));
        }}
      >
        <label htmlFor={`${id}-note`}>Note</label>
        <input id={`${id}-note`} type="text" autoComplete="off" value={note} onChange={(event) => setNote(event.target.value)} />
        <button type="submit" className="small">
          Save the note
        </button>
      </form>
      <div className="row">
        {targets.length > 0 && (
          <form
            className="row"
            onSubmit={(event) => {
              event.preventDefault();
              const [kind, targetId] = chosen.split(":");
              if (targetId) act((s) => pin(s, kind === "card" ? { card: targetId } : { link: targetId }, evidenceId));
            }}
          >
            <label htmlFor={`${id}-pin`}>Pin to</label>
            <select id={`${id}-pin`} value={chosen} onChange={(event) => setTarget(event.target.value)}>
              {targets.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            <button type="submit" className="small">
              Pin
            </button>
          </form>
        )}
        <button type="button" className="small" onClick={() => act((s) => discardEvidence(s, evidenceId))}>
          Throw away
        </button>
      </div>
    </li>
  );
}

/** The evidence pinned to a card or a link, each with a way to take it off. */
function Pinned({ study, ids, onUnpin }: { study: Study; ids: string[]; onUnpin: (evidenceId: string) => void }) {
  if (ids.length === 0) return null;
  return (
    <span className="pinned">
      {ids.map((evidenceId) => (
        <span key={evidenceId} className="tag">
          {study.notebook.evidence.find((e) => e.id === evidenceId)?.source ?? "evidence"}{" "}
          <button type="button" className="link" onClick={() => onUnpin(evidenceId)}>
            unpin
          </button>
        </span>
      ))}
    </span>
  );
}

/** The notebook: the whole log, the evidence clipped from it, and the board. */
function Notebook({ study, act, clipTools }: { study: Study; act: (change: (study: Study) => Study) => boolean; clipTools: (line: LogLine) => ReactNode }) {
  const id = useId();
  const { evidence, cards, links } = study.notebook;
  const [kind, setKind] = useState<BoardKind>("thing");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [from, setFrom] = useState("");
  const [label, setLabel] = useState<LinkLabel>("stands for");
  const [to, setTo] = useState("");
  const has = (cardId: string) => cards.some((c) => c.id === cardId);
  const fromId = has(from) ? from : (cards[0]?.id ?? "");
  const toId = has(to) && to !== fromId ? to : (cards.find((c) => c.id !== fromId)?.id ?? "");
  const cardName = (cardId: string) => cards.find((c) => c.id === cardId)?.name ?? "";
  const days = [...new Set(study.log.map((line) => line.day))];

  const submitCard = (event: FormEvent) => {
    event.preventDefault();
    if (act((s) => addCard(s, { kind, name, note }))) {
      setName("");
      setNote("");
    }
  };

  return (
    <details className="panel notebook">
      <summary>Notebook</summary>

      <section aria-label="The log">
        <h3>The log</h3>
        {days.map((day) => (
          <div key={day} className="day">
            <h4>Day {day}</h4>
            {study.log
              .filter((line) => line.day === day)
              .map((line) => (
                <Line key={line.id} line={line} study={study} tools={CLIPPABLE.includes(line.kind) ? <div className="marks">{clipTools(line)}</div> : undefined} />
              ))}
          </div>
        ))}
      </section>

      <section>
        <h3>Evidence</h3>
        {evidence.length === 0 ? (
          <p className="quiet">Nothing is clipped yet. “Clip” under a reply, or under anything you watched or looked at, keeps it here.</p>
        ) : (
          <ul aria-label="Evidence" className="cards">
            {evidence.map((e) => (
              <EvidenceItem key={e.id} study={study} evidenceId={e.id} act={act} />
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3>The board</h3>
        <p className="quiet">Cards for things, people and acts, and the links you think hold between them. Pin evidence to either.</p>
        <h4>Cards</h4>
        {cards.length > 0 && (
          <ul aria-label="Cards" className="cards">
            {cards.map((card) => (
              <li key={card.id}>
                <div className="row">
                  <strong>{card.name}</strong> <span className="tag">{card.kind}</span> {card.note !== "" && <span>{card.note}</span>}
                  <Pinned study={study} ids={card.evidence} onUnpin={(evidenceId) => act((s) => unpin(s, { card: card.id }, evidenceId))} />
                  <button type="button" className="small" onClick={() => act((s) => removeCard(s, card.id))}>
                    Remove the card
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <form aria-label="A new card" className="row" onSubmit={submitCard}>
          <label htmlFor={`${id}-kind`}>Kind</label>
          <select id={`${id}-kind`} value={kind} onChange={(event) => setKind(event.target.value as BoardKind)}>
            {BOARD_KINDS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
          <label htmlFor={`${id}-name`}>Name</label>
          <input id={`${id}-name`} type="text" autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
          <label htmlFor={`${id}-note`}>Note (optional)</label>
          <input id={`${id}-note`} type="text" autoComplete="off" value={note} onChange={(event) => setNote(event.target.value)} />
          <button type="submit">Add the card</button>
        </form>

        {cards.length >= 2 && <h4>Links</h4>}
        {links.length > 0 && (
          <ul aria-label="Links" className="cards">
            {links.map((link) => (
              <li key={link.id}>
                <div className="row">
                  <strong>{`${cardName(link.from)} ${link.label} ${cardName(link.to)}`}</strong>
                  <Pinned study={study} ids={link.evidence} onUnpin={(evidenceId) => act((s) => unpin(s, { link: link.id }, evidenceId))} />
                  <button type="button" className="small" onClick={() => act((s) => removeLink(s, link.id))}>
                    Remove the link
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {cards.length >= 2 && (
          <form
            aria-label="A new link"
            className="row"
            onSubmit={(event) => {
              event.preventDefault();
              act((s) => addLink(s, { from: fromId, label, to: toId }));
            }}
          >
            <label htmlFor={`${id}-from`}>From</label>
            <select id={`${id}-from`} value={fromId} onChange={(event) => setFrom(event.target.value)}>
              {cards.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <label htmlFor={`${id}-label`}>Link</label>
            <select id={`${id}-label`} value={label} onChange={(event) => setLabel(event.target.value as LinkLabel)}>
              {LINK_LABELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <label htmlFor={`${id}-to`}>To</label>
            <select id={`${id}-to`} value={toId} onChange={(event) => setTo(event.target.value)}>
              {cards
                .filter((c) => c.id !== fromId)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
            <button type="submit">Add the link</button>
          </form>
        )}
      </section>
    </details>
  );
}

export function FieldStudy({
  ask,
  studies: connecting,
  cultures,
  openCultureId,
  onFlag,
}: {
  ask: Promise<Ask | null>;
  studies: Promise<StudyStore>;
  /** The cultures as written. A study keeps its own copy with its own answers. */
  cultures: Culture[];
  /** The culture whose truths can be read on the bench. The other is named only once it has been revealed there. */
  openCultureId: string;
  onFlag: (flag: Flag) => Promise<void>;
}) {
  const storeRef = useRef(connecting);
  const [loaded, setLoaded] = useState(false);
  const [unread, setUnread] = useState(false);
  const [durable, setDurable] = useState(true);
  const [revealed, setRevealed] = useState<string[]>([]);
  const [studies, setStudies] = useState<Record<string, Study>>({});
  const [cultureId, setCultureId] = useState(openCultureId);
  const [speed, setSpeed] = useState<ModelClass>("balanced");
  const [draft, setDraft] = useState("");
  const [working, setWorking] = useState<Working | null>(null);
  /** Why the last step that needed Claude did not happen, in words. */
  const [failure, setFailure] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<"end" | "new" | null>(null);
  /** Returns the check caught on this visit: the villager could not find the words. */
  const [wordless, setWordless] = useState<string[]>([]);
  const [marked, setMarked] = useState<string[]>([]);
  const [saveProblem, setSaveProblem] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void connecting.then(async (store) => {
      const found = await store.load(cultures);
      if (cancelled) return;
      if (!found.ok) {
        // What is saved could not be read, so this visit keeps to memory and writes over nothing.
        storeRef.current = Promise.resolve(memoryStudyStore());
        setUnread(true);
      }
      setDurable(store.durable && found.ok);
      setStudies(found.studies);
      setRevealed(found.revealed);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [connecting, cultures]);

  const base = cultures.find((c) => c.id === cultureId)!;
  const study = studies[cultureId] ?? null;
  // The study as it stands, for steps that follow one another without a redraw between them.
  const latest = useRef<Study | null>(study);
  latest.current = study;
  const cultureName = (c: Culture) => (c.id === openCultureId || revealed.includes(c.id) ? c.name : "The sealed culture");
  const busy = working !== null;
  const nameOf = (villagerId: string | undefined) => base.villagers.find((v) => v.id === villagerId)?.name ?? "They";

  /** Takes a new state of the study: draws it and saves the parts that changed. */
  const commit = (next: Study) => {
    const before = latest.current;
    latest.current = next;
    setStudies((all) => ({ ...all, [next.cultureId]: next }));
    void storeRef.current.then((store) => store.save(next, before)).catch(() => setSaveProblem(true));
  };

  /** Asks the rules for something that needs no model. A refusal is shown as a notice; true means it was done. */
  const act = (change: (study: Study) => Study): boolean => {
    if (busy || !latest.current) return false;
    try {
      commit(change(latest.current));
      setNotice(null);
      return true;
    } catch (error) {
      if (!(error instanceof StudyRuleError)) throw error;
      setNotice(error.message);
      return false;
    }
  };

  /** Asks the rules for something that needs a model. Nothing changes unless it succeeds, and nothing is retried. */
  const attempt = async (what: Working, who: string, work: (reach: Ask) => Promise<void>) => {
    if (busy || !latest.current) return;
    setWorking(what);
    setFailure(null);
    setNotice(null);
    try {
      const reach = await ask;
      if (!reach) throw new AskError("unavailable");
      await work(reach);
    } catch (error) {
      if (error instanceof StudyRuleError) setNotice(error.message);
      else {
        const code: AskFailure = error instanceof AskError ? error.code : error instanceof VillagerTurnError ? "unreadable" : "failed";
        setFailure(what.kind === "night" && code === "unreadable" ? SPIRITS_UNREADABLE : FAILURE_COPY[code](who));
      }
    } finally {
      setWorking(null);
    }
  };

  const sayLine = (line: string) => {
    if (line.trim() === "") return;
    void attempt({ kind: "reply", line: line.trim() }, nameOf(latest.current?.open?.villagerId), async (reach) => {
      commit(await say({ ask: reach }, latest.current!, line, speed));
      setDraft("");
    });
  };

  /** Hands the day's questions to the spirits, one at a time. Each answer is saved before the next is asked for. */
  const throughTheNight = () =>
    attempt({ kind: "night" }, "The spirits", async (reach) => {
      while (latest.current?.phase === "night") commit(await settleNext({ ask: reach }, latest.current, speed));
    });

  const endTheDay = () => {
    setConfirming(null);
    if (act(endDay) && latest.current?.phase === "night") void throughTheNight();
  };

  const hear = (questionId: string) =>
    attempt({ kind: "return", questionId }, nameOf(latest.current?.questions.find((q) => q.id === questionId)?.villagerId), async (reach) => {
      const { study: next, told } = await hearReturn({ ask: reach }, latest.current!, questionId, speed);
      if (told) commit(next);
      setWordless((ids) => (told ? ids.filter((id) => id !== questionId) : [...new Set([...ids, questionId])]));
    });

  const begin = () => {
    if (busy || study) return;
    commit(beginStudy(base, new Date().toISOString()));
  };

  const startAgain = async () => {
    setConfirming(null);
    if (busy) return;
    latest.current = null;
    setStudies((all) => {
      const rest = { ...all };
      delete rest[cultureId];
      return rest;
    });
    setDraft("");
    setFailure(null);
    setNotice(null);
    setWordless([]);
    await storeRef.current.then((store) => store.remove(cultureId)).catch(() => setSaveProblem(true));
  };

  const mark = (line: LogLine, index: number, all: LogLine[]) => {
    if (!line.record || !line.about) return;
    const before = all[index - 1];
    const exchange: Exchange =
      line.kind === "return"
        ? { visitor: RETURN_WAITING_LINE, reply: line.text, record: line.record, occasion: "return" }
        : { visitor: before?.kind === "said" ? before.text : "", reply: line.text, record: line.record };
    setMarked((ids) => [...ids, line.id]);
    void onFlag({ at: new Date().toISOString(), cultureId, villagerId: line.about, exchange, note: `field study, day ${line.day}` }).catch(() => setSaveProblem(true));
  };

  const clipTools = (line: LogLine) =>
    study?.notebook.evidence.some((e) => e.lineId === line.id) ? (
      <span className="quiet">Clipped</span>
    ) : (
      <button type="button" className="link" disabled={busy} onClick={() => act((s) => clip(s, line.id))}>
        Clip
      </button>
    );

  const todays = study ? study.log.filter((line) => line.day === study.day) : [];
  const waiting = study && study.phase !== "night" ? returnsWaiting(study) : [];
  const talkingTo = study?.open ? study.culture.villagers.find((v) => v.id === study.open!.villagerId) : undefined;
  const carriedToday = study ? study.questions.filter((q) => q.day === study.day).length : 0;

  return (
    <section className="page" aria-label="Field study">
      <header>
        <h1>Field study</h1>
        <p className="lede">
          Five days among one people. Each day you may talk with someone or stay to watch something, three times in all. Looking
          costs nothing. What nobody can answer is carried to the shaman; here the spirits answer in the night, and the one who
          asked comes back in the morning.
        </p>
      </header>

      <section className="controls" aria-label="Settings">
        <fieldset disabled={busy}>
          <legend>Culture</legend>
          {cultures.map((c) => (
            <label key={c.id}>
              <input type="radio" name="field-culture" checked={c.id === cultureId} onChange={() => (setCultureId(c.id), setDraft(""), setFailure(null), setNotice(null), setConfirming(null))} />
              {cultureName(c)}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>Speed</legend>
          {SPEEDS.map((s) => (
            <label key={s.id} title={s.hint}>
              <input type="radio" name="field-speed" checked={speed === s.id} onChange={() => setSpeed(s.id)} />
              {s.label}
            </label>
          ))}
        </fieldset>
      </section>

      {notice !== null && <p role="status">{notice}</p>}

      {!loaded && <p className="quiet">Looking for your studies…</p>}

      {loaded && !study && (
        <section className="actions">
          <p>
            {cultureId === openCultureId
              ? "You can read what is true of these people on the bench, so this study shows you how the days work."
              : revealed.includes(cultureId)
                ? "You have revealed this culture on the bench, so this study is no longer blind."
                : "Nothing of these people is shown anywhere. This study is blind."}
          </p>
          <button type="button" onClick={begin}>
            Begin the study
          </button>
        </section>
      )}

      {loaded && study && (
        <>
          <p className="standing">
            <strong>{cultureName(base)}</strong> · Day {study.day} of {FIELD_DAYS} ·{" "}
            {study.phase === "over" ? "The fieldwork is over. The notebook stays open." : study.phase === "night" ? "Night." : encountersWords(study.encountersLeft)}
            {study.phase === "day" && ` · ${carriedToday} of 3 questions carried today`}
          </p>

          {study.phase === "day" &&
            (confirming === "end" ? (
              <p className="actions">
                {study.encountersLeft > 0 ? `You have ${encountersWords(study.encountersLeft).replace(" left", "")} left today. ` : ""}
                End the day anyway?{" "}
                <button type="button" disabled={busy} onClick={endTheDay}>
                  Yes, end the day
                </button>{" "}
                <button type="button" onClick={() => setConfirming(null)}>
                  Not yet
                </button>
              </p>
            ) : (
              <p className="actions">
                <button type="button" disabled={busy} onClick={() => (study.encountersLeft > 0 || study.open ? setConfirming("end") : endTheDay())}>
                  End the day
                </button>
              </p>
            ))}

          {study.phase === "night" && (
            <div className="actions">
              <p>
                The spirits are asked what was carried today. {carriedToday - nightLeft(study)} of {carriedToday} answered.
              </p>
              {!busy && (
                <button type="button" onClick={() => void throughTheNight()}>
                  Carry on
                </button>
              )}
            </div>
          )}

          {waiting.length > 0 && (
            <section aria-label="This morning" className="morning">
              <h3>This morning</h3>
              <ul>
                {waiting.map((question) => {
                  const name = study.culture.villagers.find((v) => v.id === question.villagerId)?.name ?? question.villagerId;
                  return (
                    <li key={question.id}>
                      {wordless.includes(question.id) ? `${name} could not find the words. Ask to hear it again.` : `${name} has come back.`}{" "}
                      <button type="button" disabled={busy} onClick={() => void hear(question.id)}>
                        Hear {name}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <nav className="villagers" aria-label="People">
            <span className="legend">To talk with</span>
            {study.culture.villagers.map((v) => (
              <button
                key={v.id}
                type="button"
                aria-pressed={study.open?.villagerId === v.id}
                disabled={busy || study.phase !== "day" || (study.open ? study.open.villagerId !== v.id : study.encountersLeft === 0)}
                onClick={() => study.open || act((s) => openTalk(s, v.id))}
              >
                <span className="name">{v.name}</span>, {v.role}
              </button>
            ))}
          </nav>
          <nav className="villagers" aria-label="To watch">
            <span className="legend">To watch</span>
            {study.culture.customs.map((c) => (
              <button key={c.id} type="button" title="Takes an encounter" disabled={busy || study.phase !== "day" || study.open !== null || study.encountersLeft === 0} onClick={() => act((s) => watch(s, c.id))}>
                {c.name}
              </button>
            ))}
          </nav>
          <nav className="villagers" aria-label="To look at">
            <span className="legend">To look at</span>
            {study.culture.sights.map((s) => (
              <button key={s.id} type="button" title="Free" disabled={busy || study.phase !== "day"} onClick={() => act((st) => look(st, s.id))}>
                {s.name}
              </button>
            ))}
          </nav>

          <section className="talk">
            <div className="log" role="log" aria-label="Today" aria-live="polite">
              {todays.map((line, index) => (
                <Line
                  key={line.id}
                  line={line}
                  study={study}
                  tools={
                    CLIPPABLE.includes(line.kind) ? (
                      <div className="marks">
                        {clipTools(line)}
                        {(line.kind === "reply" || line.kind === "return") &&
                          (marked.includes(line.id) ? (
                            <span className="quiet">Marked as wrong</span>
                          ) : (
                            <button type="button" className="link" onClick={() => mark(line, index, todays)}>
                              That's wrong
                            </button>
                          ))}
                      </div>
                    ) : undefined
                  }
                />
              ))}
              {working?.kind === "reply" && talkingTo && (
                <>
                  <p className="visitor">
                    <span className="who">You</span> {working.line}
                  </p>
                  <p className="reply quiet">{talkingTo.name} is thinking…</p>
                </>
              )}
              {working?.kind === "return" && <p className="reply quiet">They are finding the words…</p>}
            </div>

            {failure !== null && (
              <div role="alert" className="failure">
                <p>{failure}</p>
              </div>
            )}

            {talkingTo && study.open && (
              <>
                <form
                  className="say"
                  onSubmit={(event) => {
                    event.preventDefault();
                    sayLine(draft);
                  }}
                >
                  <input
                    type="text"
                    autoComplete="off"
                    aria-label={`Say something to ${talkingTo.name}`}
                    placeholder={`Say something to ${talkingTo.name}…`}
                    value={draft}
                    disabled={busy}
                    onChange={(event) => setDraft(event.target.value)}
                  />
                  <button type="submit" disabled={busy || draft.trim() === ""}>
                    Say it
                  </button>
                  <button type="button" disabled={busy} onClick={() => act(leaveTalk)}>
                    Leave
                  </button>
                </form>
                <p className="quiet">
                  {EXCHANGES_PER_TALK - study.open.exchanges} exchanges left in this talk
                  {study.open.exchanges === 0 ? ". It takes an encounter once you say something." : "."}
                </p>
              </>
            )}
          </section>

          <Notebook study={study} act={act} clipTools={clipTools} />

          <section className="actions">
            {confirming === "new" ? (
              <span>
                This throws away the whole study of {cultureName(base).replace(/^The /, "the ")}: every talk, the log and the notebook.{" "}
                <button type="button" disabled={busy} onClick={() => void startAgain()}>
                  Yes, start again
                </button>{" "}
                <button type="button" onClick={() => setConfirming(null)}>
                  Keep it
                </button>
              </span>
            ) : (
              <button type="button" disabled={busy} onClick={() => setConfirming("new")}>
                Start a new study
              </button>
            )}
          </section>
        </>
      )}

      <footer>
        {unread && (
          <p role="status">
            Your saved studies could not be loaded. Nothing from this visit will be saved, so nothing of yours is written over. Reload
            the page to try again.
          </p>
        )}
        <p>{durable ? "A study is saved with this page as you go, so you can leave and come back to the same day." : "Nothing can be saved in this view, so a study lasts only until you close the page."}</p>
        {saveProblem && <p role="status">The last change could not be saved. It is still on this screen.</p>}
        <p>Each reply is two requests to Claude on your own account. Each question carried is two more at nightfall, and each morning return two more.</p>
      </footer>
    </section>
  );
}
