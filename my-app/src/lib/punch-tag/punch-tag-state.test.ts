import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PUNCH_TAG_KEY_MAP } from '../event-helpers';
import { createInitialPunchTagState, nextPunchTagState } from './punch-tag-state';

test('F maps to Feint', () => {
  assert.equal(PUNCH_TAG_KEY_MAP.KeyF, 'Feint');
});

test('P then F refines the new punch to Feint', () => {
  const started = nextPunchTagState(createInitialPunchTagState(), 'KeyP', 1000, 'tag-f');
  const refined = nextPunchTagState(started.state, 'KeyF', 1200);
  assert.equal(refined.action.kind, 'refine');
  if (refined.action.kind === 'refine') {
    assert.equal(refined.action.tagId, 'tag-f');
    assert.equal(refined.action.type, 'Feint');
  }
  assert.equal(refined.state.lastKey, 'F');
  assert.equal(refined.state.lastType, 'Feint');
});
