import { useWorkspace } from '../contexts/WorkspaceContext';
import { downloadLocalBackup } from '../services/localBackup';
import { useSharedCloudSync } from '../contexts/CloudSyncContext';
import { SyncConflictDialog } from './SyncConflictDialog';
import { WorkspaceReviewDialog } from './WorkspaceReviewDialog';
import { RevisionGuardDialog } from './RevisionGuardDialog';
import { ContentConflictDialog } from './ContentConflictDialog';

/** Sync questions (conflicts, review). Rendered at the app level so they show even when the menus are hidden. */
export function SyncDialogs() {
  const { conflict, resolveConflict, contentConflicts, resolveContent, review, isSyncing, conflictsOpen, setConflictsOpen } = useSharedCloudSync();

  const { workspace, hasLocalContent, workspaceSelectionLabel } = useWorkspace();

  const downloadBackup = () => downloadLocalBackup(workspaceSelectionLabel, hasLocalContent ? workspace : null);

  return (
    <>
      {contentConflicts.length > 0 && conflictsOpen && !conflict ? (
        <ContentConflictDialog refs={contentConflicts} busy={isSyncing} onChoose={(ref, choice) => { void resolveContent(ref, choice); }} onClose={() => setConflictsOpen(false)} />
      ) : null}
      {review?.type === 'content' ? <WorkspaceReviewDialog items={review.items} onDone={review.answer} /> : null}
      {review?.type === 'revision' ? <RevisionGuardDialog rows={review.rows} onDone={review.answer} onIgnoreLocal={review.ignoreLocal} onDownloadBackup={downloadBackup} /> : null}
      {conflict ? <SyncConflictDialog conflict={conflict} busy={isSyncing} onChoose={(choice) => { void resolveConflict(choice); }} onDownloadBackup={downloadBackup} /> : null}
    </>
  );
}
