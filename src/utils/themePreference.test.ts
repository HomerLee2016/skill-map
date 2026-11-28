import test from 'node:test';
import assert from 'node:assert/strict';
import { isDarkTheme } from './themePreference';

test('an explicit choice ignores the device setting', () => {
  assert.equal(isDarkTheme('light', true), false);
  assert.equal(isDarkTheme('dark', false), true);
});

test('device follows the device setting', () => {
  assert.equal(isDarkTheme('device', true), true);
  assert.equal(isDarkTheme('device', false), false);
});
