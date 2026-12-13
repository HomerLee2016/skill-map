/** Where the first-time tutorial remembers that it was finished or skipped (pure helpers; storage is passed in so they can be tested). */

const DEVICE_KEY = 'skill-map.tutorial-done';
const PROGRESS_KEY = 'skill-map.tutorial-progress';
/** Written to the account (Supabase user metadata), so the tutorial is not shown again on another device. */
export const ACCOUNT_FLAG = 'skill_map_tutorial_done';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function safe<T>(action: () => T, fallback: T): T {
  try {
    return action();
  } catch {
    // Storage blocked (private mode, site data off): behave as if nothing is saved.
    return fallback;
  }
}

/** Per account when signed in, otherwise per device. */
export function doneKey(userId: string | null): string {
  return userId ? `${DEVICE_KEY}.${userId}` : DEVICE_KEY;
}

export function isTutorialDone(store: Store, userId: string | null, accountMetadata?: Record<string, unknown> | null): boolean {
  if (userId && accountMetadata?.[ACCOUNT_FLAG] === true) return true;
  return safe(() => store.getItem(doneKey(userId)) === '1', false);
}

export function markTutorialDone(store: Store, userId: string | null): void {
  safe(() => {
    store.setItem(doneKey(userId), '1');
    store.removeItem(PROGRESS_KEY);
  }, undefined);
}

/** The step a half-finished tutorial was on, so a reload (or the Google sign-in round trip) continues instead of restarting. */
export function readTutorialProgress(store: Store): string | null {
  return safe(() => store.getItem(PROGRESS_KEY), null);
}

export function writeTutorialProgress(store: Store, stepId: string | null): void {
  safe(() => (stepId ? store.setItem(PROGRESS_KEY, stepId) : store.removeItem(PROGRESS_KEY)), undefined);
}
