import { createDefaultWorkspaceContent, createDemoWorkspaceContent, DEMO_WORKSPACE_KEY } from './workspaceBundled';
import {
  loadLessonsFromDirectory,
  loadLessonStructureFromDirectory,
  loadRoadmapsFromDirectory,
  loadTestsFromDirectory,
  loadTestsStructureFromDirectory,
} from './workspaceFolder';
import { readGuideFile } from './workspaceContentFiles';
import type { WorkspaceContent } from './workspaceTypes';

export type { LessonItem, TestItem, TestQuestion, WorkspaceContent } from './workspaceTypes';
export { createDefaultWorkspaceContent, createDemoWorkspaceContent, DEMO_WORKSPACE_KEY };

/** Loads from the selected folder, or the bundled content when there is none. */
export async function loadWorkspaceContent(handle?: FileSystemDirectoryHandle | null): Promise<WorkspaceContent> {
  if (!handle) {
    return createDefaultWorkspaceContent();
  }

  try {
    const [lessons, tests, roadmaps, lessonStructure, testsStructure, guide] = await Promise.all([
      loadLessonsFromDirectory(handle),
      loadTestsFromDirectory(handle),
      loadRoadmapsFromDirectory(handle),
      loadLessonStructureFromDirectory(handle),
      loadTestsStructureFromDirectory(handle),
      readGuideFile(handle),
    ]);

    return { lessons, tests, roadmaps, lessonStructure, testsStructure, ...(guide ? { guide } : {}) };
  } catch (error) {
    console.error('Failed to load local workspace content', error);
    return createDefaultWorkspaceContent();
  }
}
