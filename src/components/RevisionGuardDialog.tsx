import { useState } from 'react';
import { createPortal } from 'react-dom';
import { IgnoreDeviceConfirm } from './IgnoreDeviceConfirm';
import { SplitPicker } from './SplitPicker';
import type { RevisionChangeRow, RevisionChangeKey } from '../services/revisionGuard';

interface RevisionGuardDialogProps {
  rows: RevisionChangeRow[];
  /** The blocked rows and whether to remember them, or `null` to skip the revision sync. */
  onDone: (answer: { blocked: Set<RevisionChangeKey>; remember: boolean } | null) => void;
  /** Drops this device's data and syncs from the cloud only; the pending sync is abandoned. */
  onIgnoreLocal: () => void;
  onDownloadBackup: () => Promise<void>;
}

const UNKNOWN_QUIZ = 'Other questions';
const tagOf = (row: RevisionChangeRow) => `${row.op === 'insert' ? 'add' : 'delete'} · ${row.direction === 'cloud' ? 'cloud' : 'device'}`;

/** A sync that would add or delete many revision rows: same left | right picker; left rows are blocked. */
export function RevisionGuardDialog({ rows, onDone, onIgnoreLocal, onDownloadBackup }: RevisionGuardDialogProps) {
  const [keep, setKeep] = useState(() => new Set(rows.map((row) => row.key)));
  const [remember, setRemember] = useState(true);
  const [confirmingIgnore, setConfirmingIgnore] = useState(false);
  const items = rows.map((row) => ({ key: row.key, label: row.label, tag: tagOf(row), group: row.quiz || UNKNOWN_QUIZ }));
  const blocked = rows.filter((row) => !keep.has(row.key)).map((row) => row.key);
  const groups = [...new Set(items.map((item) => item.group))].sort();
  const inserts = rows.filter((row) => row.op === 'insert').length;
  const deletes = rows.length - inserts;

  return createPortal(
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal-dialog split-review-dialog">
        {confirmingIgnore ? (
          <IgnoreDeviceConfirm onBack={() => setConfirmingIgnore(false)} onConfirm={onIgnoreLocal} onDownloadBackup={onDownloadBackup} />
        ) : (
          <>
            <h3 className="modal-title">Large revision change</h3>
            <p>This sync would add {inserts} and delete {deletes} revision rows. Nothing has been written yet. Move any row to the left to block it.</p>
            <SplitPicker items={items} keep={keep} onChange={setKeep} groups={groups} leftTitle="Blocked" rightTitle="Applying" />
            <label className="split-review-remember">
              <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
              Remember blocked rows for this workspace (future syncs will not touch them)
            </label>
            <div className="modal-actions split-review-actions">
              <div className="split-review-main">
                <button type="button" className="modal-btn-cancel" onClick={() => setKeep(new Set(rows.map((row) => row.key)))}>Reset</button>
                <button type="button" className="modal-btn-cancel" onClick={() => onDone(null)}>Cancel</button>
                <button type="button" className="modal-btn-save" onClick={() => onDone({ blocked: new Set(blocked), remember })}>Apply my choices</button>
              </div>
              <button type="button" className="toolbar-btn split-review-ignore" onClick={() => setConfirmingIgnore(true)}>Ignore this device…</button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
