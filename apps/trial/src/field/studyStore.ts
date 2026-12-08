// Where the page keeps field studies: the page's database when there is one, otherwise memory.
// A study is saved in parts (a core, the notebook, one talk for each villager, one log for each day) so that
// no saved document comes near the size one may have. Only the parts that changed are written.
import type { Culture } from "@fieldwork/contracts";
import { fromSaved, type Study, toSaved } from "@fieldwork/study";

export interface LoadedStudies {
  /** Every saved study that could be read, by culture id. */
  studies: Record<string, Study>;
  /** Ids of cultures whose blind play was ended on the bench. */
  revealed: string[];
  /** False when nothing could be read. What is saved must then not be written over. */
  ok: boolean;
}

export interface StudyStore {
  /** False when nothing outlives this visit. */
  readonly durable: boolean;
  load(cultures: Culture[]): Promise<LoadedStudies>;
  /** Writes the parts of the study that differ from `before`; all of it when `before` is null. */
  save(study: Study, before: Study | null): Promise<void>;
  remove(cultureId: string): Promise<void>;
}

export function memoryStudyStore(): StudyStore {
  const studies = new Map<string, Study>();
  return {
    durable: false,
    load: async () => ({ studies: Object.fromEntries(studies), revealed: [], ok: true }),
    save: async (study) => void studies.set(study.cultureId, study),
    remove: async (cultureId) => void studies.delete(cultureId),
  };
}

interface Doc {
  get(): Promise<{ exists: boolean; data(): Record<string, unknown> | undefined }>;
  set(data: Record<string, unknown>): Promise<void>;
  delete(): Promise<void>;
}
interface Db {
  doc(path: string): Doc;
  collection(name: string): { doc(id: string): Doc; get(): Promise<{ docs: { id: string; data(): Record<string, unknown> | undefined }[] }> };
}

const LOAD_LIMIT_MS = 10_000;
const TALK = "__talk__";
const LOG = "__log__";
const NOTEBOOK = "__notebook";

/** The documents a study is saved as, by document id. A talk is its own document; a day's lines sit under `lines`. */
function documents(study: Study): Record<string, Record<string, unknown>> {
  const parts = toSaved(study);
  const id = study.cultureId;
  const docs: Record<string, Record<string, unknown>> = { [id]: parts.core, [`${id}${NOTEBOOK}`]: parts.notebook };
  for (const [villagerId, talk] of Object.entries(parts.talks)) docs[`${id}${TALK}${villagerId}`] = talk as Record<string, unknown>;
  for (const [day, lines] of Object.entries(parts.logs)) docs[`${id}${LOG}${day}`] = { lines };
  return docs;
}

function dbStore(db: Db): StudyStore {
  const read = async (cultures: Culture[]): Promise<LoadedStudies> => {
    const [all, revealedDoc] = await Promise.all([db.collection("studies").get(), db.doc("meta/revealed").get()]);
    const docs = new Map(all.docs.map((doc) => [doc.id, doc.data()]));
    const studies: Record<string, Study> = {};
    for (const culture of cultures) {
      const talks: Record<string, unknown> = {};
      const logs: Record<string, unknown> = {};
      for (const [id, data] of docs) {
        if (id.startsWith(`${culture.id}${TALK}`)) talks[id.slice(culture.id.length + TALK.length)] = data;
        if (id.startsWith(`${culture.id}${LOG}`)) logs[id.slice(culture.id.length + LOG.length)] = data?.lines;
      }
      // Anything that no longer fits is left out by the study library; a study with no usable core is skipped.
      const study = fromSaved({ core: docs.get(culture.id), notebook: docs.get(`${culture.id}${NOTEBOOK}`), talks, logs }, culture);
      if (study) studies[culture.id] = study;
    }
    const ids = revealedDoc.exists ? revealedDoc.data()?.cultures : [];
    const revealed = Array.isArray(ids) ? ids.filter((id): id is string => cultures.some((c) => c.id === id)) : [];
    return { studies, revealed, ok: true };
  };

  // One write at a time per document, in the order asked, as the database requires.
  const tails = new Map<string, Promise<void>>();
  const inOrder = (path: string, write: () => Promise<void>): Promise<void> => {
    const next = (tails.get(path) ?? Promise.resolve()).catch(() => {}).then(write);
    tails.set(path, next);
    return next;
  };
  const unread = (): LoadedStudies => ({ studies: {}, revealed: [], ok: false });

  return {
    durable: true,
    load: (cultures) =>
      Promise.race([read(cultures), new Promise<LoadedStudies>((resolve) => setTimeout(() => resolve(unread()), LOAD_LIMIT_MS))]).catch(unread),
    save: async (study, before) => {
      const now = documents(study);
      const then = before ? documents(before) : {};
      const changed = Object.entries(now).filter(([id, data]) => JSON.stringify(data) !== JSON.stringify(then[id]));
      await Promise.all(changed.map(([id, data]) => inOrder(`studies/${id}`, () => db.doc(`studies/${id}`).set(data))));
    },
    remove: async (cultureId) => {
      const all = await db.collection("studies").get();
      const mine = all.docs.map((doc) => doc.id).filter((id) => id === cultureId || id.startsWith(`${cultureId}__`));
      await Promise.all(mine.map((id) => inOrder(`studies/${id}`, () => db.doc(`studies/${id}`).delete())));
    },
  };
}

/** The database-backed store when the page runtime offers one, otherwise memory. */
export async function connectStudyStore(claude: unknown): Promise<StudyStore> {
  try {
    const db = (await (claude as { use?: (name: string) => Promise<unknown> } | undefined)?.use?.("db")) as Db | null | undefined;
    if (db && typeof db.doc === "function" && typeof db.collection === "function") return dbStore(db);
  } catch {
    // fall through to memory
  }
  return memoryStudyStore();
}
