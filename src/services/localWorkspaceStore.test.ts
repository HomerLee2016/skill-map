import assert from 'node:assert/strict';
import test from 'node:test';
import { indexedDB, IDBKeyRange } from 'fake-indexeddb';

(globalThis as typeof globalThis & { indexedDB: typeof indexedDB }).indexedDB = indexedDB;
(globalThis as typeof globalThis & { IDBKeyRange: typeof IDBKeyRange }).IDBKeyRange = IDBKeyRange;

const store = await import('./localWorkspaceStore');

const empty = () => ({ lessons: [], tests: [], roadmaps: [], lessonStructure: { folders: [], items: [] }, testsStructure: { revision: { folders: [], items: [] }, new_tests: { folders: [], items: [] } } });

test('a browser workspace keeps its lessons, tests and roadmaps and can be listed, reopened and removed', async () => {
  const content = { ...empty(), lessons: [{ id: 'a', title: 'A', content: '# A' }], roadmaps: [{ id: 'r', name: 'R', yaml: '- id: x' }] };
  const created = await store.createLocalWorkspace('  Mine  ', content);
  assert.equal(created.name, 'Mine');
  assert.ok(store.isLocalWorkspaceKey(created.key));

  assert.deepEqual((await store.readLocalWorkspace(created.key))?.content, content);
  assert.ok((await store.listLocalWorkspaces()).some((entry) => entry.key === created.key));

  await store.saveLocalWorkspace(created.key, created.name, { ...content, lessons: [] });
  assert.equal((await store.readLocalWorkspace(created.key))?.content.lessons.length, 0);

  await store.deleteLocalWorkspace(created.key);
  assert.equal(await store.readLocalWorkspace(created.key), null);
});

test('keys are unique and cannot be mistaken for a folder or cloud key', () => {
  assert.notEqual(store.newLocalWorkspaceKey(), store.newLocalWorkspaceKey());
  assert.ok(!store.isLocalWorkspaceKey('workspace-ab12cd34'));
  assert.ok(!store.isLocalWorkspaceKey('shared-0123456789abcdef'));
});

test('a roadmap is replaced by id or added; a folder tree is replaced without touching the rest', () => {
  const base = { ...empty(), roadmaps: [{ id: 'r', name: 'R', yaml: 'old' }], lessons: [{ id: 'a', title: 'A', content: '' }] };
  assert.equal(store.withRoadmap(base, { id: 'r', name: 'R', yaml: 'new' }).roadmaps[0].yaml, 'new');
  assert.equal(store.withRoadmap(base, { id: 's', name: 'S', yaml: '' }).roadmaps.length, 2);
  const tree = { folders: [{ name: 'F', items: ['a'], children: [] }], items: [] };
  const next = store.withStructure(base, 'lessons', tree);
  assert.deepEqual(next.lessonStructure, tree);
  assert.equal(next.lessons.length, 1);
});
