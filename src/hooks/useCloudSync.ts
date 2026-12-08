import { useCallback, useEffect, useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useAuth } from '../contexts/AuthContext';
import { useWorkspace } from '../contexts/WorkspaceContext';
import {
  getActiveWorkspaceStorageKey,
  onRevisionRecordsChanged,
  revisionStore,
} from '../services/revisionDb';
import {
  adoptLegacyRevisionRecords,
  fetchRemoteRevisionState,
  syncRevisionRecords,
  type RemoteRevisionState,
  type RevisionScope,
} from '../services/revisionSync';
import { ensureCloudWorkspace } from '../services/cloudWorkspace';
import { resolveContentConflict, runContentSync, type ConflictChoice as ContentChoice } from '../services/contentSyncRun';
import type { ItemRef } from '../services/contentSync';
import { applyConflictChoice, findSyncConflict } from '../services/syncConflictRun';
import {
  isConflictResolved,
  isLegacyAdopted,
  markConflictResolved,
  markLegacyAdopted,
  type ConflictChoice,
  type SideSummary,
} from '../services/syncConflict';
import { useSyncReview, IgnoreLocalRequested } from './useSyncReview';
import { supabase } from '../lib/supabaseClient';
import type { WorkspaceContent } from '../services/workspaceTypes';
import type { LastSync, SyncTrigger } from '../utils/syncStatus';

const DEBOUNCE_MS = 2000;
const AUTO_SYNC_KEY = 'skill-map-auto-sync';

export interface PendingConflict {
  device: SideSummary;
  cloud: SideSummary;
}

/** One-time repair per workspace: pulls legacy cloud records that belong to this workspace's tests; returns the fresh cloud state. */
async function adoptLegacyOnce(
  client: SupabaseClient, userId: string, scope: RevisionScope, workspace: WorkspaceContent, remote: RemoteRevisionState,
): Promise<RemoteRevisionState> {
  if (isLegacyAdopted(userId, scope.workspaceKey)) return remote;
  const titles = new Set(workspace.tests.map((test) => test.title));
  if (titles.size === 0) return remote;
  await adoptLegacyRevisionRecords(client, scope, titles);
  markLegacyAdopted(userId, scope.workspaceKey);
  return fetchRemoteRevisionState(client, scope.workspaceKey);
}

function readAutoSync(): boolean {
  try {
    return localStorage.getItem(AUTO_SYNC_KEY) !== 'off';
  } catch {
    return true;
  }
}

