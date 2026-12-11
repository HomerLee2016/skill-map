import { useState } from 'react';

interface IgnoreDeviceConfirmProps {
  busy?: boolean;
  /** Revision records this device holds, when known. */
  recordCount?: number;
  onBack: () => void;
  onConfirm: () => void;
  /** Saves what this device holds (workspace zip + revision JSON) before it is dropped. */
  onDownloadBackup: () => Promise<void>;
}

/** Confirm step of "Ignore this device": what is lost, what stays, an optional backup, then the one red button. */
export function IgnoreDeviceConfirm({ busy = false, recordCount, onBack, onConfirm, onDownloadBackup }: IgnoreDeviceConfirmProps) {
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

  return (
    <>
      <h3 className="modal-title">Ignore this device's data?</h3>
      <p className="remove-warning">
        This browser will start fresh from your cloud account. What this browser holds is dropped
        ({recordCount === undefined ? 'its revision records' : `${recordCount} revision records`}, its link to a local folder),
        so anything that is only on this device is lost.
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
        <button type="button" className="toolbar-btn" disabled={busy} onClick={onBack}>Cancel</button>
        <button type="button" className="toolbar-btn toolbar-btn--danger" disabled={busy} onClick={onConfirm}>
          {busy ? 'Working…' : 'Ignore this device'}
        </button>
      </div>
    </>
  );
}
