import type { CloudWorkspaceInfo } from '../services/cloudWorkspace';
import { deriveWorkspaceStorageKey } from '../services/workspaceKey';
import type { WorkspaceHistoryEntryWithPendingCount } from './workspacePersistence';

export interface WorkspaceListEntry {
  key: string;
  name: string;
  /** Folder entry kept on this device (has a stored folder handle). */
  local?: { name: string; path: string };
  inCloud: boolean;
  /** Stored inside this browser (works without a folder or an account). */
  browser?: boolean;
  pendingCount?: number;
}

/** One row per workspace: this device's recent folders merged with the user's cloud workspaces (same key = same workspace). */
export function mergeWorkspaceLists(
  history: WorkspaceHistoryEntryWithPendingCount[],
  cloud: CloudWorkspaceInfo[],
  dueCounts: Record<string, number> = {},
  browser: Array<{ key: string; name: string }> = [],
): WorkspaceListEntry[] {
  const byKey = new Map<string, WorkspaceListEntry>();
  for (const entry of history) {
    const key = deriveWorkspaceStorageKey(entry.path);
    byKey.set(key, { key, name: entry.name, local: { name: entry.name, path: entry.path }, inCloud: false, pendingCount: entry.pendingCount });
  }
  const bundledKey = deriveWorkspaceStorageKey(null);
  for (const workspace of cloud) {
    // The bundled demo also has a cloud row (it holds revision progress); it is not a workspace to pick or delete.
    if (workspace.key === bundledKey) continue;
    const existing = byKey.get(workspace.key);
    if (existing) existing.inCloud = true;
    else byKey.set(workspace.key, { key: workspace.key, name: workspace.name, inCloud: true });
  }
  for (const workspace of browser) {
    const existing = byKey.get(workspace.key);
    if (existing) existing.browser = true;
    else byKey.set(workspace.key, { key: workspace.key, name: workspace.name, inCloud: false, browser: true });
  }
  // The badge is the due-revision count for the workspace key, so cloud-only entries (no folder on this device) get one too.
  return [...byKey.values()].map((entry) => {
    const pendingCount = dueCounts[entry.key] ?? entry.pendingCount;
    return pendingCount === undefined ? entry : { ...entry, pendingCount };
  });
}

/**
 * Hover text for the local-folder marker. Browsers only hand a page the folder's name, never its full location,
 * so a bare name gets a note saying so; a path that was kept in full is shown as it is.
 */
export function localFolderTitle(local: { name: string; path: string }): string {
  const location = local.path || local.name;
  const isFullPath = /[\\/]/.test(location);
  return isFullPath
    ? `Linked to local folder: ${location}`
    : `Linked to local folder: ${location} (the browser shares only the folder name, not its full path)`;
}

export const MAX_WORKSPACE_NAME = 200;

/** `name`, or `name 2`, `name 3`... when that name is already taken (case-insensitive, trimmed). */
export function uniqueWorkspaceName(name: string, taken: readonly string[]): string {
  const base = name.trim().slice(0, MAX_WORKSPACE_NAME) || 'Workspace';
  const used = new Set(taken.map((value) => value.trim().toLowerCase()));
  if (!used.has(base.toLowerCase())) return base;
  for (let number = 2; ; number += 1) {
    const candidate = `${base} ${number}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
}

/** Why a typed name cannot be used for a rename, or null when it is fine. `taken` holds the other workspaces' names. */
export function workspaceNameProblem(name: string, taken: readonly string[]): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Type a name.';
  if (trimmed.length > MAX_WORKSPACE_NAME) return `Use at most ${MAX_WORKSPACE_NAME} characters.`;
  if (taken.some((value) => value.trim().toLowerCase() === trimmed.toLowerCase())) return 'Another workspace already has this name.';
  return null;
}
