import { useState } from 'react';
import { createPortal } from 'react-dom';
import type { PendingConflict } from '../hooks/useCloudSync';
import type { ConflictChoice, SideSummary } from '../services/syncConflict';

interface SyncConflictDialogProps {
  conflict: PendingConflict;
  busy: boolean;
  onChoose: (choice: ConflictChoice) => void;
  /** Saves what this device holds (workspace zip + revision JSON) before it is dropped. */
  onDownloadBackup: () => Promise<void>;
}

function SideColumn({ title, side }: { title: string; side: SideSummary }) {
  return (
    <div className="sync-conflict-side">
      <strong>{title}</strong>
      <ul>
        <li>{side.questions} questions</li>
        <li>{side.stars} ⭐ total</li>
        <li>{side.lessons} lessons · {side.tests} tests · {side.roadmaps} roadmaps</li>
      </ul>
    </div>
  );
}

/** Shown once per device when this device and the cloud both hold data that differs. */
export function SyncConflictDialog({ conflict, busy, onChoose, onDownloadBackup }: SyncConflictDialogProps) {
  const [confirmingIgnore, setConfirmingIgnore] = useState(false);
  const [backupError, setBackupError] = useState(false);
  const [backedUp, setBackedUp] = useState(false);

  const backup = async () => {
    setBackupError(false);
    try {
      await onDownloadBackup();
      setBackedUp(true);
    } catch (error) {
      console.error(error);
      setBackupError(true);
    }
  };

  return createPortal(
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-dialog sync-conflict-dialog">
        {confirmingIgnore ? (
          <>
            <h3 className="modal-title">Ignore this device's data?</h3>
            <p className="remove-warning">
              This browser will start fresh from your cloud account. What this browser holds is dropped ({conflict.device.questions} revision records, its link to a local folder), so anything that is only on this device is lost.
            </p>
            <p className="remove-warning">
              Kept: your cloud account, the files inside any folder on your computer (they are not deleted), and your sign-in.
            </p>
            <div className="modal-actions sync-conflict-backup">
              <button type="button" className="toolbar-btn" disabled={busy} onClick={() => { void backup(); }}>
                {backedUp ? 'Download backup again' : 'Download backup first'}
              </button>
            </div>
            {backedUp ? <p className="modal-link-empty">Backup downloaded.</p> : null}
            {backupError ? <p className="remove-warning remove-warning--danger">Could not create the backup. Nothing was changed.</p> : null}
            <div className="modal-actions sync-conflict-confirm-actions">
              <button type="button" className="toolbar-btn" disabled={busy} onClick={() => setConfirmingIgnore(false)}>
                Cancel
              </button>
              <button type="button" className="toolbar-btn toolbar-btn--danger" disabled={busy} onClick={() => onChoose('ignore-local')}>
                {busy ? 'Working…' : 'Ignore this device'}
              </button>
            </div>
          </>
        ) : (
          <>
            <h3 className="modal-title">Two copies found</h3>
            <p>This device and your cloud account both have progress. Which one should be kept?</p>
            <div className="sync-conflict-sides">
              <SideColumn title="This device" side={conflict.device} />
              <SideColumn title="Cloud account" side={conflict.cloud} />
            </div>
            <div className="modal-actions">
              <button type="button" className="toolbar-btn toolbar-btn--primary" disabled={busy} onClick={() => onChoose('merge')}>
                Merge both (newest wins)
              </button>
              <button type="button" className="toolbar-btn" disabled={busy} onClick={() => onChoose('cloud')}>
                Keep cloud
              </button>
              <button type="button" className="toolbar-btn" disabled={busy} onClick={() => onChoose('device')}>
                Keep this device
              </button>
            </div>
            <div className="modal-actions sync-conflict-more">
              <button type="button" className="toolbar-btn" disabled={busy} onClick={() => setConfirmingIgnore(true)}>
                Ignore this device…
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
