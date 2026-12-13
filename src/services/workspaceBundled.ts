import {
  emptyStructureTree,
  emptyTestsStructure,
  parseLessonStructure,
  parseTestsStructure,
  sortByTitle,
  toLesson,
  toRoadmap,
  toTest,
} from './workspaceParsing';
import type { WorkspaceContent } from './workspaceTypes';

export { DEMO_WORKSPACE_DESCRIPTION, DEMO_WORKSPACE_KEY, DEMO_WORKSPACE_NAME } from './workspaceKey';

const lessonModules = import.meta.glob('../data/demo/lessons/*.md', { query: '?raw', eager: true });
const testModules = import.meta.glob('../data/demo/tests/*.yaml', { query: '?raw', eager: true });
const lessonStructureModules = import.meta.glob('../data/demo/lessons/structure.yaml', {
  query: '?raw',
  eager: true,
});
const testStructureModules = import.meta.glob('../data/demo/tests/structure.yaml', {
  query: '?raw',
  eager: true,
});
const roadmapModules = import.meta.glob('../data/demo/roadmaps/*.yaml', { query: '?raw', eager: true });

function rawContent(module: unknown): string {
  return typeof module === 'string' ? module : (module as { default?: string } | undefined)?.default || '';
}

function firstRaw(modules: Record<string, unknown>): string {
  const entry = Object.values(modules)[0];
  return entry ? rawContent(entry) : '';
}

function fileId(path: string, extension: string): string {
  return path.split('/').pop()?.replace(extension, '') || 'untitled';
}

/** What a new user starts with: nothing. Lessons, tests and roadmaps come from the user (or from the Demo workspace). */
export function createDefaultWorkspaceContent(): WorkspaceContent {
  return { lessons: [], tests: [], roadmaps: [], lessonStructure: emptyStructureTree(), testsStructure: emptyTestsStructure() };
}

/** The sample content shipped in `src/data/demo/`, offered in the Sharing hub as the Demo workspace. */
export function createDemoWorkspaceContent(): WorkspaceContent {
  return {
    lessons: sortByTitle(
      Object.entries(lessonModules).map(([path, module]) => toLesson(fileId(path, '.md'), rawContent(module))),
    ),
    tests: sortByTitle(
      Object.entries(testModules)
        .filter(([path]) => {
          const file = path.split('/').pop() || '';
          return file.endsWith('.yaml') && file !== 'structure.yaml';
        })
        .map(([path, module]) => toTest(fileId(path, '.yaml'), rawContent(module))),
    ),
    roadmaps: Object.entries(roadmapModules).map(([path, module]) => toRoadmap(fileId(path, '.yaml'), rawContent(module))),
    lessonStructure: parseLessonStructure(firstRaw(lessonStructureModules)),
    testsStructure: parseTestsStructure(firstRaw(testStructureModules)),
  };
}
