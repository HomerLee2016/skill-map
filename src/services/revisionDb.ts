import Dexie, { type Table } from 'dexie';
import {
  getDowngradedProficiency,
  getNextProficiency,
  getNextRevisionTime,
  normalizeProficiency,
  shouldAdvanceRevision,
} from '../utils/proficiency';

export interface CompletedQuestionRecord {
  id?: number;
  question_name: string;
  options: string[];
  correct_answer: string;
  selected_answer?: string | null;
  correct?: number;
  explanation?: string | null;
  last_time: string;
  next_revision_time?: string | null;
  proficiency?: string | null;
  quiz_title: string;
  audio_track_url?: string | null;
  hash: string;
}

/** A record the user removed; kept so sync does not bring it back from another device. */
export interface DeletedRecordTombstone {
  hash: string;
  deleted_at: string;
}

export interface CompletedQuestionInsert {
  question_name: string;
  options: string[];
  correct_answer: string;
  last_time: string;
  proficiency?: string;
  quiz_title: string;
  selected_answer?: string;
  correct?: number;
  explanation?: string | null;
  question_id?: number;
  audio_track_url?: string;
}

import { deriveWorkspaceStorageKey, storageKeyForSavedSelection } from './workspaceKey';
import { readPersistedWorkspaceSelection } from '../utils/workspacePersistence';
import { createQuestionHash } from './questionHash';
import type { QuestionMove } from './questionProgress';

export { deriveWorkspaceStorageKey };

export class RevisionDexieStore extends Dexie {
  completed_questions!: Table<CompletedQuestionRecord, number>;
  deleted_records!: Table<DeletedRecordTombstone, string>;

  constructor(storageKey: string) {
    super(`skill-map-revision-db-${storageKey}`);
    this.version(1).stores({
      completed_questions: '++id, hash, quiz_title, next_revision_time, last_time, proficiency',
    });
    this.version(2).stores({
      completed_questions: '++id, hash, quiz_title, next_revision_time, last_time, proficiency',
      deleted_records: 'hash',
    });
  }
}

// Starts on the last opened workspace's store (not the default one), so the first paint and offline use show this device's own records.
let activeWorkspaceStorageKey = storageKeyForSavedSelection(readPersistedWorkspaceSelection());
/** The store the app opened with at startup (shown in Admin diagnostics). */
export const startupWorkspaceStorageKey = activeWorkspaceStorageKey;
export let revisionStore = new RevisionDexieStore(activeWorkspaceStorageKey);

export function getActiveWorkspaceStorageKey(): string {
  return activeWorkspaceStorageKey;
}

const changeListeners = new Set<() => void>();

/** Subscribe to local revision writes (used to trigger cloud sync). Returns an unsubscribe fn. */
export function onRevisionRecordsChanged(listener: () => void): () => void {
  changeListeners.add(listener);
  return () => { changeListeners.delete(listener); };
}

const pulledListeners = new Set<() => void>();

/** Subscribe to cloud sync rewriting the local records (so open pages re-read them). Returns an unsubscribe fn. */
export function onRevisionRecordsPulled(listener: () => void): () => void {
  pulledListeners.add(listener);
  return () => { pulledListeners.delete(listener); };
}

/** Sync wrote into the local store; unlike a local write this does not trigger another sync. */
export function notifyRevisionRecordsPulled(): void {
  pulledListeners.forEach((listener) => listener());
}

function notifyRevisionRecordsChanged(): void {
  changeListeners.forEach((listener) => listener());
}

export function setActiveWorkspaceStorageKey(workspacePath: string | null | undefined): void {
  setActiveWorkspaceStorageKeyDirect(deriveWorkspaceStorageKey(workspacePath));
}

/** For workspaces known only by their cloud key (opened on a device that never had the folder). */
export function setActiveWorkspaceStorageKeyDirect(nextStorageKey: string): void {
  if (nextStorageKey === activeWorkspaceStorageKey) {
    return;
  }

  activeWorkspaceStorageKey = nextStorageKey;
  revisionStore = new RevisionDexieStore(nextStorageKey);
}

/**
 * Saves one answer. `store` pins the write to the workspace the question belongs to: while a workspace switch is
 * loading, the open store already points at the new workspace, but the question on screen is still the old one's.
 */
