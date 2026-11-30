import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clampCropOffset, cropScale, cropSourceRect, fitWithin } from './avatarImage';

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

const view = { width: 2000, height: 1000, circle: 200, zoom: 1 };

test('crop: at zoom 1 the short side fills the circle', () => {
  assert.equal(cropScale(view), 0.2);
  assert.deepEqual(cropSourceRect(view, { x: 0, y: 0 }), { x: 500, y: 0, size: 1000 });
});

test('crop: dragging is clamped so the picture always covers the circle', () => {
  assert.deepEqual(clampCropOffset(view, { x: 9999, y: 50 }), { x: 100, y: 0 });
  assert.deepEqual(clampCropOffset(view, { x: -9999, y: 0 }), { x: -100, y: 0 });
  assert.deepEqual(cropSourceRect(view, { x: 9999, y: 0 }), { x: 0, y: 0, size: 1000 });
});

test('crop: zooming in shrinks the source square and allows moving in both directions', () => {
  const zoomed = { ...view, zoom: 2 };
  assert.equal(cropSourceRect(zoomed, { x: 0, y: 0 }).size, 500);
  assert.deepEqual(clampCropOffset(zoomed, { x: 0, y: 500 }), { x: 0, y: 100 });
});

test('crop: zoom is limited to 1..4', () => {
  assert.equal(cropScale({ ...view, zoom: 99 }), 0.8);
  assert.equal(cropScale({ ...view, zoom: 0.1 }), 0.2);
});
