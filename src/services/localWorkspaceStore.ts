import Dexie, { type Table } from 'dexie';
import type { WorkspaceContent } from './workspaceTypes';

/** A workspace kept inside this browser (IndexedDB): lessons, tests, roadmaps, folder trees and guide, all in one record. */
export interface LocalWorkspaceRecord {
  key: string;
  name: string;
  content: WorkspaceContent;
  updatedAt: string;
}

export interface LocalWorkspaceInfo {
  key: string;
  name: string;
}

class LocalWorkspaceDb extends Dexie {
  workspaces!: Table<LocalWorkspaceRecord, string>;

  constructor() {
    super('skill-map-local-workspaces');
    this.version(1).stores({ workspaces: 'key, updatedAt' });
  }
}

let db: LocalWorkspaceDb | null = null;
function open(): LocalWorkspaceDb {
  db ??= new LocalWorkspaceDb();
  return db;
}

/** Browser workspaces get their own kind of key, so they never collide with a folder name or a cloud key. */
export function newLocalWorkspaceKey(random: () => string = () => crypto.randomUUID()): string {
  return `local-${random().replace(/-/g, '').slice(0, 16)}`;
}

export function isLocalWorkspaceKey(key: string): boolean {
  return key.startsWith('local-');
}

export async function listLocalWorkspaces(): Promise<LocalWorkspaceInfo[]> {
  const rows = await open().workspaces.orderBy('updatedAt').reverse().toArray();
  return rows.map(({ key, name }) => ({ key, name }));
}

export async function readLocalWorkspace(key: string): Promise<LocalWorkspaceRecord | null> {
  return (await open().workspaces.get(key)) ?? null;
}

/** Writes (or replaces) one workspace's whole content. */
export async function saveLocalWorkspace(key: string, name: string, content: WorkspaceContent): Promise<void> {
  await open().workspaces.put({ key, name, content, updatedAt: new Date().toISOString() });
}

/** Changes only the display name; the key (and so the revision records) stays. */
export async function renameLocalWorkspace(key: string, name: string): Promise<void> {
  await open().workspaces.update(key, { name: name.trim().slice(0, 200) });
}

/** Creates a new browser workspace from content (a Demo copy, a zip import) and returns its key. */
export async function createLocalWorkspace(name: string, content: WorkspaceContent): Promise<LocalWorkspaceInfo> {
  const info = { key: newLocalWorkspaceKey(), name: name.trim().slice(0, 200) || 'Local workspace' };
  await saveLocalWorkspace(info.key, info.name, content);
  return info;
}

export async function deleteLocalWorkspace(key: string): Promise<void> {
  await open().workspaces.delete(key);
}

/** Replaces a roadmap by id (or adds it); pure, so the editing code and the tests share it. */
export function withRoadmap(content: WorkspaceContent, roadmap: WorkspaceContent['roadmaps'][number]): WorkspaceContent {
  const exists = content.roadmaps.some((entry) => entry.id === roadmap.id);
  return { ...content, roadmaps: exists ? content.roadmaps.map((entry) => (entry.id === roadmap.id ? roadmap : entry)) : [...content.roadmaps, roadmap] };
}

/** Replaces the folder tree of lessons or tests; pure. */
export function withStructure(content: WorkspaceContent, folder: 'lessons' | 'tests', structure: WorkspaceContent['lessonStructure'] | WorkspaceContent['testsStructure']): WorkspaceContent {
  return folder === 'lessons'
    ? { ...content, lessonStructure: structure as WorkspaceContent['lessonStructure'] }
    : { ...content, testsStructure: structure as WorkspaceContent['testsStructure'] };
}
