import test from 'node:test';
import assert from 'node:assert/strict';
import { applyDisplayNames, avatarFromEmoji, effectiveName, parseAvatar } from './userProfile';

test('parses emoji, picture and unknown avatars', () => {
  assert.deepEqual(parseAvatar(avatarFromEmoji('🦊')), { kind: 'emoji', emoji: '🦊' });
  assert.deepEqual(parseAvatar('data:image/jpeg;base64,AAAA'), { kind: 'image', src: 'data:image/jpeg;base64,AAAA' });
  assert.deepEqual(parseAvatar(''), { kind: 'none' });
  assert.deepEqual(parseAvatar('javascript:alert(1)'), { kind: 'none' });
  assert.deepEqual(parseAvatar('data:text/html;base64,AAAA'), { kind: 'none' });
});

test('effective name prefers display name, then Google name, then Anonymous', () => {
  assert.equal(effectiveName({ displayName: ' Homer ', avatar: '' }, 'Google Homer'), 'Homer');
  assert.equal(effectiveName({ displayName: '', avatar: '' }, 'Google Homer'), 'Google Homer');
  assert.equal(effectiveName({ displayName: '', avatar: '' }, null), 'Anonymous');
});

test('shared workspaces show the latest display name of their owner', () => {
  const items = [
    { ownerId: 'a', ownerLabel: 'Old name' },
    { ownerId: 'b', ownerLabel: 'Kept' },
  ];
  const result = applyDisplayNames(items, new Map([['a', 'New name']]));
  assert.deepEqual(result.map((item) => item.ownerLabel), ['New name', 'Kept']);
  assert.equal(items[0].ownerLabel, 'Old name');
});
