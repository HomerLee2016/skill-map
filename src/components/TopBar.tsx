import { useEffect, useRef, useState } from 'react';
import { MeButton, SyncButton } from './TopBarAccount';
import { useWorkspace } from '../contexts/WorkspaceContext';
import type { PageId } from '../types';
import { handleWorkspaceTriggerClick } from './workspaceTrigger';
import { RemoveWorkspaceDialog } from './RemoveWorkspaceDialog';
import { MergeWorkspaceDialog } from './MergeWorkspaceDialog';
import { DuplicateWorkspaceDialog } from './DuplicateWorkspaceDialog';
import { useAuth } from '../contexts/AuthContext';
import { localFolderTitle, mergeWorkspaceLists, type WorkspaceListEntry } from '../utils/workspaceList';
import { downloadWorkspaceZip } from '../services/workspaceExport';
import { buildImportedWorkspace, filesFromFileList, filesFromZip } from '../services/workspaceImport';

interface TopBarProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  darkMode: boolean;
  setDarkMode: (value: boolean) => void;
  /** Shows the Admin page link; the database still decides what an admin may read. */
  isAdmin?: boolean;
}

const NAV_ITEMS: { id: PageId; label: string }[] = [
  { id: 'roadmap', label: 'Roadmap' },
  { id: 'lessons', label: 'Lessons' },
  { id: 'tests', label: 'Tests' },
  { id: 'revision', label: 'Revision' },
  { id: 'sharing', label: 'Sharing hub' },
];
const ADMIN_NAV_ITEM: { id: PageId; label: string } = { id: 'admin', label: 'Admin' };

