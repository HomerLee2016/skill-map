// The "Two copies found" step of a sync: spot the conflict, then apply the user's choice.
// Pure I/O, no React: the hook only wires state around these (mirrors contentSync.ts / contentSyncRun.ts).
import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchCloudWorkspace, pushWorkspaceContent } from './cloudWorkspace';
import { hashContent, clearContentBase, writeContentBase } from './contentSync';
import { runContentSync, type ContentSyncResult } from './contentSyncRun';
import { getAllCompletedQuestions } from './revisionDb';
import {
  replaceLocalWithRemote, replaceRemoteWithLocal, syncRevisionRecords,
  type RemoteRevisionState, type RevisionScope,
} from './revisionSync';
import { isSyncConflict, setCloudPreferred, summarizeSide, type ConflictChoice, type SideSummary } from './syncConflict';
import type { WorkspaceContent } from './workspaceTypes';

export interface ConflictSides {
  device: SideSummary;
  cloud: SideSummary;
}

/** The two sides when this device and the cloud both hold different data, otherwise null. */
export async function findSyncConflict(
  client: SupabaseClient,
  scope: RevisionScope,
  remote: RemoteRevisionState,
  content: WorkspaceContent | null,
): Promise<ConflictSides | null> {
  const [local, cloudContent] = await Promise.all([getAllCompletedQuestions(scope.store), fetchCloudWorkspace(client, scope.workspaceKey)]);
  const sides = { device: summarizeSide(content, local), cloud: summarizeSide(cloudContent, remote.records) };
  return isSyncConflict(sides.device, sides.cloud) ? sides : null;
}

export interface ChoiceContext {
  client: SupabaseClient;
  userId: string;
  scope: RevisionScope;
  remote: RemoteRevisionState;
  /** What this device holds (null when it works from the cloud copy). */
  content: WorkspaceContent | null;
  handle: FileSystemDirectoryHandle | null;
  ownTitles: ReadonlySet<string>;
  /** Called with the result of a content sync so the app can show what was pulled. */
  onContentSynced: (result: ContentSyncResult) => void;
}

type ChoiceHandler = (ctx: ChoiceContext) => Promise<void>;

/** Local records become an exact copy of the cloud's; this workspace shows its cloud copy from now on. */
const replaceWithCloud: ChoiceHandler = async ({ userId, scope, remote }) => {
  await replaceLocalWithRemote(scope, remote.records);
  setCloudPreferred(userId, scope.workspaceKey, true);
};

const choiceHandlers: Record<ConflictChoice, ChoiceHandler> = {
  cloud: replaceWithCloud,

  // Like a fresh device: as "cloud", plus the last-agreed hashes go. The caller also drops the folder link.
  'ignore-local': async (ctx) => {
    await replaceWithCloud(ctx);
    clearContentBase(ctx.userId, ctx.scope.workspaceKey);
  },

  device: async ({ client, userId, scope, remote, content, ownTitles }) => {
    await replaceRemoteWithLocal(client, scope, remote.records, ownTitles);
    if (content) {
      await pushWorkspaceContent(client, scope.workspaceKey, content, { prune: true });
      writeContentBase(userId, scope.workspaceKey, hashContent(content));
    }
    setCloudPreferred(userId, scope.workspaceKey, false);
  },

  merge: async ({ client, userId, scope, remote, content, handle, ownTitles, onContentSynced }) => {
    await syncRevisionRecords(client, scope, remote, ownTitles);
    if (content) {
      onContentSynced(await runContentSync({ client, userId, workspaceKey: scope.workspaceKey, local: content, handle }));
    }
    setCloudPreferred(userId, scope.workspaceKey, false);
  },
};

export const applyConflictChoice = (choice: ConflictChoice, ctx: ChoiceContext): Promise<void> => choiceHandlers[choice](ctx);