export async function insertCompletedQuestion(entry: CompletedQuestionInsert, store: RevisionDexieStore = revisionStore): Promise<CompletedQuestionRecord> {
  const hash = createQuestionHash(entry.question_name, entry.options);

  const existing = entry.question_id != null
    ? await store.completed_questions.get(entry.question_id)
    : await store.completed_questions.where('hash').equals(hash).first();

  const isCorrect = entry.correct === 1;
  const currentProficiency = normalizeProficiency(existing?.proficiency ?? entry.proficiency);
  const shouldAdvance = shouldAdvanceRevision(existing?.next_revision_time ?? null, entry.last_time);
  const resolvedProficiency = normalizeProficiency(
    isCorrect && shouldAdvance
      ? getNextProficiency(currentProficiency)
      : isCorrect
        ? currentProficiency
        : getDowngradedProficiency(currentProficiency)
  );
  const nextRevisionTime = shouldAdvance
    ? getNextRevisionTime(entry.last_time, resolvedProficiency)
    : existing?.next_revision_time ?? getNextRevisionTime(entry.last_time, resolvedProficiency);

  const record: CompletedQuestionRecord = {
    id: existing?.id,
    question_name: entry.question_name,
    options: entry.options,
    correct_answer: entry.correct_answer,
    selected_answer: entry.selected_answer ?? null,
    correct: entry.correct ?? 0,
    explanation: entry.explanation ?? existing?.explanation ?? null,
    last_time: entry.last_time,
    next_revision_time: nextRevisionTime,
    proficiency: resolvedProficiency,
    quiz_title: existing?.quiz_title ?? entry.quiz_title,
    audio_track_url: entry.audio_track_url ?? existing?.audio_track_url ?? null,
    hash,
  };

  if (existing?.id != null) {
    const updatedRecord = { ...record, id: existing.id } as CompletedQuestionRecord;
    await store.completed_questions.put(updatedRecord);
    notifyRevisionRecordsChanged();
    return updatedRecord;
  }

  const newId = await store.completed_questions.add(record);
  notifyRevisionRecordsChanged();
  return { ...record, id: newId };
}

/**
 * A test was edited: records follow edited questions to their new text (so stars and next review survive) and move to
 * the test's new title. The old hash gets a tombstone, so sync drops the old cloud row and no duplicate appears.
 */
export async function applyTestEditToRevision(
  edit: { oldTitle: string | null; newTitle: string; moves: QuestionMove[] },
  store: RevisionDexieStore = revisionStore,
): Promise<number> {
  const now = new Date().toISOString();
  let moved = 0;
  await store.transaction('rw', store.completed_questions, store.deleted_records, async () => {
    for (const move of edit.moves) {
      const oldHash = createQuestionHash(move.from.question_name, move.from.options);
      const newHash = createQuestionHash(move.to.question_name, move.to.options);
      const rows = await store.completed_questions.where('hash').equals(oldHash).toArray();
      if (rows.length === 0 || (await store.completed_questions.where('hash').equals(newHash).count()) > 0) continue;
      const { id: _id, ...newest } = rows.reduce((a, b) => (Date.parse(b.last_time) > Date.parse(a.last_time) ? b : a));
      await store.completed_questions.bulkDelete(rows.map((row) => row.id as number));
      await store.completed_questions.add({
        ...newest,
        hash: newHash,
        question_name: move.to.question_name,
        options: move.to.options,
        correct_answer: move.to.correct_answer,
        explanation: move.to.explanation ?? newest.explanation ?? null,
        audio_track_url: move.to.audio_track_url ?? newest.audio_track_url ?? null,
        selected_answer: null,
        quiz_title: edit.newTitle,
      });
      await store.deleted_records.put({ hash: oldHash, deleted_at: now });
      moved += 1;
    }
    if (edit.oldTitle && edit.oldTitle !== edit.newTitle) {
      await store.completed_questions.where('quiz_title').equals(edit.oldTitle).modify({ quiz_title: edit.newTitle });
    }
  });
  notifyRevisionRecordsChanged();
  return moved;
}

/** Removes records by row id and leaves a tombstone per question so cloud sync deletes them everywhere. */
export async function deleteCompletedQuestions(ids: number[], store: RevisionDexieStore = revisionStore): Promise<number> {
  if (ids.length === 0) return 0;
  const deletedAt = new Date().toISOString();
  let removed = 0;
  await store.transaction('rw', store.completed_questions, store.deleted_records, async () => {
    const rows = (await store.completed_questions.bulkGet(ids)).filter((row): row is CompletedQuestionRecord => !!row);
    const hashes = [...new Set(rows.map((row) => row.hash))];
    // Dexie indexes `hash` non-uniquely; drop every row of the question, not just the selected one.
    const sameHash = hashes.length > 0 ? await store.completed_questions.where('hash').anyOf(hashes).primaryKeys() : [];
    await store.completed_questions.bulkDelete(sameHash);
    await store.deleted_records.bulkPut(hashes.map((hash) => ({ hash, deleted_at: deletedAt })));
    removed = hashes.length;
  });
  if (removed > 0) notifyRevisionRecordsChanged();
  return removed;
}

/**
 * Empties this device's revision records (and removal marks) for the workspace. Unlike `deleteCompletedQuestions`
 * it leaves no tombstones, so the cloud copy is untouched and a later sync pulls its records back down.
 */
export async function clearLocalRevisionData(store: RevisionDexieStore = revisionStore): Promise<number> {
  let cleared = 0;
  await store.transaction('rw', store.completed_questions, store.deleted_records, async () => {
    cleared = await store.completed_questions.count();
    await store.completed_questions.clear();
    await store.deleted_records.clear();
  });
  // A page re-read, not a local write: this must not start a sync that treats the empty store as news.
  notifyRevisionRecordsPulled();
  return cleared;
}

