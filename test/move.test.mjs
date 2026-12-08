import assert from 'node:assert/strict';
import { moveGap } from '../src/cmd/move.js';

let n = 0;
const ok = (name, f) => { try { f(); n++; } catch (e) { console.error('FAIL', name); throw e; } };

ok('a control symbol dropped before a word keeps a space', () => {
  assert.equal(moveGap('See Last', 4, '100\\%'), '100\\% ');
  assert.equal(moveGap('100\\%Last', 5, 'See'), ' See ');
  assert.equal(moveGap('ab', 1, 'word'), ' word ');
});

console.log('move: ' + n + ' groups of checks passed');
