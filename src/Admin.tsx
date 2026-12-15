import { useCallback, useEffect, useState } from 'react';
import { supabase } from './lib/supabaseClient';
import { useWorkspace } from './contexts/WorkspaceContext';
import { getActiveWorkspaceStorageKey, listRevisionStoreCounts, startupWorkspaceStorageKey, type RevisionStoreCount } from './services/revisionDb';
import { readPersistedWorkspaceSelection } from './utils/workspacePersistence';
import { buildMigrationReport, fetchMigrationRows, type MigrationReport, type MigrationState } from './services/migrationStatus';

const STATE_LABEL: Record<MigrationState, string> = {
  verified: 'Applied',
  logged: 'Applied (logged only)',
  broken: 'Logged, but objects missing',
  missing: 'Not run',
};

/** What this device is running and which revision stores it holds, readable on a phone without dev tools. */
function Diagnostics({ active }: { active: boolean }) {
  const { workspaceSelectionLabel, workspaceKey, isLoading } = useWorkspace();
  const [stores, setStores] = useState<RevisionStoreCount[] | null>(null);
  useEffect(() => {
    if (!active) return;
    listRevisionStoreCounts().then(setStores).catch(() => setStores([]));
  }, [active, workspaceKey, isLoading]);
  const saved = readPersistedWorkspaceSelection();
  const rows: [string, string][] = [
    ['Build', `${__BUILD_COMMIT__} · ${__BUILD_TIME__.slice(0, 16).replace('T', ' ')} UTC`],
    ['Workspace', `${workspaceSelectionLabel}${isLoading ? ' (loading)' : ''}`],
    ['Saved selection', saved ? `${saved.name}${saved.cloudKey ? ` · key ${saved.cloudKey}` : ' · folder'}${saved.browser ? ' · browser' : ''}` : 'none'],
    ['Store at startup', startupWorkspaceStorageKey],
    ['Store now', getActiveWorkspaceStorageKey()],
    ['Workspace key', workspaceKey],
  ];
  return (
    <>
      <h3 className="sharing-section-title">Diagnostics</h3>
      <ul className="admin-migrations">
        {rows.map(([label, value]) => (
          <li key={label} className="admin-migration">
            <span className="admin-migration-name">{label}</span>
            <span className="sharing-muted">{value}</span>
          </li>
        ))}
      </ul>
      <p className="sharing-muted">Revision stores in this browser (records · due):</p>
      <ul className="admin-migrations">
        {(stores ?? []).map((store) => (
          <li key={store.storageKey} className="admin-migration">
            <span className="admin-migration-name">{store.storageKey}{store.storageKey === getActiveWorkspaceStorageKey() ? ' (open)' : ''}</span>
            <span className="sharing-badge">{store.records} · {store.due}</span>
          </li>
        ))}
        {stores && stores.length === 0 ? <li className="sharing-muted">None found.</li> : null}
      </ul>
    </>
  );
}

/** Admin page (only shown to users in app_admins): is every Supabase script in this build applied? */
function Admin({ active }: { active: boolean }) {
  const [report, setReport] = useState<MigrationReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const check = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      setReport(buildMigrationReport(__MIGRATION_FILES__, await fetchMigrationRows(supabase)));
    } catch (e) {
      setReport(null);
      setError(e instanceof Error ? e.message : 'Could not check the database.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (active) void check(); }, [active, check]);

  const missing = report?.entries.filter((entry) => entry.state === 'missing' || entry.state === 'broken') ?? [];

  return (
    <div className="sharing-page">
      <div className="sharing-inner">
        <h2 className="sharing-title">Admin</h2>
        <p className="sharing-muted">Database scripts bundled with this build, checked against Supabase.</p>
        {error ? <p className="sharing-note" role="alert">{error}</p> : null}
        {report ? (
          <>
            {report.allApplied
              ? <p className="sharing-ok">All {report.entries.length} scripts are applied.</p>
              : <p className="sharing-note" role="alert">{missing.length} of {report.entries.length} scripts need attention. Run them in the SQL Editor, oldest first.</p>}
            <ul className="admin-migrations">
              {report.entries.map((entry) => (
                <li key={entry.filename} className="admin-migration">
                  <span className="admin-migration-name">{entry.filename}</span>
                  <span className={entry.state === 'verified' || entry.state === 'logged' ? 'sharing-badge' : 'sharing-badge sharing-badge-warn'}>{STATE_LABEL[entry.state]}</span>
                </li>
              ))}
            </ul>
            {report.unknownToApp.length > 0 ? (
              <p className="sharing-muted">The database has newer scripts than this build knows about: {report.unknownToApp.join(', ')}.</p>
            ) : null}
          </>
        ) : null}
        <Diagnostics active={active} />
        <div className="admin-actions">
          <button type="button" className="toolbar-btn toolbar-btn--primary" onClick={() => { void check(); }} disabled={loading}>
            {loading ? 'Checking…' : 'Check again'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default Admin;
