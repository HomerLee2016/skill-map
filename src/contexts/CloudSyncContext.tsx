import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useCloudSync } from '../hooks/useCloudSync';

type CloudSyncValue = ReturnType<typeof useCloudSync> & {
  /** Whether the "changed in two places" dialog is open; the menus can reopen it after it was closed. */
  conflictsOpen: boolean;
  setConflictsOpen: (open: boolean) => void;
};

const CloudSyncContext = createContext<CloudSyncValue | null>(null);

/** Runs the cloud sync once for the whole app; the top bar, the Me tab and the sync dialogs all read it. */
export function CloudSyncProvider({ children }: { children: ReactNode }) {
  const sync = useCloudSync();
  const [conflictsOpen, setConflictsOpen] = useState(true);
  // New conflicts from a later sync open the dialog again.
  useEffect(() => { setConflictsOpen(true); }, [sync.contentConflicts.length]);
  const value = useMemo(() => ({ ...sync, conflictsOpen, setConflictsOpen }), [sync, conflictsOpen]);
  return <CloudSyncContext.Provider value={value}>{children}</CloudSyncContext.Provider>;
}

export function useSharedCloudSync(): CloudSyncValue {
  const value = useContext(CloudSyncContext);
  if (!value) throw new Error('useSharedCloudSync needs a CloudSyncProvider');
  return value;
}
