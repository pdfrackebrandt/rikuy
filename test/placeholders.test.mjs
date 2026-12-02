// Placeholders (src/placeholders.js): the marks read where they stand, each a range of its own
// line (never the same words elsewhere), the placeholder the caret stands inside (strictly), the
// edits that touch one and the mark each takes off, where those marks stand after the edits.
import assert from 'node:assert/strict';
import { readPlaceholders, placeholderAt, touched, pastMarks } from '../src/placeholders.js';

let n = 0;
const ok = (name, f) => { try { f(); n++; } catch (e) { console.error('FAIL', name); throw e; } };
const apply = (t, edits) => [...edits].sort((a, b) => b.s - a.s).reduce((x, e) => x.slice(0, e.s) + e.t + x.slice(e.e), t);
const M = (x) => '% rikuy: placeholder {' + x + '}';
const DOC = '\\documentclass{report}\n\\title{Report}' + M('Report') + '\n\\author{Your name}' + M('Your name') + '\n\\begin{document}\n\\maketitle\nThis Report covers wages.\n\nStart writing here.' + M('Start writing here.') + '\n\\end{document}\n';

ok('each mark: its words on its own line, the last time before it; none in a plain document, a comment, or where the words left the line', () => {
  const P = readPlaceholders(DOC);
  assert.deepEqual(P.map((x) => [x.text, DOC.slice(x.s, x.e), DOC.slice(x.ms, x.me)]), [['Report', 'Report', M('Report')], ['Your name', 'Your name', M('Your name')], ['Start writing here.', 'Start writing here.', M('Start writing here.')]]);
  assert.deepEqual(readPlaceholders('\\title{Report}\nThis Report.\n'), []);
  assert.deepEqual(readPlaceholders('% a note: \\title{Report}' + M('Report') + '\n'), []);
  assert.deepEqual(readPlaceholders('\\title{Mine}' + M('Report') + '\n'), []);
  assert.equal(readPlaceholders('{\\LARGE Your name}\\\\[4pt]' + M('Your name') + '\r\nx')[0].s, 8);
  assert.equal(readPlaceholders('50\\% off' + M('off') + '\n').length, 1);
});

ok('the caret strictly inside a marked placeholder finds it; the same words in a sentence, at its edges or in the mark do not', () => {
  const i = DOC.indexOf('Report}');
  assert.equal(placeholderAt(DOC, i + 2).text, 'Report');
  assert.equal(placeholderAt(DOC, i), null);
  assert.equal(placeholderAt(DOC, i + 6), null);
  assert.equal(placeholderAt(DOC, DOC.indexOf('Report covers') + 2), null);
  assert.equal(placeholderAt(DOC, DOC.indexOf('placeholder {Report}') + 15), null);
});

ok('an edit over, into or beside a placeholder takes its mark off in the same step; the caret past it moves with it', () => {
  const P = readPlaceholders(DOC), i = DOC.indexOf('Your name}');
  // typed over, pasted over, deleted: one edit over the words
  for (const t of ['Ada', 'Ada Lovelace', '']) {
    const E = [{ s: i, e: i + 9, t }], T = touched(P, E);
    assert.equal(T.length, 1);
    assert.equal(apply(DOC, [...E, ...T.map((g) => g.edit)]).split('\n')[2], '\\author{' + t + '}');
    const after = apply(DOC, E), g = T[0];
    assert.equal(after.slice(g.at, g.at + g.len), M('Your name'));
    assert.equal(pastMarks(g.at + g.len + 5, T), g.at + 5);
    assert.equal(pastMarks(i + t.length, T), i + t.length);
  }
  // a letter typed into it (an IME's word, a key at its end) touches it too
  assert.equal(touched(P, [{ s: i + 4, e: i + 4, t: 'x' }]).length, 1);
  assert.equal(touched(P, [{ s: i + 9, e: i + 9, t: 's' }]).length, 1);
  // the person's own words elsewhere, and an edit that takes the mark itself, touch nothing
  const j = DOC.indexOf('Report covers');
  assert.deepEqual(touched(P, [{ s: j + 6, e: j + 6, t: 's' }]), []);
  const line = DOC.indexOf('\\author'), end = DOC.indexOf('\n', line) + 1;
  assert.deepEqual(touched(P, [{ s: line, e: end, t: '' }]), []);
});

ok('a document\'s hostile marks take no time: a long line, thousands of marks', () => {
  const t0 = Date.now();
  readPlaceholders('x'.repeat(200000) + M('x') + '\n');
  const many = Array.from({ length: 5000 }, (_, k) => 'w' + k + M('w' + k)).join('\n'), P = readPlaceholders(many);
  for (let k = 0; k < 1000; k++) placeholderAt(many, 40 + k, P);
  assert.ok(Date.now() - t0 < 1500 && P.length === 100, Date.now() - t0 + ' ms');
});

console.log('placeholders: ' + n + ' groups passed');
