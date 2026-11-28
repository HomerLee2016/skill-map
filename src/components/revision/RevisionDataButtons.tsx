import { useRef, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { clearLocalRevisionData, exportRevisionData, importRevisionData } from '../../services/revisionDb';
import { formatRevisionTimestamp } from '../../utils/proficiency';
import { PopoverMenu } from '../sharing/PopoverMenu';
import { ClearLocalRevisionDialog } from './ClearLocalRevisionDialog';

const KebabIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg>
);

/** Kebab menu of the Learnt Summary card: remove records, import, export, clear local data. */
export function RevisionDataButtons({ onImported, recordCount, onStartRemove }: { onImported: () => Promise<void>; recordCount: number; onStartRemove: () => void }) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { user } = useAuth();
  const [confirmingClear, setConfirmingClear] = useState(false);

  const exportData = async () => {
    try {
      const data = await exportRevisionData();
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `revision-data-${formatRevisionTimestamp()}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error(error);
      window.alert('Failed to export revision data.');
    }
  };

  return (
    <>
      <PopoverMenu label="More actions" icon={<KebabIcon />} align="right" closeOnSelect>
        <div className="menu-list">
          <button type="button" className="menu-list-item" disabled={recordCount === 0} onClick={onStartRemove}>Remove records</button>
          <button type="button" className="menu-list-item" onClick={() => fileInputRef.current?.click()}>Import revision data</button>
          <button type="button" className="menu-list-item" onClick={() => { void exportData(); }}>Export revision data</button>
          <button
            type="button"
            className="menu-list-item"
            disabled={recordCount === 0}
            title="Remove this device's revision records for the open workspace (the cloud copy is not changed)"
            onClick={() => setConfirmingClear(true)}
          >
            Remove local data
          </button>
        </div>
      </PopoverMenu>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        style={{ display: 'none' }}
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          try {
            const text = await file.text();
            const imported = await importRevisionData(text);
            await onImported();
            window.alert(`Imported ${imported} revision records.`);
          } catch (error) {
            console.error(error);
            window.alert('Failed to import revision data.');
          } finally {
            event.target.value = '';
          }
        }}
      />
      {confirmingClear ? (
        <ClearLocalRevisionDialog
          recordCount={recordCount}
          signedIn={Boolean(user)}
          onCancel={() => setConfirmingClear(false)}
          onConfirm={async () => {
            await clearLocalRevisionData();
            await onImported();
            setConfirmingClear(false);
          }}
        />
      ) : null}
    </>
  );
}