/**
 * The default (empty) workspace's store is a leftover on devices that used the app before workspaces were keyed;
 * it is never synced. These two helpers never touch the open store or any other workspace's store.
 */
async function openOldDefaultStore(): Promise<RevisionDexieStore | null> {
  const key = deriveWorkspaceStorageKey(null);
  if (key === activeWorkspaceStorageKey) return null;
  if (!(await Dexie.exists(`skill-map-revision-db-${key}`))) return null;
  return new RevisionDexieStore(key);
}

/** Records in the old default store; 0 when it is the open workspace or does not exist (never creates an empty store). */
export async function countOldDefaultRevisionRecords(): Promise<number> {
  const store = await openOldDefaultStore();
  if (!store) return 0;
  try {
    return await store.completed_questions.count();
  } finally {
    store.close();
  }
}

/** Clears the old default store (records and removal marks, no tombstones); returns how many records went. */
export async function clearOldDefaultRevisionRecords(): Promise<number> {
  const store = await openOldDefaultStore();
  if (!store) return 0;
  try {
    return await clearLocalRevisionData(store);
  } finally {
    store.close();
  }
}

export async function getCompletedQuestionsByQuiz(quizTitle: string): Promise<CompletedQuestionRecord[]> {
  return revisionStore.completed_questions.where('quiz_title').equals(quizTitle).toArray();
}

export async function getAllCompletedQuestions(store: RevisionDexieStore = revisionStore): Promise<CompletedQuestionRecord[]> {
  return store.completed_questions.orderBy('next_revision_time').toArray();
}

/** Every local revision record of one workspace by storage key (the active store, or a throwaway handle on another). */
export async function getCompletedQuestionsForKey(storageKey: string): Promise<CompletedQuestionRecord[]> {
  if (storageKey === activeWorkspaceStorageKey) return getAllCompletedQuestions();
  const store = new RevisionDexieStore(storageKey);
  try {
    return await store.completed_questions.toArray();
  } finally {
    store.close();
  }
}

export async function getDueRevisionQuestions(now: string = new Date().toISOString(), store: RevisionDexieStore = revisionStore): Promise<CompletedQuestionRecord[]> {
  return store.completed_questions.where('next_revision_time').belowOrEqual(now).toArray();
}

/** Due revision records of one workspace by storage key; 0 when this device holds none (never opens an empty DB). */
export async function getDueRevisionCountForKey(storageKey: string, now: string = new Date().toISOString()): Promise<number> {
  try {
    if (storageKey !== activeWorkspaceStorageKey && !(await Dexie.exists(`skill-map-revision-db-${storageKey}`))) return 0;
    const tempStore = new RevisionDexieStore(storageKey);
    try {
      return await tempStore.completed_questions.where('next_revision_time').belowOrEqual(now).count();
    } finally {
      tempStore.close();
    }
  } catch {
    return 0;
  }
}

export function getDueRevisionCountForWorkspace(workspacePath: string | null | undefined, now: string = new Date().toISOString()): Promise<number> {
  return getDueRevisionCountForKey(deriveWorkspaceStorageKey(workspacePath), now);
}

export async function exportRevisionData(store: RevisionDexieStore = revisionStore): Promise<string> {
  const records = await getAllCompletedQuestions(store);
  return JSON.stringify({
    version: 1,
    exportedAt: new Date().toISOString(),
    records,
  }, null, 2);
}

export async function importRevisionData(json: string): Promise<number> {
  const parsed = JSON.parse(json) as { records?: CompletedQuestionRecord[] };
  const records = Array.isArray(parsed.records) ? parsed.records : [];

  await revisionStore.transaction('rw', revisionStore.completed_questions, async () => {
    await revisionStore.completed_questions.clear();
    for (const record of records) {
      await revisionStore.completed_questions.put(record);
    }
  });

  notifyRevisionRecordsChanged();
  return records.length;
}

export interface RevisionStoreCount {
  storageKey: string;
  records: number;
  due: number;
}

/** Every revision store this browser holds, with its record and due counts (Admin diagnostics). */
export async function listRevisionStoreCounts(now: string = new Date().toISOString()): Promise<RevisionStoreCount[]> {
  const prefix = 'skill-map-revision-db-';
  const names = (await Dexie.getDatabaseNames()).filter((name) => name.startsWith(prefix)).sort();
  const counts: RevisionStoreCount[] = [];
  for (const name of names) {
    const storageKey = name.slice(prefix.length);
    const store = new RevisionDexieStore(storageKey);
    try {
      counts.push({
        storageKey,
        records: await store.completed_questions.count(),
        due: await store.completed_questions.where('next_revision_time').belowOrEqual(now).count(),
      });
    } finally {
      store.close();
    }
  }
  return counts;
}
