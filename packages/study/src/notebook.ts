// The notebook: evidence clipped from the log, and a board of cards and links. Like the rules of the field,
// every function returns a new study and leaves the one it was given untouched.
import {
  type BoardKind,
  type LinkLabel,
  MOST_CARDS,
  MOST_EVIDENCE,
  MOST_LINKS,
  NAME_LENGTH,
  type Notebook,
  NOTE_LENGTH,
  type Study,
  type StudyRule,
  StudyRuleError,
} from "./types";

const refuse = (rule: StudyRule): never => {
  throw new StudyRuleError(rule);
};
const tidy = (text: string) => text.trim().replace(/\s+/g, " ");
const noted = (note: string) => {
  const text = tidy(note);
  return text.length > NOTE_LENGTH ? refuse("too_long") : text;
};
const withNotebook = (study: Study, notebook: Notebook): Study => ({ ...study, notebook });
/** The next id for something in the notebook, and the study with its count moved on. */
const numbered = (study: Study): [string, Study] => {
  const number = study.serial.note + 1;
  return [`n${number}`, { ...study, serial: { ...study.serial, note: number } }];
};

/** Clips a passage from the log as evidence. Only what was said to the visitor or seen can be clipped, once each. */
export function clip(study: Study, lineId: string): Study {
  const line = study.log.find((l) => l.id === lineId) ?? refuse("no_such_line");
  if (!["reply", "watch", "look", "return"].includes(line.kind)) refuse("not_something_to_clip");
  if (study.notebook.evidence.some((e) => e.lineId === lineId)) refuse("already_clipped");
  if (study.notebook.evidence.length >= MOST_EVIDENCE) refuse("the_notebook_is_full");

  const { culture } = study;
  const about = line.about ?? "";
  const source =
    line.kind === "watch"
      ? `Watching ${culture.customs.find((c) => c.id === about)?.name ?? about}, day ${line.day}`
      : line.kind === "look"
        ? `${culture.sights.find((s) => s.id === about)?.name ?? about}, day ${line.day}`
        : `${culture.villagers.find((v) => v.id === about)?.name ?? about}, ${line.kind === "return" ? "the morning of day" : "day"} ${line.day}`;
  const [id, next] = numbered(study);
  const card = { id, lineId, day: line.day, source, text: line.text, note: "" };
  return withNotebook(next, { ...next.notebook, evidence: [...next.notebook.evidence, card] });
}

export function setEvidenceNote(study: Study, evidenceId: string, note: string): Study {
  if (!study.notebook.evidence.some((e) => e.id === evidenceId)) refuse("no_such_evidence");
  const text = noted(note);
  return withNotebook(study, { ...study.notebook, evidence: study.notebook.evidence.map((e) => (e.id === evidenceId ? { ...e, note: text } : e)) });
}

/** Throws a piece of evidence away, and takes it off every card and link it was pinned to. */
export function discardEvidence(study: Study, evidenceId: string): Study {
  if (!study.notebook.evidence.some((e) => e.id === evidenceId)) refuse("no_such_evidence");
  const without = (ids: string[]) => ids.filter((id) => id !== evidenceId);
  return withNotebook(study, {
    evidence: study.notebook.evidence.filter((e) => e.id !== evidenceId),
    cards: study.notebook.cards.map((c) => ({ ...c, evidence: without(c.evidence) })),
    links: study.notebook.links.map((l) => ({ ...l, evidence: without(l.evidence) })),
  });
}

/** Puts a card on the board for a thing, a person or an act. */
export function addCard(study: Study, card: { kind: BoardKind; name: string; note?: string }): Study {
  const name = tidy(card.name);
  if (name === "") refuse("needs_a_name");
  if (name.length > NAME_LENGTH) refuse("too_long");
  const note = noted(card.note ?? "");
  if (study.notebook.cards.length >= MOST_CARDS) refuse("the_notebook_is_full");
  const [id, next] = numbered(study);
  return withNotebook(next, { ...next.notebook, cards: [...next.notebook.cards, { id, kind: card.kind, name, note, evidence: [] }] });
}

/** Takes a card off the board, and its links with it. */
export function removeCard(study: Study, cardId: string): Study {
  if (!study.notebook.cards.some((c) => c.id === cardId)) refuse("no_such_card");
  return withNotebook(study, {
    ...study.notebook,
    cards: study.notebook.cards.filter((c) => c.id !== cardId),
    links: study.notebook.links.filter((l) => l.from !== cardId && l.to !== cardId),
  });
}

/** Joins two cards. The same two can be joined in more than one way, and in either direction. */
export function addLink(study: Study, link: { from: string; label: LinkLabel; to: string }): Study {
  const { cards, links } = study.notebook;
  if (!cards.some((c) => c.id === link.from) || !cards.some((c) => c.id === link.to)) refuse("no_such_card");
  if (link.from === link.to) refuse("a_card_cannot_link_to_itself");
  if (links.some((l) => l.from === link.from && l.label === link.label && l.to === link.to)) refuse("already_linked");
  if (links.length >= MOST_LINKS) refuse("the_notebook_is_full");
  const [id, next] = numbered(study);
  return withNotebook(next, { ...next.notebook, links: [...links, { id, from: link.from, label: link.label, to: link.to, evidence: [] }] });
}

export function removeLink(study: Study, linkId: string): Study {
  if (!study.notebook.links.some((l) => l.id === linkId)) refuse("no_such_link");
  return withNotebook(study, { ...study.notebook, links: study.notebook.links.filter((l) => l.id !== linkId) });
}

type Pinned = { card: string } | { link: string };

/** Changes the list of evidence pinned to one card or one link. */
function repin(study: Study, where: Pinned, change: (evidence: string[]) => string[]): Study {
  const { notebook } = study;
  if ("card" in where) {
    if (!notebook.cards.some((c) => c.id === where.card)) refuse("no_such_card");
    return withNotebook(study, { ...notebook, cards: notebook.cards.map((c) => (c.id === where.card ? { ...c, evidence: change(c.evidence) } : c)) });
  }
  if (!notebook.links.some((l) => l.id === where.link)) refuse("no_such_link");
  return withNotebook(study, { ...notebook, links: notebook.links.map((l) => (l.id === where.link ? { ...l, evidence: change(l.evidence) } : l)) });
}

/** Pins a piece of evidence to a card or a link, once. */
export function pin(study: Study, to: Pinned, evidenceId: string): Study {
  if (!study.notebook.evidence.some((e) => e.id === evidenceId)) refuse("no_such_evidence");
  return repin(study, to, (evidence) => (evidence.includes(evidenceId) ? refuse("already_pinned") : [...evidence, evidenceId]));
}

export function unpin(study: Study, from: Pinned, evidenceId: string): Study {
  return repin(study, from, (evidence) => evidence.filter((id) => id !== evidenceId));
}
