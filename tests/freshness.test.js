import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateFreshness, localDateString } from '../src/data/calculator.js';

const item = {
  name: 'Synthetic sample',
  idealStorage: 'fridge',
  refrigLife: { openedDays: 4, unopenedDays: 7 },
  pantryLife: { openedDays: 0, unopenedDays: 0 },
  freezeLife: { days: 0 },
};

test('default date and explicit yesterday use local calendar days', () => {
  const now = new Date(2026, 1, 18, 0, 30);
  assert.equal(localDateString(now), '2026-02-18');
  assert.equal(calculateFreshness({ item, now }).daysElapsed, 0);
  assert.equal(calculateFreshness({ item, now, selectedDate: '2026-02-17', isOpened: true }).daysRemaining, 3);
});

test('short daylight-saving day is still one calendar day', () => {
  const now = new Date(2026, 2, 9, 0, 30);
  const result = calculateFreshness({ item, now, selectedDate: '2026-03-08' });
  assert.equal(result.daysElapsed, 1);
  assert.equal(result.expiryDate, 'Mar 15, 2026');
});

test('invalid, impossible, empty, and future dates do not produce a freshness estimate', () => {
  for (const selectedDate of ['2026-02-30', '2026-02-3', '', null, '2026-03-01']) {
    const out = calculateFreshness({ item, now: new Date(2026, 1, 18), selectedDate });
    assert.equal(out.status, 'invalid');
    assert.equal(out.daysRemaining, null);
    assert.equal(out.expiryDate, null);
  }
});

test('storage period of zero is not replaced by a freezer default', () => {
  const out = calculateFreshness({ item, storage: 'freezer' });
  assert.equal(out.status, 'danger');
  assert.equal(out.isUnsafeStorage, true);
});

test('no checklist warning signs never confirm safety, including dry pantry goods', async () => {
  Object.defineProperty(globalThis, 'localStorage', {
    value: { getItem: () => null }, configurable: true,
  });
  let SafetyWizardUI;
  try {
    ({ SafetyWizardUI } = await import('../src/tools/safetyWizard.js'));
  } finally {
    delete globalThis.localStorage;
  }
  const evaluate = state => SafetyWizardUI.prototype.evaluateVerdict.call({ state });
  for (const foodType of ['pantry_dry', 'perishable_meat_dairy']) {
    const verdict = evaluate({ foodType });
    assert.equal(verdict.level, 'unknown');
    assert.match(verdict.title, /cannot confirm safety/);
    assert.equal(evaluate({ foodType, swollenPackage: true }).level, 'danger');
  }
});
