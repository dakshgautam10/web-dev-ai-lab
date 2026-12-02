// Unit tests for the SGPA logic (pure functions, no database)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { grade, sgpa, hasBacklog } from '../lib/grades.js';

test('grade boundaries', () => {
  assert.deepEqual(grade(90), { letter: 'O', points: 10 });
  assert.deepEqual(grade(89), { letter: 'A+', points: 9 });
  assert.deepEqual(grade(45), { letter: 'C', points: 5 });
  assert.deepEqual(grade(39), { letter: 'F', points: 0 });
});

test('SGPA is credit-weighted', () => {
  const m = [{ credits: 4, internal: 27, external: 66 }, { credits: 1, internal: 15, external: 30 }]; // 10×4 + 5×1 = 45 / 5
  assert.equal(sgpa(m), 9);
  assert.equal(sgpa([]), 0);
});

test('backlog when any subject is F', () => {
  assert.equal(hasBacklog([{ internal: 10, external: 20 }]), true);
  assert.equal(hasBacklog([{ internal: 20, external: 30 }]), false);
});
