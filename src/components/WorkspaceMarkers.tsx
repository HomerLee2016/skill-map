import { localFolderTitle, type WorkspaceListEntry } from '../utils/workspaceList';

/** Where a workspace is kept: 📁 a folder on this device, ☁ your account, ☁✕ only in this browser (not backed up). */
export function WorkspaceMarkers({ entry }: { entry: WorkspaceListEntry }) {
  return (
    <>
      {entry.local ? <span className="top-bar-workspace-local" title={localFolderTitle(entry.local)}>📁</span> : null}
      {entry.browser && !entry.inCloud ? (
        <span className="top-bar-workspace-cloud top-bar-workspace-cloud--off" role="img" aria-label="Not backed up: stored only in this browser" title="Not backed up: stored only in this browser. Sign in to save it to your account.">
          ☁<span className="top-bar-workspace-cloud-x" aria-hidden="true">✕</span>
        </span>
      ) : null}
      {entry.inCloud ? <span className="top-bar-workspace-cloud" title="Saved in your account">☁</span> : null}
      {typeof entry.pendingCount === 'number' ? <span className="top-bar-workspace-badge">{entry.pendingCount}</span> : null}
    </>
  );
}
