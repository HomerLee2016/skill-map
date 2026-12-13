import test from 'node:test';
import assert from 'node:assert/strict';
import { placeCard, placeSkip } from './tutorialLayout';
import { ACCOUNT_FLAG, doneKey, isTutorialDone, markTutorialDone, readTutorialProgress, writeTutorialProgress } from './tutorialState';
import { resolveStep, stepAfter, TUTORIAL_STEPS, visibleSteps, type TutorialContext } from './tutorialSteps';

function memoryStore() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
}

const signedOutEmpty: TutorialContext = { loginAvailable: true, signedIn: false, skippedLogin: false, workspaceEmpty: true };
const ids = (context: TutorialContext) => visibleSteps(context).map((step) => step.id);

test('signed out with an empty workspace: login first, then the demo, then every tab, then replay', () => {
  assert.deepEqual(ids(signedOutEmpty), ['welcome', 'login', 'demo', 'roadmap', 'lessons', 'tests', 'revision', 'sharing', 'me', 'replay']);
});

test('skipping login adds the warning step right after login', () => {
  assert.deepEqual(ids({ ...signedOutEmpty, skippedLogin: true }).slice(0, 4), ['welcome', 'login', 'login-warning', 'demo']);
  assert.equal(stepAfter('login', { ...signedOutEmpty, skippedLogin: true }), 'login-warning');
});

test('signed in: no login or warning; the demo step only while the workspace is empty', () => {
  const signedIn = { ...signedOutEmpty, signedIn: true };
  assert.ok(!ids(signedIn).includes('login'));
  assert.ok(ids(signedIn).includes('demo'));
  assert.ok(!ids({ ...signedIn, workspaceEmpty: false }).includes('demo'));
});

test('a remembered login step moves on once the user is signed in', () => {
  assert.equal(resolveStep('login', { ...signedOutEmpty, signedIn: true })?.id, 'demo');
  assert.equal(resolveStep('demo', { ...signedOutEmpty, workspaceEmpty: false })?.id, 'roadmap');
  assert.equal(resolveStep('unknown-step', signedOutEmpty)?.id, 'welcome');
});

test('the last step ends the tour; the demo click moves on exactly once', () => {
  assert.equal(stepAfter('replay', signedOutEmpty), null);
  // Even after the workspace stopped being empty the step after "demo" is the same one.
  assert.equal(stepAfter('demo', { ...signedOutEmpty, workspaceEmpty: false }), 'roadmap');
});

test('every step has a title and body, and click steps have a target', () => {
  for (const step of TUTORIAL_STEPS) {
    assert.ok(step.title && step.body, step.id);
    if (step.advanceOnClick) assert.ok(step.target, step.id);
  }
});

test('done is per account when signed in and per device when signed out', () => {
  const store = memoryStore();
  assert.equal(isTutorialDone(store, null), false);
  markTutorialDone(store, null);
  assert.equal(isTutorialDone(store, null), true);
  // The device flag does not count for an account that has not done it.
  assert.equal(isTutorialDone(store, 'user-1'), false);
  markTutorialDone(store, 'user-1');
  assert.equal(isTutorialDone(store, 'user-1'), true);
  assert.equal(isTutorialDone(store, 'user-2'), false);
  assert.notEqual(doneKey('user-1'), doneKey(null));
});

test('the account flag from another device counts', () => {
  assert.equal(isTutorialDone(memoryStore(), 'user-1', { [ACCOUNT_FLAG]: true }), true);
  assert.equal(isTutorialDone(memoryStore(), 'user-1', { other: 1 }), false);
  assert.equal(isTutorialDone(memoryStore(), null, { [ACCOUNT_FLAG]: true }), false);
});

test('progress is remembered until the tour is done', () => {
  const store = memoryStore();
  writeTutorialProgress(store, 'tests');
  assert.equal(readTutorialProgress(store), 'tests');
  markTutorialDone(store, null);
  assert.equal(readTutorialProgress(store), null);
});

test('a card goes below the target, above it near the bottom, and stays on screen', () => {
  const viewport = { width: 400, height: 800 };
  const card = { width: 340, height: 180 };
  const top = placeCard({ top: 100, left: 20, width: 100, height: 40 }, card, viewport, 60);
  assert.equal(top.top, 154);
  const bottom = placeCard({ top: 740, left: 300, width: 80, height: 50 }, card, viewport, 60);
  assert.ok(bottom.top + card.height < 740);
  assert.ok(bottom.left + card.width <= viewport.width - 12);
  // A target inside the top bar keeps the card clear of the Skip button.
  assert.ok(placeCard({ top: 0, left: 300, width: 60, height: 48 }, card, viewport, 100).top >= 100);
  const centred = placeCard(null, card, viewport, 60);
  assert.equal(centred.top, 310);
});

test('Skip stays top right in the bar and only drops below it when the target is there', () => {
  const skip = { width: 130, height: 36 };
  assert.deepEqual(placeSkip(null, skip, 400, 48), { top: 8, right: 12 });
  // A target on the left, or in the Lessons | Tests switch under the bar, leaves it in the bar.
  assert.deepEqual(placeSkip({ top: 100, left: 10, width: 100, height: 40 }, skip, 400, 48), { top: 8, right: 12 });
  // The Me avatar at the top right: Skip moves below the bar.
  assert.deepEqual(placeSkip({ top: 4, left: 340, width: 44, height: 40 }, skip, 400, 48), { top: 56, right: 12 });
});
