import type { SupabaseClient } from '@supabase/supabase-js';
import { ensureCloudWorkspace, listCloudWorkspaces, pushWorkspaceContent } from './cloudWorkspace';
import { hashContent, writeContentBase } from './contentSync';
import { listLocalWorkspaces, readLocalWorkspace } from './localWorkspaceStore';

/**
 * Backs up every workspace stored in this browser to the signed-in account (same key, same name).
 * Workspaces whose key already exists in the account are left alone (the normal sync handles those), and so is the one
 * that is open (or about to be restored as the open one), because the sync is working on it and a second writer would
 * make it see a half-uploaded copy. Returns the keys that were uploaded.
 */
export async function uploadBrowserWorkspaces(client: SupabaseClient, userId: string, isOpen: (key: string) => boolean): Promise<string[]> {
  const [browser, cloud] = await Promise.all([listLocalWorkspaces(), listCloudWorkspaces(client)]);
  const inCloud = new Set(cloud.map((entry) => entry.key));
  const uploaded: string[] = [];
  for (const entry of browser) {
    // Asked again for every workspace: the user may open one while the others are being uploaded.
    if (isOpen(entry.key) || inCloud.has(entry.key)) continue;
    const record = await readLocalWorkspace(entry.key);
    if (!record) continue;
    try {
      await ensureCloudWorkspace(client, entry.key, record.name);
      await pushWorkspaceContent(client, entry.key, record.content);
      // The cloud now holds exactly this content, so the next sync sees no difference.
      writeContentBase(userId, entry.key, hashContent(record.content));
      uploaded.push(entry.key);
    } catch (error) {
      // One failure must not stop the others; it is retried at the next sign-in.
      console.error(`Could not back up "${record.name}" to your account`, error);
    }
  }
  return uploaded;
}