export function TopBar({ currentPage, onNavigate, darkMode, setDarkMode, isAdmin = false }: TopBarProps) {
  const {
    selectWorkspace,
    selectWorkspaceFromHistory,
    selectCloudWorkspace,
    importWorkspace,
    removeWorkspace,
    readWorkspaceContent,
    refreshCloudWorkspaces,
    cloudWorkspaces,
    workspaceDueCounts,
    refreshWorkspaceHistoryCounts,
    isLoading,
    selectedDirectoryHandle,
    workspaceSelectionLabel,
    workspaceHistory,
    browserWorkspaces,
    openBrowserWorkspace,
  } = useWorkspace();
  const { user } = useAuth();
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const zipInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingRemoval, setPendingRemoval] = useState<WorkspaceListEntry | null>(null);
  const [isMergeOpen, setIsMergeOpen] = useState(false);
  const [isDuplicateOpen, setIsDuplicateOpen] = useState(false);
  const hasDirectoryPicker = typeof window !== 'undefined' && typeof (window as Window & { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function';
  const workspaceEntries = mergeWorkspaceLists(workspaceHistory, cloudWorkspaces, workspaceDueCounts, browserWorkspaces);
  const hasWorkspace = Boolean(selectedDirectoryHandle) || cloudWorkspaces.length > 0 || browserWorkspaces.length > 0;
  const [isWorkspaceMenuOpen, setIsWorkspaceMenuOpen] = useState(false);
  const workspaceMenuRef = useRef<HTMLDivElement | null>(null);
  const [isNavOpen, setIsNavOpen] = useState(false);
  const navRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (workspaceMenuRef.current && !workspaceMenuRef.current.contains(event.target as Node)) {
        setIsWorkspaceMenuOpen(false);
      }
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setIsNavOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsWorkspaceMenuOpen(false);
        setIsNavOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSelectWorkspace = async () => {
    setIsWorkspaceMenuOpen(false);
    // Phones and Firefox/Safari have no directory picker: fall back to a folder <input>.
    if (hasDirectoryPicker) await selectWorkspace();
    else folderInputRef.current?.click();
  };

  const handlePickedFiles = async (list: FileList | null, zip: boolean) => {
    const files = Array.from(list ?? []);
    if (files.length === 0) return;
    try {
      const imported = zip
        ? await buildImportedWorkspace(await filesFromZip(files[0]), files[0].name.replace(/\.zip$/i, ''))
        : await buildImportedWorkspace(filesFromFileList(files), 'Imported workspace');
      await importWorkspace(imported);
    } catch (error) {
      console.error('Failed to import workspace', error);
      window.alert('Could not read that folder or zip.');
    }
  };

  const handleWorkspaceTrigger = async () => {
    void refreshCloudWorkspaces();
    await handleWorkspaceTriggerClick({
      toggleMenu: () => setIsWorkspaceMenuOpen((value) => !value),
      refreshWorkspaceHistoryCounts,
    });
  };

  const handleDownloadWorkspace = async (entry: WorkspaceListEntry) => {
    try {
      const content = await readWorkspaceContent(entry);
      if (!content) {
        window.alert(`Could not read "${entry.name}" to download it.`);
        return;
      }
      downloadWorkspaceZip(entry.name, content);
    } catch (error) {
      console.error('Failed to download workspace', error);
      window.alert(`Could not download "${entry.name}".`);
    }
  };

  const handleOpenWorkspace = async (entry: WorkspaceListEntry) => {
    setIsWorkspaceMenuOpen(false);
    if (entry.local) await selectWorkspaceFromHistory(entry.local);
    else if (entry.browser) await openBrowserWorkspace({ key: entry.key, name: entry.name });
    else await selectCloudWorkspace({ key: entry.key, name: entry.name });
  };

  const darkModeToggle = (className: string) => (
    <label className={className}>
      <span className="top-bar-theme-label">Dark mode</span>
      <span className={darkMode ? 'toggle-track toggle-track--on' : 'toggle-track'}>
        <input
          type="checkbox"
          className="toggle-input"
          checked={darkMode}
          onChange={(e) => setDarkMode(e.target.checked)}
        />
        <span className="toggle-knob" />
      </span>
    </label>
  );

  return (
    <header className="top-bar" ref={navRef}>
      <div className="top-bar-start">
        <button
          type="button"
          className="top-bar-hamburger"
          onClick={() => setIsNavOpen((value) => !value)}
          aria-label="Menu"
          aria-expanded={isNavOpen}
          aria-controls="top-bar-menu"
        >
          <span className="top-bar-hamburger-bar" />
          <span className="top-bar-hamburger-bar" />
          <span className="top-bar-hamburger-bar" />
        </button>
        <div className="top-bar-brand">Skill Map</div>
      </div>
      <div className="top-bar-workspace-pill" ref={workspaceMenuRef}>
        <button
          type="button"
          className="top-bar-workspace-trigger"
          onClick={() => { void handleWorkspaceTrigger(); }}
          aria-expanded={isWorkspaceMenuOpen}
          aria-haspopup="menu"
          title={hasWorkspace ? `Current: ${workspaceSelectionLabel}. Click to change workspace` : 'Select a local workspace folder'}
          aria-label={hasWorkspace && !isLoading ? `Current workspace: ${workspaceSelectionLabel}. Change workspace` : undefined}
        >
          {isLoading ? 'Loading…' : hasWorkspace ? (
            <>
              <span className="top-bar-workspace-label">{workspaceSelectionLabel}</span>
              <span className="top-bar-workspace-caret" aria-hidden="true">▾</span>
            </>
          ) : 'Select Local Workspace'}
        </button>
        {isWorkspaceMenuOpen ? (
          <div className="top-bar-workspace-menu" role="menu">
            {workspaceEntries.length > 0 ? (
              <div className="top-bar-workspace-menu-section">
                <div className="top-bar-workspace-menu-title">Workspaces</div>
                {workspaceEntries.map((entry) => (
                  <div key={entry.key} className="top-bar-workspace-menu-item-row">
                    <button
                      type="button"
                      className="top-bar-workspace-menu-item"
                      onClick={() => { void handleOpenWorkspace(entry); }}
                    >
                      <span className="top-bar-workspace-menu-item-label">{entry.name}</span>
                      {entry.local ? <span className="top-bar-workspace-local" title={localFolderTitle(entry.local)}>📁</span> : null}
                      {entry.browser && !entry.inCloud ? (
                        <span className="top-bar-workspace-cloud top-bar-workspace-cloud--off" role="img" aria-label="Not backed up: stored only in this browser" title="Not backed up: stored only in this browser. Sign in to save it to your account.">
                          ☁<span className="top-bar-workspace-cloud-x" aria-hidden="true">✕</span>
                        </span>
                      ) : null}
                      {entry.inCloud ? <span className="top-bar-workspace-cloud" title="Saved in your account">☁</span> : null}
                      {typeof entry.pendingCount === 'number' ? (
                        <span className="top-bar-workspace-badge">{entry.pendingCount}</span>
                      ) : null}
                    </button>
                    <button
                      type="button"
                      className="top-bar-workspace-menu-remove top-bar-workspace-menu-download"
                      onClick={() => { void handleDownloadWorkspace(entry); }}
                      aria-label={`Download ${entry.name} as ZIP`}
                      title={`Download ${entry.name} as ZIP`}
                    >
                      ⬇️
                    </button>
                    <button
                      type="button"
                      className="top-bar-workspace-menu-remove"
                      onClick={() => { setIsWorkspaceMenuOpen(false); setPendingRemoval(entry); }}
                      aria-label={`Remove ${entry.name}`}
                      title={`Remove ${entry.name}`}
                    >
                      🗑️
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
            <button
              type="button"
              className="top-bar-workspace-menu-item top-bar-workspace-menu-item--action"
              onClick={() => { void handleSelectWorkspace(); }}
            >
              + Browse from local
            </button>
            {user && workspaceEntries.some((entry) => entry.inCloud) ? (
              <button
                type="button"
                className="top-bar-workspace-menu-item top-bar-workspace-menu-item--action"
                onClick={() => { setIsWorkspaceMenuOpen(false); setIsDuplicateOpen(true); }}
              >
                ⧉ Duplicate workspace…
              </button>
            ) : null}
            {user && workspaceEntries.filter((entry) => entry.inCloud).length >= 2 ? (
              <button
                type="button"
                className="top-bar-workspace-menu-item top-bar-workspace-menu-item--action"
                onClick={() => { setIsWorkspaceMenuOpen(false); setIsMergeOpen(true); }}
              >
                ⇄ Merge workspaces…
              </button>
            ) : null}
            {hasDirectoryPicker ? null : (
              <button
                type="button"
                className="top-bar-workspace-menu-item top-bar-workspace-menu-item--action"
                onClick={() => { setIsWorkspaceMenuOpen(false); zipInputRef.current?.click(); }}
              >
                + Import .zip
              </button>
            )}
          </div>
        ) : null}
        <input
          ref={folderInputRef}
          type="file"
          className="visually-hidden-input"
          multiple
          {...{ webkitdirectory: '', directory: '' }}
          onChange={(event) => { void handlePickedFiles(event.target.files, false); event.target.value = ''; }}
        />
        <input
          ref={zipInputRef}
          type="file"
          className="visually-hidden-input"
          accept=".zip,application/zip,application/x-zip-compressed"
          onChange={(event) => { void handlePickedFiles(event.target.files, true); event.target.value = ''; }}
        />
      </div>
      {isDuplicateOpen ? <DuplicateWorkspaceDialog entries={workspaceEntries} onClose={() => setIsDuplicateOpen(false)} /> : null}
      {isMergeOpen ? <MergeWorkspaceDialog entries={workspaceEntries} onClose={() => setIsMergeOpen(false)} /> : null}
      {pendingRemoval ? (
        <RemoveWorkspaceDialog
          entry={pendingRemoval}
          canDeleteCloud={Boolean(user)}
          onCancel={() => setPendingRemoval(null)}
          onConfirm={async (alsoCloud) => {
            await removeWorkspace(
              { key: pendingRemoval.key, name: pendingRemoval.name, local: pendingRemoval.local, browser: pendingRemoval.browser },
              { alsoCloud },
            );
            setPendingRemoval(null);
          }}
        />
      ) : null}
      <div className="top-bar-account">
        <SyncButton />
        <MeButton currentPage={currentPage} onNavigate={onNavigate} />
      </div>
      <div id="top-bar-menu" className={isNavOpen ? 'top-bar-menu top-bar-menu--open' : 'top-bar-menu'}>
        <nav className="top-bar-nav">
          {(isAdmin ? [...NAV_ITEMS, ADMIN_NAV_ITEM] : NAV_ITEMS).map((item) => (
            <button
              key={item.id}
              type="button"
              data-tour={`nav-${item.id}`}
              className={currentPage === item.id ? 'top-bar-link top-bar-link--active' : 'top-bar-link'}
              onClick={() => {
                setIsNavOpen(false);
                onNavigate(item.id);
              }}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <div className="top-bar-actions">
          {darkModeToggle('top-bar-theme')}
        </div>
      </div>
    </header>
  );
}
