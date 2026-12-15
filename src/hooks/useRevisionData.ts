import { useEffect, useMemo, useState } from 'react';
import { useWorkspace } from '../contexts/WorkspaceContext';
import { getAllCompletedQuestions, getDueRevisionQuestions, onRevisionRecordsPulled } from '../services/revisionDb';
import { getNextRevisionIso } from '../utils/revisionSession';

export function useRevisionData() {
  const { selectedDirectoryHandle, workspaceSelectionLabel, workspaceVersion, isLoading } = useWorkspace();
  const [completedRows, setCompletedRows] = useState<any[]>([]);
  const [dueCount, setDueCount] = useState(0);
  // While a workspace is loading its content shows empty, so its revision records must not show yet (they would read as 179 due questions beside 0 lessons).
  const shownRows = useMemo(() => (isLoading ? [] : completedRows), [isLoading, completedRows]);
  const nextRevisionIso = useMemo(() => getNextRevisionIso(shownRows), [shownRows]);

  const fetchCompleted = async () => {
    try {
      const data = await getAllCompletedQuestions();
      setCompletedRows(data);
    } catch (error) {
      console.error(error);
    }
  };

  const fetchDueCount = async () => {
    try {
      const data = await getDueRevisionQuestions();
      setDueCount(data.length);
      return data.length;
    } catch (error) {
      console.error(error);
      return 0;
    }
  };

  useEffect(() => {
    void fetchCompleted();
    void fetchDueCount();
  }, [workspaceVersion, selectedDirectoryHandle?.name, workspaceSelectionLabel, isLoading]);

  // Cloud sync fills the local store after the workspace loads; show what it brought in.
  useEffect(() => onRevisionRecordsPulled(() => {
    void fetchCompleted();
    void fetchDueCount();
  }), []);

  return { completedRows: shownRows, setCompletedRows, dueCount: isLoading ? 0 : dueCount, nextRevisionIso, fetchCompleted, fetchDueCount };
}
