import { usePageNavigation } from '../contexts/NavigationContext';

interface EmptyWorkspaceHintProps {
  /** What is missing, e.g. "lessons". */
  what: string;
  /** Where the user adds their own, e.g. "＋ Add lesson in the sidebar". Leave out when the page has no add button. */
  addHint?: string;
}

/** Empty-workspace text: why it is empty and the two next steps (add your own, or take the Demo from the Sharing hub). */
export function EmptyWorkspaceHint({ what, addHint }: EmptyWorkspaceHintProps) {
  const navigate = usePageNavigation();
  return (
    <div className="empty-hint" data-testid="empty-workspace-hint">
      <p>This workspace has no {what} yet.</p>
      {addHint ? <p>{`Use ${addHint} to make your own, or`} try the sample content from the Sharing hub.</p> : <p>Try the sample content from the Sharing hub.</p>}
      <button type="button" className="toolbar-btn" onClick={() => navigate('sharing')}>Open Sharing hub</button>
    </div>
  );
}
