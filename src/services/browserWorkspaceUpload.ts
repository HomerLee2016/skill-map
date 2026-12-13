import type { SupabaseClient } from '@supabase/supabase-js';
import { ensureCloudWorkspace, listCloudWorkspaces, pushWorkspaceContent } from './cloudWorkspace';
import { hashContent, writeContentBase } from './contentSync';
import { listLocalWorkspaces, readLocalWorkspace } from './localWorkspaceStore';

/**
 * Backs up every workspace stored in this browser to the signed-in account (same key, same name).
 * Workspaces whose key already exists in the account are left alone (the normal sync handles those), and so is the one
 * that is open, because the sync is already working on it. Returns the keys that were uploaded.
 */
export async function uploadBrowserWorkspaces(client: SupabaseClient, userId: string, openKey: string | null): Promise<string[]> {
  const [browser, cloud] = await Promise.all([listLocalWorkspaces(), listCloudWorkspaces(client)]);
  const inCloud = new Set(cloud.map((entry) => entry.key));
  const uploaded: string[] = [];
  for (const entry of browser) {
    if (entry.key === openKey || inCloud.has(entry.key)) continue;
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
