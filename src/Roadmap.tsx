import { useState, useEffect, useRef } from 'react';
import { useNodesState, useEdgesState } from 'reactflow';
import type { SavedRoadmap } from './types';

import { EditModal } from './components/EditModal';
import { RoadmapCanvas } from './components/roadmap/RoadmapCanvas';
import { YamlEditorPanel } from './components/roadmap/YamlEditorPanel';
import { useGraphParser } from './hooks/useGraphParser';
import { useGraphEdits } from './hooks/useGraphEdits';
import { useNodeEditor } from './hooks/useNodeEditor';
import { useResizePanel } from './hooks/useResizePanel';
import { useEdgeSelection } from './hooks/useEdgeSelection';
import { useRoadmapUnsavedChanges } from './hooks/useRoadmapUnsavedChanges';
import { useYamlSync } from './hooks/useYamlSync';
import { useAutoLayout } from './hooks/useAutoLayout';
import { RoadmapSidebar } from './components/Sidebar/RoadmapSidebar';
import { Sidebar } from './components/Sidebar/Sidebar';
import { useWorkspace } from './contexts/WorkspaceContext';
import { EmptyWorkspaceHint } from './components/EmptyWorkspaceHint';
import { ConfirmDeleteDialog } from './components/editor/ConfirmDeleteDialog';
import { calculateCompleteness, getRoadmapLabel } from './utils/roadmapYaml';

interface RoadmapProps {
  darkMode: boolean;
  onGoToLesson: (id: string) => void;
  onGoToTest: (id: string) => void;
  onUnsavedChangesChange?: (hasUnsavedChanges: boolean) => void;
}

