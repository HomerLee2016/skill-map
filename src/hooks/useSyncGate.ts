import { useMemo, useRef } from 'react';
import type { SyncTrigger } from '../utils/syncStatus';

/**
 * Lets one sync (or one conflict choice being applied) run at a time. A sync asked for while another is busy is
 * remembered and run afterwards, so a workspace switch mid-sync is never dropped. Also remembers that the current
 * burst of syncs belongs to a "Sync now" press.
 */
export function useSyncGate() {
  const running = useRef(false);
  const resetting = useRef(false);
  const queued = useRef<SyncTrigger | null>(null);
  // The re-read done by "Sync now" bumps workspaceVersion, which queues a second sync; both belong to the manual press.
  const manual = useRef(false);

  return useMemo(() => ({
    /** The trigger to record for a sync asked for as `requested`. */
    triggerFor: (requested: SyncTrigger): SyncTrigger => (manual.current ? 'manual' : requested),
    /** True (and the sync is remembered for later) when something else is running. */
    deferIfBusy: (trigger: SyncTrigger): boolean => {
      if (!running.current && !resetting.current) return false;
      queued.current = trigger;
      return true;
    },
    startSync: () => { running.current = true; },
    endSync: () => { running.current = false; },
    /** A conflict choice is being applied; syncs asked for meanwhile wait for it. */
    startReset: () => { resetting.current = true; },
    endReset: () => { resetting.current = false; },
    /** The deferred sync, if any; asking clears it. */
    takeQueued: (): SyncTrigger | null => {
      const next = queued.current;
      queued.current = null;
      return next;
    },
    dropQueued: () => { queued.current = null; },
    startManual: () => { manual.current = true; },
    /** Ends the "Sync now" burst once nothing is running or waiting (a sync that bailed out early never reaches its end). */
    settleManual: () => { if (!running.current && !queued.current) manual.current = false; },
  }), []);
}
