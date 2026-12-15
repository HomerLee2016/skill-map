/** Storage key for a workspace folder name; no Dexie import so pure helpers and their tests can use it. */
function simpleHash(input: string): string {
  let hash = 0;
  for (let index = 0; index < input.length; index += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(index);
    hash |= 0;
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function deriveWorkspaceStorageKey(workspacePath: string | null | undefined): string {
  const normalized = (workspacePath ?? '').trim().toLowerCase();
  const seed = normalized || 'default-workspace';
  return `workspace-${simpleHash(seed)}`;
}

export const DEMO_WORKSPACE_NAME = 'Demo';
export const DEMO_WORKSPACE_DESCRIPTION = 'A small sample workspace: a few roadmaps, lessons and tests to try the app with.';

/** The revision-store key of the workspace saved as the last selection, so a reload opens this device's own records at once. */
export function storageKeyForSavedSelection(selection: { name: string; path: string; cloudKey?: string } | null): string {
  if (!selection) return deriveWorkspaceStorageKey(null);
  if (selection.cloudKey) return selection.cloudKey;
  return deriveWorkspaceStorageKey(selection.path || selection.name);
}

/**
 * A browser/cloud workspace whose copy could not be read opens the empty default workspace (and its store) instead.
 * While sign-in is still being restored, or the network is down, the cloud copy simply is not reachable, so that fallback
 * must not happen: otherwise a cold start (or offline use) shows the default store's records, or 0, instead of the last workspace's.
 */
export function shouldFallBackToDefaultWorkspace({ keyed, hasCopy, unreachable }: { keyed: boolean; hasCopy: boolean; unreachable: boolean }): boolean {
  return keyed && !hasCopy && !unreachable;
}
