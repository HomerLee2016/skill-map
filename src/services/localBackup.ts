import { downloadWorkspaceZip } from './workspaceExport';
import { exportRevisionData } from './revisionDb';
import { formatRevisionTimestamp } from '../utils/proficiency';
import type { WorkspaceContent } from './workspaceTypes';

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

/** Saves what this device holds before it is dropped: the workspace files as a zip (if any) and the revision records as JSON. */
export async function downloadLocalBackup(name: string, content: WorkspaceContent | null): Promise<void> {
  if (content) downloadWorkspaceZip(name, content);
  const data = await exportRevisionData();
  downloadBlob(new Blob([data], { type: 'application/json' }), `revision-data-${formatRevisionTimestamp()}.json`);
}
