import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitWithin } from './avatarImage';

test('shrinks a large landscape picture to 720 wide, keeping its shape', () => {
  assert.deepEqual(fitWithin(3000, 1500), { width: 720, height: 360 });
});

test('shrinks a large portrait picture to 720 high', () => {
  assert.deepEqual(fitWithin(1000, 4000), { width: 180, height: 720 });
});

test('leaves a small picture alone', () => {
  assert.deepEqual(fitWithin(300, 200), { width: 300, height: 200 });
});

test('never returns a zero side', () => {
  assert.deepEqual(fitWithin(10000, 1), { width: 720, height: 1 });
});
