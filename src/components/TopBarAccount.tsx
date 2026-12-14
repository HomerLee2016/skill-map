import { useAuth } from '../contexts/AuthContext';
import { useSharedCloudSync } from '../contexts/CloudSyncContext';
import { useProfile } from '../contexts/ProfileContext';
import type { PageId } from '../types';
import { Avatar } from './Avatar';

/** One refresh icon: syncs now. Spins while syncing. Only for signed-in users. */
export function SyncButton() {
  const { user } = useAuth();
  const { syncNow, isSyncing, error } = useSharedCloudSync();
  if (!user) return null;
  const label = isSyncing ? 'Syncing…' : error ? 'Sync failed – retry' : 'Sync now';
  return (
    <button
      type="button"
      className={isSyncing ? 'top-bar-icon-btn top-bar-sync top-bar-sync--spinning' : error ? 'top-bar-icon-btn top-bar-sync top-bar-sync--error' : 'top-bar-icon-btn top-bar-sync'}
      onClick={() => { void syncNow(); }}
      disabled={isSyncing}
      aria-label={label}
      title={error ?? label}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.5 6.2L3 16M3 21v-5h5" />
      </svg>
    </button>
  );
}

/** Desktop: your avatar opens the Me page. Phones use the Me tab in the bottom bar instead. */
export function MeButton({ currentPage, onNavigate }: { currentPage: PageId; onNavigate: (page: PageId) => void }) {
  const { isConfigured, user } = useAuth();
  const { profile } = useProfile();
  if (!isConfigured) return null;
  const active = currentPage === 'me' || currentPage === 'admin';
  return (
    <button
      type="button"
      className={active ? 'top-bar-icon-btn top-bar-me top-bar-me--active' : 'top-bar-icon-btn top-bar-me'}
      onClick={() => onNavigate('me')}
      data-tour="nav-me"
      aria-label="Me"
      aria-current={active ? 'page' : undefined}
      title={user?.email ?? 'Me'}
    >
      <Avatar avatar={profile.avatar} size={30} />
    </button>
  );
}