function Roadmap({ darkMode, onGoToLesson, onGoToTest, onUnsavedChangesChange }: RoadmapProps) {
  const { workspace, workspaceVersion, persistRoadmap, deleteRoadmap, editBlockedReason } = useWorkspace();
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<string[]>([]);
  const [roadmaps, setRoadmaps] = useState<SavedRoadmap[]>(() => workspace.roadmaps);
  const [selectedRoadmapId, setSelectedRoadmapId] = useState<string>(() => workspace.roadmaps[0]?.id || 'untitled');
  const [yamlText, setYamlText] = useState<string>(() => workspace.roadmaps[0]?.yaml || '');
  const [yamlVisible, setYamlVisible] = useState<boolean>(false);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [error, setError] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState<boolean>(true);
  const [tipsOpen, setTipsOpen] = useState<boolean>(() => !window.matchMedia?.('(max-width: 768px)').matches);
  const { hasUnsavedChanges, setHasUnsavedChanges, lastSavedYamlRef } = useRoadmapUnsavedChanges(
    yamlText,
    workspace.roadmaps[0]?.yaml || '',
    onUnsavedChangesChange,
  );

  // Read inside the effect below without being one of its triggers: picking or creating a roadmap must not reload the
  // saved list, or a new roadmap that is not saved yet would vanish the moment it is created.
  const selectedRoadmapIdRef = useRef(selectedRoadmapId);
  useEffect(() => { selectedRoadmapIdRef.current = selectedRoadmapId; }, [selectedRoadmapId]);

  useEffect(() => {
    if (workspace.roadmaps.length === 0) {
      setRoadmaps([]);
      setSelectedRoadmapId('untitled');
      setYamlText('');
      lastSavedYamlRef.current = '';
      return;
    }

    setRoadmaps(workspace.roadmaps);
    const keepId = selectedRoadmapIdRef.current;
    const nextId = workspace.roadmaps.some((roadmap) => roadmap.id === keepId)
      ? keepId
      : workspace.roadmaps[0]?.id || 'untitled';

    setSelectedRoadmapId(nextId);
    const selectedRoadmap = workspace.roadmaps.find((roadmap) => roadmap.id === nextId);
    if (selectedRoadmap) {
      setYamlText(selectedRoadmap.yaml);
      lastSavedYamlRef.current = selectedRoadmap.yaml;
    }
  }, [workspace.roadmaps, workspaceVersion, lastSavedYamlRef]);

  const { leftWidth, startResize } = useResizePanel();
  const ignoreYamlUpdateRef = useRef<boolean>(false);
  const { syncGraphToYaml } = useYamlSync({ yamlText, setYamlText, setRoadmaps, selectedRoadmapId, ignoreYamlUpdateRef });
  const { onEdgeClick } = useEdgeSelection({ setEdges, nodes, syncGraphToYaml });
  const { onEditClick, saveNodeEdits, modalProps } = useNodeEditor({ setNodes, setEdges, syncGraphToYaml });

  const selectRoadmap = (id: string) => {
    if (hasUnsavedChanges && !window.confirm('You have unsaved changes. Leave this roadmap and discard them?')) {
      return;
    }

    setSelectedRoadmapId(id);
    const target = roadmaps.find((r) => r.id === id);
    if (target) {
      setYamlText(target.yaml);
      lastSavedYamlRef.current = target.yaml;
      setHasUnsavedChanges(false);
    }
  };

  const saveRoadmap = async () => {
    try {
      const currentRoadmap = roadmaps.find((roadmap) => roadmap.id === selectedRoadmapId);
      if (!currentRoadmap) {
        setError('No roadmap selected');
        return;
      }

      const nextRoadmap: SavedRoadmap = {
        ...currentRoadmap,
        name: getRoadmapLabel(yamlText, currentRoadmap.name),
        yaml: yamlText,
      };

      setRoadmaps((prev) => prev.map((roadmap) => (roadmap.id === selectedRoadmapId ? nextRoadmap : roadmap)));
      lastSavedYamlRef.current = yamlText;
      setHasUnsavedChanges(false);
      onUnsavedChangesChange?.(false);
      const persisted = await persistRoadmap(nextRoadmap);
      if (!persisted) {
        throw new Error('Failed to save roadmap to workspace');
      }
      setError(null);
    } catch (error) {
      console.error(error);
      setError(error instanceof Error ? error.message : 'Failed to save roadmap');
    }
  };

  const handleDeleteRoadmap = async () => {
    const outcome = await deleteRoadmap(selectedRoadmapId);
    const remaining = roadmaps.filter((roadmap) => roadmap.id !== selectedRoadmapId);
    setRoadmaps(remaining);
    setHasUnsavedChanges(false);
    onUnsavedChangesChange?.(false);
    const next = remaining[0];
    setSelectedRoadmapId(next?.id ?? 'untitled');
    setYamlText(next?.yaml ?? '');
    lastSavedYamlRef.current = next?.yaml ?? '';
    setNotice(outcome.warnings);
    setDeleting(false);
  };

  const onCreateRoadmap = () => {
    const newId = `roadmap-${Date.now()}`;
    const newYaml = `- id: custom_roadmap_${Date.now().toString().slice(-4)}\n  label: New Custom Roadmap\n  description: A brand new roadmap.\n  x: 100\n  y: 50\n  finished: false`;
    const newRoadmap: SavedRoadmap = {
      id: newId,
      name: 'New Custom Roadmap',
      yaml: newYaml,
    };
    setRoadmaps((prev) => [...prev, newRoadmap]);
    setSelectedRoadmapId(newId);
    setYamlText(newYaml);
  };

  const { onLabelChange, onToggleFinished, onNodesDelete, persistPositionsToYaml, onConnect, onCreateNode } = useGraphEdits({
    nodes, edges, setNodes, setEdges, syncGraphToYaml, showDetails, onEditClick, selectRoadmap, onGoToLesson, onGoToTest,
  });

  useGraphParser({
    yamlText,
    setNodes,
    setEdges,
    setError,
    showDetails,
    onLabelChange,
    onToggleFinished,
    onEditClick,
    selectRoadmap,
    onGoToLesson,
    onGoToTest,
    ignoreYamlUpdateRef,
  });

  useEffect(() => {
    setNodes((nds) =>
      nds.map((n) => ({
        ...n,
        data: { ...n.data, showDescription: showDetails },
      }))
    );
  }, [showDetails, setNodes]);

  const onAutoAlign = useAutoLayout(nodes, edges, setNodes, syncGraphToYaml);

  return (
    <div className="roadmap-page">
      <Sidebar>
        <RoadmapSidebar
          roadmaps={roadmaps}
          selectedRoadmapId={selectedRoadmapId}
          onSelectRoadmap={selectRoadmap}
          onCreateRoadmap={onCreateRoadmap}
          onSaveRoadmap={saveRoadmap}
          onDeleteRoadmap={() => setDeleting(true)}
          deleteBlockedReason={roadmaps.some((roadmap) => roadmap.id === selectedRoadmapId) ? editBlockedReason : null}
          yamlVisible={yamlVisible}
          setYamlVisible={setYamlVisible}
        />
      </Sidebar>

      {yamlVisible && (
        <YamlEditorPanel
          yamlText={yamlText}
          setYamlText={setYamlText}
          error={error}
          darkMode={darkMode}
          width={leftWidth}
          startResize={startResize}
        />
      )}

      <RoadmapCanvas
        nodes={nodes}
        edges={edges}
        progress={calculateCompleteness(yamlText)}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodesDelete={onNodesDelete}
        onConnect={onConnect}
        onPersistPositions={persistPositionsToYaml}
        onEdgeClick={onEdgeClick}
        toolbar={{ onAutoAlign, showDetails, setShowDetails, onAddNode: onCreateNode, tipsOpen, setTipsOpen }}
      />

      {workspace.roadmaps.length === 0 ? <div className="roadmap-empty-hint"><EmptyWorkspaceHint what="roadmaps" /></div> : null}

      {notice.length > 0 ? (
        <div className="ce-notice roadmap-notice" role="status">
          {notice.map((line) => <p key={line}>{line}</p>)}
          <button type="button" className="ce-notice-close" onClick={() => setNotice([])} aria-label="Dismiss">✕</button>
        </div>
      ) : null}
      {deleting ? (
        <ConfirmDeleteDialog
          title={`Delete "${roadmaps.find((roadmap) => roadmap.id === selectedRoadmapId)?.name ?? 'this roadmap'}"?`}
          onConfirm={handleDeleteRoadmap}
          onCancel={() => setDeleting(false)}
        >
          <p>This removes the roadmap from this workspace, your account and every device you sync with.</p>
          <p>Your lessons, tests and revision history stay.</p>
        </ConfirmDeleteDialog>
      ) : null}
      <EditModal
        {...modalProps}
        roadmaps={roadmaps}
        availableLessons={workspace.lessons.map(({ id, title }) => ({ id, label: title, path: '' }))}
        availableTests={workspace.tests.map(({ id, title }) => ({ id, label: title, path: '' }))}
        onGoToLesson={onGoToLesson}
        onGoToTest={onGoToTest}
        onSave={saveNodeEdits}
      />
    </div>
  );
}

export default Roadmap;
