import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deriveWorkspaceStorageKey, shouldFallBackToDefaultWorkspace, storageKeyForSavedSelection } from './workspaceKey';

test('no saved selection opens the default workspace store', () => {
  assert.equal(storageKeyForSavedSelection(null), deriveWorkspaceStorageKey(null));
});

test('a cloud or browser workspace opens by its saved key', () => {
  assert.equal(storageKeyForSavedSelection({ name: 'Demo', path: 'Demo', cloudKey: 'local-ab12' }), 'local-ab12');
});

test('a folder workspace opens by its folder name, as loading it later does', () => {
  assert.equal(storageKeyForSavedSelection({ name: 'My Folder', path: 'My Folder' }), deriveWorkspaceStorageKey('My Folder'));
  assert.equal(storageKeyForSavedSelection({ name: 'My Folder', path: '' }), deriveWorkspaceStorageKey('My Folder'));
});

test('a keyed workspace with no copy yet falls back to the default store only when the cloud copy is reachable (sign-in settled, network up)', () => {
  assert.equal(shouldFallBackToDefaultWorkspace({ keyed: true, hasCopy: false, unreachable: true }), false);
  assert.equal(shouldFallBackToDefaultWorkspace({ keyed: true, hasCopy: false, unreachable: false }), true);
});

test('no fallback when the workspace has a copy or is not keyed', () => {
  assert.equal(shouldFallBackToDefaultWorkspace({ keyed: true, hasCopy: true, unreachable: false }), false);
  assert.equal(shouldFallBackToDefaultWorkspace({ keyed: false, hasCopy: false, unreachable: false }), false);
});
