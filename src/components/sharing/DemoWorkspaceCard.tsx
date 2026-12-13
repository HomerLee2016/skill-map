import { useMemo, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { supabase } from '../../lib/supabaseClient';
import { createCloudWorkspaceFromContent } from '../../services/sharedWorkspaces';
import { sanitizeSharedContent } from '../../services/sharingSnapshot';
import { createDemoWorkspaceContent } from '../../services/workspace';
import { DEMO_WORKSPACE_DESCRIPTION, DEMO_WORKSPACE_KEY, DEMO_WORKSPACE_NAME } from '../../services/workspaceBundled';

/**
 * The built-in Demo workspace, pinned above the shared list. Signed in, "Import copy" makes a new editable cloud workspace
 * from it (nothing else is touched). Signed out, "Open demo" shows it read-only on this device.
 */
export function DemoWorkspaceCard() {
  const { user } = useAuth();
  const { selectCloudWorkspace, refreshCloudWorkspaces, openDemoWorkspace, workspaceKey } = useWorkspace();
  const content = useMemo(() => createDemoWorkspaceContent(), []);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const signedIn = Boolean(supabase && user);
  const isOpen = workspaceKey === DEMO_WORKSPACE_KEY;

  const importCopy = async () => {
    if (!supabase) return;
    setBusy(true);
    setMessage(null);
    try {
      const created = await createCloudWorkspaceFromContent(supabase, sanitizeSharedContent(content), `${DEMO_WORKSPACE_NAME} copy`);
      await refreshCloudWorkspaces();
      await selectCloudWorkspace(created);
      setMessage({ text: `Imported into a new workspace "${created.name}" and opened it. Your other workspaces are untouched.` });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : 'Could not import the demo', error: true });
    } finally {
      setBusy(false);
    }
  };

  const openReadOnly = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await openDemoWorkspace();
      setMessage({ text: 'The demo is open. It is read-only and its progress stays on this device. Sign in to import an editable copy.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="sharing-card demo-card" aria-label="Demo workspace" data-tour="demo-card">
      <div className="sharing-card-head">
        <h3 className="sharing-card-title">{DEMO_WORKSPACE_NAME} workspace</h3>
        <span className="sharing-badge">Demo</span>
      </div>
      <p className="sharing-card-desc">{DEMO_WORKSPACE_DESCRIPTION}</p>
      <div className="sharing-counts">
        <span>{content.roadmaps.length} roadmaps</span>
        <span>{content.lessons.length} lessons</span>
        <span>{content.tests.length} tests</span>
      </div>
      <details className="demo-card-details">
        <summary>What is inside</summary>
        <ul>
          {content.roadmaps.map((roadmap) => <li key={`r-${roadmap.id}`}>Roadmap: {roadmap.name}</li>)}
          {content.lessons.map((lesson) => <li key={`l-${lesson.id}`}>Lesson: {lesson.title}</li>)}
          {content.tests.map((test) => <li key={`t-${test.id}`}>Test: {test.title}</li>)}
        </ul>
      </details>
      <div className="demo-card-actions">
        {signedIn ? (
          <button type="button" className="toolbar-btn toolbar-btn--primary" data-tour="demo-action" disabled={busy} onClick={() => { void importCopy(); }}>
            {busy ? 'Importing…' : 'Import copy'}
          </button>
        ) : (
          <button type="button" className="toolbar-btn" data-tour="demo-action" disabled={busy || isOpen} title={isOpen ? 'The demo is already open' : undefined} onClick={() => { void openReadOnly(); }}>
            {isOpen ? 'Demo is open' : 'Open demo'}
          </button>
        )}
      </div>
      {message ? <p className={message.error ? 'tree-error' : 'sharing-ok'} role="status">{message.text}</p> : null}
    </section>
  );
}