/** Syncs the active workspace on sign-in / workspace change and on demand; after local revision writes when auto sync is on. */
export function useCloudSync() {
  const { user } = useAuth();
  const { workspace, workspaceKey, workspaceSelectionLabel, workspaceVersion, hasLocalContent, refreshWorkspace, selectedDirectoryHandle, applySyncedContent, recordVersions, detachToCloudCopy } = useWorkspace();
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState<PendingConflict | null>(null);
  /** Lessons, tests, roadmaps or folder trees changed on this device and in the cloud; nothing was overwritten. */
  const [contentConflicts, setContentConflicts] = useState<ItemRef[]>([]);
  const { review, askContentReview, buildRevisionGuard, cancelReview } = useSyncReview();
  const [autoSync, setAutoSyncState] = useState(readAutoSync);
  const [lastSync, setLastSync] = useState<LastSync | null>(null);
  const running = useRef(false);
  /** A conflict choice is being applied; syncs asked for meanwhile wait for it. */
  const resetting = useRef(false);
  const rerunAfter = useRef<SyncTrigger | null>(null);
  // The re-read done by "Sync now" bumps workspaceVersion, which queues a second sync; both belong to the manual press.
  const manualActive = useRef(false);
  const userId = user?.id ?? null;
  // A selected folder (or import) is the working copy; without one the cloud copy is shown, so nothing local to upload.
  const localContent = hasLocalContent ? workspace : null;
  const localContentRef = useRef(localContent);
  localContentRef.current = localContent;
  const workspaceKeyRef = useRef(workspaceKey);
  workspaceKeyRef.current = workspaceKey;
  const workspaceNameRef = useRef(workspaceSelectionLabel);
  workspaceNameRef.current = workspaceSelectionLabel;
  const workspaceRef = useRef(workspace);
  workspaceRef.current = workspace;
  const handleRef = useRef(selectedDirectoryHandle);
  handleRef.current = selectedDirectoryHandle;

  /** The workspace on screen and the local store must agree; while a switch is loading they do not. */
  const currentScope = useCallback(() => {
    const key = workspaceKeyRef.current;
    return key === getActiveWorkspaceStorageKey() ? { workspaceKey: key, store: revisionStore } : null;
  }, []);

  /** Titles of the open workspace's tests: only their revision records belong in its cloud copy. */
  const ownQuizTitles = useCallback(() => new Set(workspaceRef.current.tests.map((test) => test.title)), []);

  /**
   * Puts pulled content on screen AND into the refs now. A sync queued right behind this one starts before React has
   * re-rendered; reading the old content then would "push" the stale copy over what was just pulled.
   */
  const showSyncedContent = useCallback((next: typeof workspace) => {
    localContentRef.current = next;
    workspaceRef.current = next;
    applySyncedContent(next);
  }, [applySyncedContent]);

  /** Runs the sync asked for while another was busy. */
  const runQueuedSync = useCallback(() => {
    const queued = rerunAfter.current;
    if (!queued) return;
    rerunAfter.current = null;
    void runSyncRef.current(true, queued);
  }, []);

  /** Two-way sync of lessons, tests, roadmaps and folders; shows what was pulled and what conflicts. */
  const syncContent = useCallback(async (userId: string, key: string, content: WorkspaceContent) => {
    const result = await runContentSync({
      client: supabase!, userId, workspaceKey: key, local: content, handle: handleRef.current, workspaceName: workspaceNameRef.current,
      review: askContentReview,
    });
    recordVersions(result.versions);
    if (result.changed) showSyncedContent(result.content);
    setContentConflicts(result.conflicts);
    if (result.folderFailures.length > 0) throw new Error('Some changes from your account could not be written to the folder. Reconnect the folder and sync again.');
  }, [askContentReview, recordVersions, showSyncedContent]);

  const runSync = useCallback(async (pushContent: boolean, requested: SyncTrigger): Promise<void> => {
    const trigger = manualActive.current ? 'manual' : requested;
    if (!supabase || !userId) return;
    if (running.current || resetting.current) {
      // A switch mid-sync must not be dropped: run again for the new workspace once this one ends.
      rerunAfter.current = trigger;
      return;
    }
    const scope = currentScope();
    if (!scope) return; // loading; the workspaceVersion bump after the load syncs it
    const { workspaceKey: key } = scope;
    running.current = true;
    setIsSyncing(true);
    let ignoreRequested = false;
    try {
      await ensureCloudWorkspace(supabase, key, workspaceNameRef.current);
      const content = localContentRef.current;
      let remote = await fetchRemoteRevisionState(supabase, key);
      if (!isConflictResolved(userId, key)) {
        const sides = await findSyncConflict(supabase, scope, remote, content);
        if (sides) {
          setConflict(sides);
          return;
        }
        markConflictResolved(userId, key);
      }
      // After the conflict check so records adopted from the legacy pool do not read as a second copy.
      remote = await adoptLegacyOnce(supabase, userId, scope, workspaceRef.current, remote);
      const guard = buildRevisionGuard(userId, key);
      await syncRevisionRecords(supabase, scope, remote, ownQuizTitles(), guard);
      if (pushContent && content) await syncContent(userId, key, content);
      setError(null);
      setLastSync({ at: Date.now(), trigger });
    } catch (err) {
      if (err instanceof IgnoreLocalRequested) {
        ignoreRequested = true; // nothing was written; the reset runs once this sync has ended
      } else {
        console.error(err);
        setError(err instanceof Error ? err.message : 'Sync failed');
      }
    } finally {
      running.current = false;
      setIsSyncing(false);
      if (!rerunAfter.current) manualActive.current = false;
      if (ignoreRequested) {
        rerunAfter.current = null;
        void resolveConflictRef.current('ignore-local');
      } else {
        runQueuedSync();
      }
    }
  }, [userId, currentScope, ownQuizTitles, recordVersions, showSyncedContent, buildRevisionGuard, syncContent, runQueuedSync]);
  const runSyncRef = useRef(runSync);
  runSyncRef.current = runSync;

  /** Re-reads the folder (or the cloud copy on a phone) first so files added since it was loaded are uploaded / pulled in. */
  const syncNow = useCallback(async () => {
    manualActive.current = true;
    try {
      await refreshWorkspace();
    } catch (err) {
      console.error(err);
    }
    await runSync(true, 'manual');
    // A sync that bailed out early never reaches its finally block.
    if (!running.current && !rerunAfter.current) manualActive.current = false;
  }, [refreshWorkspace, runSync]);

  useEffect(() => {
    // Another workspace's pending conflict prompt no longer applies.
    setConflict(null);
    setContentConflicts([]);
    cancelReview();
    void runSync(true, 'workspace');
  }, [runSync, cancelReview, workspaceVersion]);

  const resolveConflictRef = useRef<(choice: ConflictChoice) => Promise<void>>(async () => {});
  const resolveConflict = useCallback(async (choice: ConflictChoice) => {
    const scope = currentScope();
    if (!supabase || !userId || !scope) return;
    const { workspaceKey: key } = scope;
    // Other syncs wait while the choice is applied; one that was asked for meanwhile runs afterwards.
    resetting.current = true;
    setIsSyncing(true);
    try {
      await ensureCloudWorkspace(supabase, key, workspaceNameRef.current);
      await applyConflictChoice(choice, {
        client: supabase, userId, scope,
        remote: await fetchRemoteRevisionState(supabase, key),
        content: localContentRef.current,
        handle: handleRef.current,
        ownTitles: ownQuizTitles(),
        onContentSynced: (result) => {
          recordVersions(result.versions);
          if (result.changed) showSyncedContent(result.content);
          setContentConflicts(result.conflicts);
        },
      });
      markConflictResolved(userId, key);
      setConflict(null);
      setError(null);
      if (choice === 'cloud') await refreshWorkspace();
      if (choice === 'ignore-local') await detachToCloudCopy();
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      resetting.current = false;
      setIsSyncing(false);
      runQueuedSync();
    }
  }, [userId, currentScope, runQueuedSync, refreshWorkspace, detachToCloudCopy, ownQuizTitles, recordVersions, showSyncedContent]);

  resolveConflictRef.current = resolveConflict;

  /** The user picks, per conflicting item, the cloud's version or this device's. */
  const resolveContent = useCallback(async (ref: ItemRef, choice: ContentChoice) => {
    const content = localContentRef.current;
    if (!supabase || !userId || !content) return;
    setIsSyncing(true);
    try {
      const next = await resolveContentConflict({ client: supabase, userId, workspaceKey: workspaceKeyRef.current, local: content, handle: handleRef.current, ref, choice });
      showSyncedContent(next);
      setContentConflicts((current) => current.filter((item) => item !== ref));
      setError(null);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Could not resolve the conflict');
    } finally {
      setIsSyncing(false);
    }
  }, [userId, showSyncedContent]);

  const setAutoSync = useCallback((value: boolean) => {
    setAutoSyncState(value);
    try {
      localStorage.setItem(AUTO_SYNC_KEY, value ? 'on' : 'off');
    } catch { /* storage unavailable; setting lasts for this session */ }
  }, []);

  useEffect(() => {
    if (!userId || !autoSync) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = onRevisionRecordsChanged(() => {
      clearTimeout(timer);
      timer = setTimeout(() => { void runSync(false, 'revision'); }, DEBOUNCE_MS);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [userId, autoSync, runSync]);

  return { syncNow, isSyncing, error, lastSync, autoSync, setAutoSync, conflict, resolveConflict, contentConflicts, resolveContent, review };
}
