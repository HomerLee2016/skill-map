import { useEffect, useRef, useState } from 'react';
import { Avatar } from './components/Avatar';
import { useAuth } from './contexts/AuthContext';
import { useWorkspace } from './contexts/WorkspaceContext';
import { useSharedCloudSync } from './contexts/CloudSyncContext';
import { useProfile } from './contexts/ProfileContext';
import { avatarFromEmoji, PRESET_AVATARS } from './services/userProfile';
import type { PageId } from './types';
import { AvatarCropDialog } from './components/AvatarCropDialog';
import { ClearLocalRevisionDialog } from './components/revision/ClearLocalRevisionDialog';
import { clearOldDefaultRevisionRecords, countOldDefaultRevisionRecords, onRevisionRecordsPulled } from './services/revisionDb';
import { loadImageForCrop } from './utils/avatarImage';
import { formatLastSync } from './utils/syncStatus';
import type { ThemePreference } from './utils/themePreference';

interface MeProps {
  isAdmin: boolean;
  themePreference: ThemePreference;
  onThemePreferenceChange: (preference: ThemePreference) => void;
  onNavigate: (page: PageId) => void;
  /** Starts the first-time tutorial again. */
  onReplayTutorial: () => void;
}

const THEMES: { id: ThemePreference; label: string; icon: React.ReactNode }[] = [
  { id: 'light', label: 'Light', icon: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5" /></> },
  { id: 'dark', label: 'Dark', icon: <path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z" /> },
  { id: 'device', label: 'Device', icon: <><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" /></> },
];

function Icon({ children }: { children: React.ReactNode }) {
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
}

/** Me tab: avatar, display name, sync and theme settings, and the Admin entry for admins. */
function Me({ isAdmin, themePreference, onThemePreferenceChange, onNavigate, onReplayTutorial }: MeProps) {
  const { isConfigured, user, signInWithGoogle, signOut } = useAuth();
  const { profile, shownName, update } = useProfile();
  const { autoSync, setAutoSync, lastSync, contentConflicts, setConflictsOpen } = useSharedCloudSync();
  const [name, setName] = useState(profile.displayName);
  const [message, setMessage] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const { workspaceKey } = useWorkspace();
  const [oldDefaultCount, setOldDefaultCount] = useState(0);
  const [clearingOld, setClearingOld] = useState(false);
  useEffect(() => {
    const refresh = () => { void countOldDefaultRevisionRecords().then(setOldDefaultCount).catch(() => setOldDefaultCount(0)); };
    refresh();
    return onRevisionRecordsPulled(refresh);
  }, [workspaceKey]);
  const [cropImage, setCropImage] = useState<ImageBitmap | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // Follow the saved name when it loads or changes elsewhere.
  useEffect(() => { setName(profile.displayName); }, [profile.displayName]);
  useEffect(() => {
    if (!lastSync) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, [lastSync]);

  const save = async (changes: Parameters<typeof update>[0], okText: string) => {
    setBusy(true);
    setMessage(null);
    try {
      await update(changes);
      setMessage({ kind: 'ok', text: okText });
    } catch (error) {
      const text = error instanceof Error ? error.message : 'Could not save';
      setMessage({ kind: 'error', text: /user_profiles/.test(text) ? 'Profiles need the "user profiles" database script, which has not been run yet. Nothing was changed.' : `${text} Nothing was changed.` });
    } finally {
      setBusy(false);
    }
  };

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    setMessage(null);
    try {
      setCropImage(await loadImageForCrop(file));
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Could not use that picture' });
    }
  };

  const closeCrop = () => { cropImage?.close(); setCropImage(null); };
  const confirmCrop = async (avatar: string) => {
    await save({ avatar }, 'Avatar saved.');
    closeCrop();
  };

  const nameDirty = name.trim() !== profile.displayName.trim();
  const themeButtons = (
    <div className="me-section">
      <h3 className="me-heading">Theme</h3>
      <div className="me-themes" role="radiogroup" aria-label="Theme">
        {THEMES.map((theme) => (
          <button
            key={theme.id}
            type="button"
            role="radio"
            aria-checked={themePreference === theme.id}
            className={themePreference === theme.id ? 'me-theme me-theme--selected' : 'me-theme'}
            onClick={() => onThemePreferenceChange(theme.id)}
          >
            <Icon>{theme.icon}</Icon>
            <span>{theme.label}</span>
          </button>
        ))}
      </div>
    </div>
  );

  const deviceSection = oldDefaultCount > 0 ? (
    <div className="me-section">
      <h3 className="me-heading">This device</h3>
      <div className="me-row me-row--muted">
        <span>Old default records</span>
        <span>{oldDefaultCount}</span>
      </div>
      <p className="sharing-muted">Left over from before workspaces. They are not in any workspace you use and are never synced.</p>
      <button type="button" className="toolbar-btn" onClick={() => setClearingOld(true)}>Clear old records</button>
      {clearingOld ? (
        <ClearLocalRevisionDialog
          recordCount={oldDefaultCount}
          signedIn={false}
          wording={{
            title: 'Clear old default records',
            warning: <>This removes {oldDefaultCount} old revision record{oldDefaultCount !== 1 ? 's' : ''} stored on <strong>this device</strong> for the empty default workspace.</>,
            note: 'Your own workspaces, their lessons, tests, roadmaps and revision records are not touched. These old records were never synced, so they cannot be restored.',
            confirm: 'Clear old records',
          }}
          onCancel={() => setClearingOld(false)}
          onConfirm={async () => {
            await clearOldDefaultRevisionRecords();
            setOldDefaultCount(await countOldDefaultRevisionRecords());
            setClearingOld(false);
          }}
        />
      ) : null}
    </div>
  ) : null;

  const tutorialSection = (
    <div className="me-section">
      <h3 className="me-heading">Tutorial</h3>
      <button type="button" className="toolbar-btn me-replay" data-tour="replay-tutorial" onClick={onReplayTutorial}>Replay tutorial</button>
    </div>
  );

  if (!isConfigured || !user) {
    return (
      <div className="me-page">
        <div className="me-inner">
          <h2 className="me-title">Me</h2>
          {isConfigured ? (
            <div className="me-section">
              <p className="sharing-muted">Sign in to save your progress in the cloud, pick an avatar and share workspaces.</p>
              <button type="button" className="toolbar-btn toolbar-btn--primary" data-tour="me-sign-in" onClick={() => { void signInWithGoogle(); }}>Sign in with Google</button>
            </div>
          ) : null}
          {themeButtons}
          {tutorialSection}

          {deviceSection}
        </div>
      </div>
    );
  }

  return (
    <div className="me-page">
      <div className="me-inner">
        <div className="me-header">
          <Avatar avatar={profile.avatar} size={64} />
          <div className="me-header-text">
            <div className="me-name">{shownName}</div>
            <div className="me-email">{user.email}</div>
          </div>
        </div>

        <div className="me-section">
          <h3 className="me-heading">Avatar</h3>
          <div className="me-avatars" role="radiogroup" aria-label="Avatar">
            {PRESET_AVATARS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                role="radio"
                aria-checked={profile.avatar === avatarFromEmoji(emoji)}
                aria-label={`Avatar ${emoji}`}
                className={profile.avatar === avatarFromEmoji(emoji) ? 'me-avatar-choice me-avatar-choice--selected' : 'me-avatar-choice'}
                disabled={busy}
                onClick={() => { void save({ avatar: avatarFromEmoji(emoji) }, 'Avatar saved.'); }}
              >
                {emoji}
              </button>
            ))}
            <button
              type="button"
              className={profile.avatar.startsWith('data:') ? 'me-avatar-choice me-avatar-choice--selected' : 'me-avatar-choice me-avatar-choice--upload'}
              aria-label="Upload a picture"
              title="Upload a picture"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
            >
              {profile.avatar.startsWith('data:') ? <Avatar avatar={profile.avatar} size={36} /> : '＋'}
            </button>
            <input
              ref={fileRef}
              type="file"
              aria-label="Upload avatar picture"
              accept="image/*"
              className="visually-hidden-input"
              onChange={(event) => { void handleUpload(event.target.files?.[0]); event.target.value = ''; }}
            />
          </div>
          {cropImage ? <AvatarCropDialog image={cropImage} busy={busy} onCancel={closeCrop} onConfirm={(avatar) => { void confirmCrop(avatar); }} /> : null}
          <p className="sharing-muted">Pick one, or upload your own picture. You can zoom and move it before saving.</p>
        </div>

        <div className="me-section">
          <h3 className="me-heading">Display name</h3>
          <div className="me-name-row">
            <input
              className="modal-input"
              value={name}
              maxLength={100}
              placeholder={shownName}
              aria-label="Display name"
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter' && nameDirty && !busy) void save({ displayName: name }, 'Name saved.'); }}
            />
            {nameDirty ? (
              <button type="button" className="toolbar-btn toolbar-btn--primary" disabled={busy} onClick={() => { void save({ displayName: name }, 'Name saved.'); }}>
                {busy ? 'Saving…' : 'Save'}
              </button>
            ) : null}
          </div>
          <p className="sharing-muted">Shown on everything you share. If you change it, your older shares show the new name too. Your email is never shown.</p>
        </div>

        {message ? <p className={message.kind === 'error' ? 'tree-error' : 'sharing-muted'} role={message.kind === 'error' ? 'alert' : 'status'}>{message.text}</p> : null}

        <div className="me-section">
          <h3 className="me-heading">Sync</h3>
          <label className="me-row">
            <span>Auto sync</span>
            <span className={autoSync ? 'toggle-track toggle-track--on' : 'toggle-track'}>
              <input type="checkbox" className="toggle-input" checked={autoSync} onChange={(event) => setAutoSync(event.target.checked)} />
              <span className="toggle-knob" />
            </span>
          </label>
          <div className="me-row me-row--muted">
            <span>Last synced</span>
            <span>{lastSync ? formatLastSync(lastSync, now).replace(/^sync /, '') : 'not yet'}</span>
          </div>
          {contentConflicts.length > 0 ? (
            <button type="button" className="me-row me-row--button me-row--warning" onClick={() => setConflictsOpen(true)}>
              <span>⚠ {contentConflicts.length} item{contentConflicts.length === 1 ? '' : 's'} changed in two places</span>
              <span aria-hidden="true">›</span>
            </button>
          ) : null}
        </div>

        {themeButtons}

        {tutorialSection}

        {deviceSection}

        {isAdmin ? (
          <div className="me-section">
            <button type="button" className="me-row me-row--button" onClick={() => onNavigate('admin')}>
              <span>Admin</span>
              <span aria-hidden="true">›</span>
            </button>
          </div>
        ) : null}

        <div className="me-section">
          <button type="button" className="toolbar-btn" onClick={() => { void signOut(); }}>Sign out</button>
        </div>
      </div>
    </div>
  );
}

export default Me;
