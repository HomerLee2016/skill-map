import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useWorkspace } from '../contexts/WorkspaceContext';
import type { WorkspaceListEntry } from '../utils/workspaceList';
import { RemoveWorkspaceDialog } from './RemoveWorkspaceDialog';
import { WorkspaceMarkers } from './WorkspaceMarkers';

interface ManageWorkspacesDialogProps {
  entries: WorkspaceListEntry[];
  signedIn: boolean;
  onOpen: (entry: WorkspaceListEntry) => void;
  onDownload: (entry: WorkspaceListEntry) => void;
  onBrowse: () => void;
  onImportZip: () => void;
  onDuplicate: () => void;
  onMerge: () => void;
  onClose: () => void;
}

/** Everything about the workspace list in one place: open, rename, download, remove, add, duplicate and merge. */
export function ManageWorkspacesDialog({ entries, signedIn, onOpen, onDownload, onBrowse, onImportZip, onDuplicate, onMerge, onClose }: ManageWorkspacesDialogProps) {
  const { renameWorkspace, removeWorkspace } = useWorkspace();
  const [renamingKey, setRenamingKey] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<WorkspaceListEntry | null>(null);
  const cloudCount = entries.filter((entry) => entry.inCloud).length;
  const duplicateWhy = !signedIn ? 'Sign in to duplicate' : cloudCount < 1 ? 'Needs a workspace in your account' : null;
  const mergeWhy = !signedIn ? 'Sign in to merge' : cloudCount < 2 ? 'Needs two workspaces in your account' : null;

  useEffect(() => {
    if (removing) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (renamingKey) setRenamingKey(null);
      else onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, removing, renamingKey]);

  // Removing swaps this dialog for its confirm step (never two dialogs at once); cancelling comes back to the list.
  if (removing) {
    return (
      <RemoveWorkspaceDialog
        entry={removing}
        canDeleteCloud={signedIn}
        onCancel={() => setRemoving(null)}
        onConfirm={async (alsoCloud) => {
          await removeWorkspace({ key: removing.key, name: removing.name, local: removing.local, browser: removing.browser }, { alsoCloud });
          setRemoving(null);
        }}
      />
    );
  }

  const startRename = (entry: WorkspaceListEntry) => {
    setRenamingKey(entry.key);
    setDraft(entry.name);
    setError(null);
  };

  const saveRename = async (entry: WorkspaceListEntry) => {
    setBusy(true);
    setError(null);
    try {
      await renameWorkspace({ key: entry.key, name: entry.name, local: entry.local, browser: entry.browser, inCloud: entry.inCloud }, draft);
      setRenamingKey(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rename the workspace');
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Manage workspaces">
      <div className="modal-dialog manage-ws-dialog">
        <h3 className="modal-title">Manage workspaces</h3>
        {entries.length === 0 ? <p className="manage-ws-empty">No workspaces yet. Browse a folder, or import the Demo from the Sharing hub.</p> : (
          <ul className="manage-ws-list">
            {entries.map((entry) => (
              <li key={entry.key} className="manage-ws-row">
                {renamingKey === entry.key ? (
                  <form className="manage-ws-rename" onSubmit={(event) => { event.preventDefault(); void saveRename(entry); }}>
                    <input
                      className="modal-input"
                      value={draft}
                      onChange={(event) => { setDraft(event.target.value); setError(null); }}
                      maxLength={200}
                      autoFocus
                      aria-label={`New name for ${entry.name}`}
                      spellCheck={false}
                    />
                    <div className="manage-ws-rename-actions">
                      <button type="button" className="modal-btn-cancel" onClick={() => setRenamingKey(null)} disabled={busy}>Cancel</button>
                      <button type="submit" className="modal-btn-save" disabled={busy || !draft.trim()}>{busy ? 'Saving…' : 'Save name'}</button>
                    </div>
                    {error ? <p className="ce-error" role="alert">{error}</p> : null}
                  </form>
                ) : (
                  <>
                    <button type="button" className="manage-ws-open" onClick={() => onOpen(entry)} title={`Open ${entry.name}`}>
                      <span className="manage-ws-name">{entry.name}</span>
                      <WorkspaceMarkers entry={entry} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => startRename(entry)}
                      disabled={Boolean(entry.local)}
                      aria-label={`Rename ${entry.name}`}
                      title={entry.local ? "A folder workspace takes the folder's name" : `Rename ${entry.name}`}
                    >
                      ✏️
                    </button>
                    <button type="button" className="icon-btn" onClick={() => onDownload(entry)} aria-label={`Download ${entry.name} as ZIP`} title={`Download ${entry.name} as ZIP`}>⬇️</button>
                    <button type="button" className="icon-btn icon-btn--danger" onClick={() => setRemoving(entry)} aria-label={`Remove ${entry.name}`} title={`Remove ${entry.name}`}>🗑️</button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="manage-ws-actions">
          <div className="manage-ws-action"><button type="button" className="toolbar-btn" onClick={onBrowse}>+ Browse from local</button></div>
          <div className="manage-ws-action"><button type="button" className="toolbar-btn" onClick={onImportZip}>+ Import .zip</button></div>
          <div className="manage-ws-action">
            <button type="button" className="toolbar-btn" onClick={onDuplicate} disabled={duplicateWhy !== null}>⧉ Duplicate workspace…</button>
            {duplicateWhy ? <span className="manage-ws-why">{duplicateWhy}</span> : null}
          </div>
          <div className="manage-ws-action">
            <button type="button" className="toolbar-btn" onClick={onMerge} disabled={mergeWhy !== null}>⇄ Merge workspaces…</button>
            {mergeWhy ? <span className="manage-ws-why">{mergeWhy}</span> : null}
          </div>
        </div>
        <div className="modal-actions">
          <button type="button" className="modal-btn-cancel" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
