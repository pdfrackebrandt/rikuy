// src/codeguard.js: inline code's syntax kept whole by edits made on the page (its header says why)
import assert from 'node:assert/strict';
import { codeRuns, keepCodeSyntax, proseAt } from '../src/codeguard.js';

let n = 0;
const ok = (name, fn) => { try { fn(); n++; } catch (e) { console.log('FAIL', name, e.message); process.exitCode = 1; } };
const apply = (src, edits) => { let t = src; for (const ed of [...edits].sort((a, b) => b.s - a.s)) t = t.slice(0, ed.s) + ed.t + t.slice(ed.e); return t; };
const run = (src, s, e, t) => { const files = new Map([['m', src]]); const r = keepCodeSyntax(files, [{ f: 'm', s, e, t }], { typing: true }); return { text: apply(src, r.edits), r }; };

ok('runs read as the parser reads them', () => {
  const s = 'a \\lstinline|x % y| b \\verb+q+ \\mintinline[o]{py}{f({})} \\lstinline{g {} h\n\\lstinline|open';
  const R = codeRuns(s, 0, s.length).map((x) => [s.slice(x.S, x.is), s.slice(x.is, x.ie), s.slice(x.ie, x.E)]);
  assert.deepEqual(R, [['\\lstinline|', 'x % y', '|'], ['\\verb+', 'q', '+'], ['\\mintinline[o]{py}{', 'f({})', '}'], ['\\lstinline{', 'g {', '}'], ['\\lstinline|', 'open', '']]);
});
const S = 'Use \\lstinline|abcd| here.';
const at = (t) => S.indexOf(t);
ok('a selection from inside the code to past it keeps the closing |', () => assert.equal(run(S, at('cd|'), at(' here') + 3, 'X').text, 'Use \\lstinline|abX|re.'));
ok('one from before the run into its code keeps the opening', () => assert.equal(run(S, at('Use') + 2, at('cd|'), 'X').text, 'UsX\\lstinline|cd| here.'));
ok('the closing | alone (Backspace after the code): the code\'s last letter', () => assert.equal(run(S, at('| here'), at(' here'), '').text, 'Use \\lstinline|abc| here.'));
ok('the opening alone (Delete before the code): its first letter', () => assert.equal(run(S, at('\\lst'), at('\\lst') + 1, '').text, 'Use \\lstinline|bcd| here.'));
ok('an empty code\'s closer: the whole run', () => assert.equal(run('Use \\lstinline|| here.', 15, 16, '').text, 'Use  here.'));
const cmd = (src, edits) => { const files = new Map([['m', src]]); const r = keepCodeSyntax(files, edits.map(([s, e, t]) => ({ f: 'm', s, e, t })), {}); return { text: apply(src, r.edits), why: r.why }; };
ok('a command\'s markup goes beside the code: Ctrl+B over "cd here" bolds " here"', () => assert.equal(cmd(S, [[at('cd|'), at('cd|'), '\\textbf{'], [at('.'), at('.'), '}']]).text, 'Use \\lstinline|abcd|\\textbf{ here}.'));
ok('and over "Use ab" bolds "Use "', () => assert.equal(cmd(S, [[0, 0, '\\textbf{'], [at('cd|'), at('cd|'), '}']]).text, '\\textbf{Use }\\lstinline|abcd| here.'));
ok('inside the code alone: nothing, said why', () => { const r = cmd(S, [[at('bc'), at('bc'), '\\textbf{'], [at('d|'), at('d|'), '}']]); assert.equal(r.text, S); assert.ok(r.why); });
ok('bold at a run\'s backslash stays out of the code', () => {
  // (diffEdit shares the command's \ with \textbf's, so the insertion is textbf{}\ one character
  // in; moved to the code's first letter it closed the run at that } and left %>% in the prose)
  const T = 'end \\lstinline[language=R]{df %>% q}';
  const p = T.indexOf('\\lstinline[language');
  const r = cmd(T, [[p + 1, p + 1, 'textbf{}\\']]);
  assert.equal(r.text, T);
  assert.ok(r.why);
  assert.equal(cmd(T, [[p, p, '\\textbf{}']]).text, 'end \\textbf{}\\lstinline[language=R]{df %>% q}');
});
ok('plain words a command writes into the code go in', () => assert.equal(cmd(S, [[at('cd|'), at('cd|'), 'zz']]).text, 'Use \\lstinline|abzzcd| here.'));
ok('a command\'s deletion of the closer alone takes the last letter', () => assert.equal(cmd(S, [[at('| here'), at('| here') + 1, '']]).text, 'Use \\lstinline|abc| here.'));
ok('a { typed in minted\'s braced code goes in (its } comes with a later key)', () => assert.equal(run('a \\mintinline{c}{xy} b', 18, 18, '{').text, 'a \\mintinline{c}{x{y} b'));
ok('a step that would unbalance the braces beside the code: nothing, said why', () => { const r = cmd(S, [[at('here'), at('here') + 4, '{']]); assert.equal(r.text, S); assert.ok(r.why); });
ok('all of the code\'s text and more: the whole run, no empty shell', () => assert.equal(run(S, 0, at('| here'), 'X').text, 'X here.'));
ok('inside the code, or the whole run, or outside it: as it came', () => {
  for (const [s, e] of [[at('bc'), at('d|')], [at('\\lst'), at(' here')], [0, 3], [at('here'), S.length]]) { const r = run(S, s, e, 'X'); assert.equal(r.r.moved, null, S.slice(s, e)); }
});
ok('a join from the code\'s end: the closer stays', () => assert.equal(run('a \\lstinline|ab|\n\nNext.', 15, 18, '').text.replace(/\n/g, '/'), 'a \\lstinline|ab|Next.'));
ok('the caret after the letters typed over a cut range', () => {
  const r = run(S, at('cd|'), at(' here') + 3, 'X');
  assert.equal(r.r.moved('m', at('cd|') + 1), at('cd|') + 1);
});
ok('\\verb and braces of minted the same', () => {
  assert.equal(run('a \\verb|xy| b', 9, 12, 'Q').text, 'a \\verb|xQ|b');
  assert.equal(run('a \\mintinline{c}{xy} b', 18, 22, '').text, 'a \\mintinline{c}{x}');
});
ok('where words over a range from inside code land: in the code, or the prose beside the run', () => {
  // (inside, from after the first letter: the code; from its start past it: before the run, which
  // goes whole; from its end: after the run)
  assert.deepEqual([[at('bc'), at('d|')], [at('bc'), at('here')], [at('abcd'), at('here')], [at('| here'), at('here')], [0, 2]].map(([a, b]) => proseAt(S, a, b)), [-1, -1, at('\\lst'), at(' here'), -1]);
});
ok('an insertion in the code of a run the step takes whole goes with it, never apart', () => {
  // (seed 432233 of insert.py code_fuzz: p_q pasted over a selection from a run's start into the
  // next paragraph; the deletion kept to the code's letters grew to the whole run and the
  // insertion at the code's start, made first, was taken with it, the code's % left in the prose)
  const T = 'end \\lstinline[language=R]{df %>% q}\n\nAlso', is = T.indexOf('df'), al = T.indexOf('Al');
  const files = new Map([['m', T]]);
  const r = keepCodeSyntax(files, [{ f: 'm', s: is, e: T.indexOf('}'), t: '' }, { f: 'm', s: al, e: al + 2, t: '' }, { f: 'm', s: is, e: is, t: 'p\\_q' }], { typing: true });
  // (as App.commit applies them: from the end, a range before an insertion at its start)
  let out = T;
  for (const ed of [...r.edits].sort((x, y) => y.s - x.s || y.e - x.e)) out = out.slice(0, ed.s) + ed.t + out.slice(ed.e);
  assert.equal(out, 'end p\\_q\n\nso');
  assert.equal(r.moved('m', is + 4), 4 + 4);
});
ok('the caret after words pasted where a range of the same step starts', () => {
  // (seed 17: the paste's insertion at the start of the selection's first range, the step changed
  // by the guard further on; the caret was put before the range's letters were counted, 2 short,
  // inside the pasted \_, and an X typed there wrote p\X_q)
  const T = 'a \\texttt{tt w} end \\lstinline|df %q|\n\nAlso', s0 = T.indexOf(' w'), is = T.indexOf('df');
  const files = new Map([['m', T]]);
  const r = keepCodeSyntax(files, [{ f: 'm', s: s0, e: s0 + 2, t: '' }, { f: 'm', s: is, e: is + 5, t: '' }, { f: 'm', s: s0, e: s0, t: 'p\\_q' }], { typing: true });
  assert.equal(r.moved('m', s0 + 4), s0 + 4);
});
ok('an insertion at a range\'s start hides no overlap after it', () => {
  // (review of a6e554a5: the insertion at the run's start, kept apart from the grown range, was
  // the only edit an edit inside that range was compared with; left overlapping, it ate one
  // newline of the paragraph break, 'end A\nso')
  const T = 'end \\lstinline[language=R]{df %>% q}\n\nAlso', is = T.indexOf('df'), ie = T.indexOf('}'), al = T.indexOf('Al');
  const r = keepCodeSyntax(new Map([['m', T]]), [{ f: 'm', s: is, e: ie, t: '' }, { f: 'm', s: ie, e: ie + 1, t: '' }, { f: 'm', s: al, e: al + 2, t: '' }, { f: 'm', s: 4, e: 4, t: 'A' }], { typing: true });
  const E = [...r.edits].sort((x, y) => x.s - y.s || x.e - y.e);
  for (let i = 1; i < E.length; i++) assert.ok(E[i].s >= E[i - 1].e, 'edits overlap: ' + JSON.stringify(E));
  let out = T;
  for (const ed of [...r.edits].sort((x, y) => y.s - x.s || y.e - x.e)) out = out.slice(0, ed.s) + ed.t + out.slice(ed.e);
  assert.equal(out, 'end A\n\nso');
});
console.log('codeguard: ' + n + ' passed');
