// Placeholders (src/placeholders.js): the mark line read, the placeholder the caret stands inside
// (strictly, as words of their own, never the mark line), a selection that is one, and the edits
// that type over it and drop it from the line, the line itself with the last.
import assert from 'node:assert/strict';
import { readPlaceholders, placeholderAt, placeholderIs, typeOverEdits } from '../src/placeholders.js';

let n = 0;
const ok = (name, f) => { try { f(); n++; } catch (e) { console.error('FAIL', name); throw e; } };
const apply = (t, edits) => [...edits].sort((a, b) => b.s - a.s).reduce((x, e) => x.slice(0, e.s) + e.t + x.slice(e.e), t);
const DOC = '\\documentclass{article}\n% rikuy: placeholders Title | Your name | Start writing here.\n\\title{Title}\n\\author{Your name}\n\\begin{document}\n\\maketitle\nStart writing here.\n\\end{document}\n';

ok('the mark line: its placeholders; none in a plain document, an empty line, or a comment that only mentions it', () => {
  const P = readPlaceholders(DOC);
  assert.deepEqual(P.items, ['Title', 'Your name', 'Start writing here.']);
  assert.equal(DOC.slice(P.s, P.e), '% rikuy: placeholders Title | Your name | Start writing here.');
  assert.equal(P.nl, 1);
  assert.equal(readPlaceholders('\\documentclass{article}\n\\title{Title}\n'), null);
  assert.equal(readPlaceholders('% rikuy: placeholders   \n'), null);
  assert.equal(readPlaceholders('% see rikuy: placeholders Title\n'), null);
  assert.deepEqual(readPlaceholders('% rikuy: placeholders A | B\r\nx').nl, 2);
  // (blanks at the line's end, CRLF: the last one typed over takes the whole line, its break too)
  const crlf = '% rikuy: placeholders A  \r\nA\r\n', Q = readPlaceholders(crlf);
  assert.deepEqual([Q.items, Q.e, Q.end, Q.nl], [['A'], 23, 25, 2]);
  const r = typeOverEdits(crlf, placeholderIs(crlf, 27, 28, Q), 'B', Q);
  assert.equal(apply(crlf, r.edits), 'B\r\n');
  // a document's hostile line takes no time: a long run of blanks, thousands of placeholders
  const t0 = Date.now();
  readPlaceholders('% rikuy: placeholders ' + ' '.repeat(200000) + 'x\n');
  const many = '% rikuy: placeholders ' + Array.from({ length: 5000 }, (_, i) => 'w' + i).join(' | ') + '\n' + 'w1 '.repeat(50000), M = readPlaceholders(many);
  for (let k = 0; k < 1000; k++) placeholderAt(many, 40000 + k, M);
  assert.ok(Date.now() - t0 < 1500 && M.items.length === 50, Date.now() - t0 + ' ms');
});

ok('the caret strictly inside a placeholder finds it; at its edges, in a longer word or in the mark line it does not', () => {
  const i = DOC.indexOf('Your name}');
  assert.deepEqual(placeholderAt(DOC, i + 3), { s: i, e: i + 9, text: 'Your name' });
  assert.equal(placeholderAt(DOC, i), null);
  assert.equal(placeholderAt(DOC, i + 9), null);
  const j = DOC.indexOf('Start writing here.\n\\end');
  assert.deepEqual(placeholderAt(DOC, j + 6), { s: j, e: j + 19, text: 'Start writing here.' });
  assert.equal(placeholderAt(DOC, DOC.indexOf('Your name |') + 2), null);
  const long = DOC.replace('\\maketitle\n', '\\maketitle\nSubtitles here.\n'), k = long.indexOf('Subtitles');
  assert.equal(placeholderAt(long, k + 5), null);
  assert.equal(placeholderAt(DOC.replace(/% rikuy[^\n]*\n/, ''), i + 3), null);
});

ok('a selection that is one placeholder, and only that', () => {
  const i = DOC.indexOf('Title}');
  assert.deepEqual(placeholderIs(DOC, i, i + 5), { s: i, e: i + 5, text: 'Title' });
  assert.equal(placeholderIs(DOC, i, i + 4), null);
  assert.equal(placeholderIs(DOC, i + 1, i + 5), null);
});

ok('typed over: the words replaced and the placeholder off the line; the last one takes the line with it', () => {
  let t = DOC, P = readPlaceholders(t), i = t.indexOf('Your name}');
  let r = typeOverEdits(t, placeholderIs(t, i, i + 9), 'Ada', P);
  t = apply(t, r.edits);
  assert.ok(t.includes('% rikuy: placeholders Title | Start writing here.\n') && t.includes('\\author{Ada}'), t);
  assert.equal(t.slice(i + r.shift, i + r.shift + 3), 'Ada');
  for (const x of ['Title', 'Start writing here.']) {
    const j = t.lastIndexOf(x);
    r = typeOverEdits(t, placeholderIs(t, j, j + x.length), 'Mine', readPlaceholders(t));
    t = apply(t, r.edits);
  }
  assert.equal(t, '\\documentclass{article}\n\\title{Mine}\n\\author{Ada}\n\\begin{document}\n\\maketitle\nMine\n\\end{document}\n');
});

console.log('placeholders: ' + n + ' groups passed');
