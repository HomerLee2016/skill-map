import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deriveWorkspaceStorageKey, storageKeyForSavedSelection } from './workspaceKey';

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
