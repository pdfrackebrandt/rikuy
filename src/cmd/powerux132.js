// Power-user UI/UX wave 132 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. Quadruple integral operator notation ergonomics (src/ui/iiiint132.js)
// 2. Big circled plus operator notation ergonomics (src/ui/bigoplus132.js)
// 3. Big circled dot operator notation ergonomics (src/ui/bigodot132.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertIiiint132Edits, cycleIiiint132Edits, openIiiint132Audit } from '../ui/iiiint132.js';
import { insertBigoplus132Edits, cycleBigoplus132Edits, openBigoplus132Audit } from '../ui/bigoplus132.js';
import { insertBigodot132Edits, cycleBigodot132Edits, openBigodot132Audit } from '../ui/bigodot132.js';

const hasFiles = (app) => !!(app && app.files && app.files.size);
const OPEN_FIRST = 'Open a document first.';
function toast(app, msg) { if (app && app.toast) app.toast(msg); }

function adjustPos(pos, edits) {
  let delta = 0;
  for (const ed of edits) {
    if (ed.e <= pos) delta += ed.t.length - (ed.e - ed.s);
    else if (ed.s < pos && pos < ed.e) return ed.s + delta + ed.t.length;
  }
  return Math.max(0, pos + delta);
}

function commitEdits(app, cur, edits, kind, explicit, sel) {
  const f = cur ? cur.f : (app.cur || app.main);
  const list = edits.filter((e) => e && !(e.s === e.e && !e.t)).map((e) => ({ f: e.f || f, s: e.s, e: e.e, t: e.t }));
  if (!list.length) return false;
  list.sort((x, y) => (x.f === y.f ? x.s - y.s : String(x.f).localeCompare(String(y.f))));
  const sameFile = list.filter((e) => e.f === f);
  const pos = explicit != null ? explicit : (cur ? adjustPos(cur.a, sameFile) : null);
  let next = null;
  if (cur && !cur.fromSource) {
    if (sel) next = { f, selA: sel.a, selB: sel.b };
    else if (pos != null) next = { f, p: pos, bias: -1 };
  }
  app.closeGroup();
  app.commit(list, next, kind);
  app.closeGroup();
  if (cur && cur.fromSource && app.cm) {
    const doc = app.cm.getDoc();
    const n = doc.getValue().length;
    if (sel) doc.setSelection(doc.posFromIndex(Math.min(sel.a, n)), doc.posFromIndex(Math.min(sel.b, n)));
    else if (pos != null) doc.setCursor(doc.posFromIndex(Math.min(pos, n)));
    app.cm.focus();
  }
  return true;
}

function ctxOf(app, at) {
  const cur = activeCursor(app, at);
  if (!cur) return null;
  const src = app.src(cur.f);
  if (typeof src !== 'string') return null;
  return { f: cur.f, cur, src };
}
















// ---- 1. Quadruple Integral Operator --------------------

function runInsertIiiint132(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertIiiint132Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-quadruple-integral-operator', null, res.sel)) return false;
  toast(app, 'Inserted \\iiiint' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleIiiint132(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleIiiint132Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a quadruple integral operator such as \\iiiint or \\iiint.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-quadruple-integral-operator-at-caret', res.pos)) return false;
  toast(app, 'Quadruple Integral Operator: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditIiiint132(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openIiiint132Audit(app, ctx.f);
}


// ---- 2. Big Circled Plus Operator --------------------

function runInsertBigoplus132(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBigoplus132Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-big-circled-plus-operator', null, res.sel)) return false;
  toast(app, 'Inserted \\bigoplus' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBigoplus132(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBigoplus132Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a big circled plus operator such as \\bigoplus or \\oplus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-big-circled-plus-operator-at-caret', res.pos)) return false;
  toast(app, 'Big Circled Plus Operator: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBigoplus132(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBigoplus132Audit(app, ctx.f);
}


// ---- 3. Big Circled Dot Operator --------------------

function runInsertBigodot132(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBigodot132Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-big-circled-dot-operator', null, res.sel)) return false;
  toast(app, 'Inserted \\bigodot' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBigodot132(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBigodot132Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a big circled dot operator such as \\bigodot or \\odot.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-big-circled-dot-operator-at-caret', res.pos)) return false;
  toast(app, 'Big Circled Dot Operator: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBigodot132(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBigodot132Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-quadruple-integral-operator', 'Insert Quadruple Integral Operator',
    'Insert \\iiiint at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Iiiint Insert', 'Quadruple Integral Insert', 'Quad Integral Insert'], runInsertIiiint132),
  cmd('cycle-quadruple-integral-operator-at-caret', 'Cycle Quadruple Integral Operator at Caret',
    'Cycle the quadruple integral operator at the caret between \\iiiint and \\iiint (adds \\usepackage{amssymb} when needed)',
    ['Iiiint Iiint Cycle', 'Quadruple Integral Cycle', 'Quad Integral Cycle'], runCycleIiiint132),
  cmd('audit-quadruple-integral-operator-notation', 'Audit Quadruple Integral Operator Notation',
    'Check math for pasted Unicode ⨌, and spelled-out "iiiint" / "quadruple integral" / "quad integral", with Jump buttons (read-only)',
    ['Unicode Quadruple Integral Check', 'Spelled Quadruple Integral Check', 'Iiiint Check'], runAuditIiiint132),
  cmd('insert-big-circled-plus-operator', 'Insert Big Circled Plus Operator',
    'Insert \\bigoplus at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Bigoplus Insert', 'Big Circled Plus Insert', 'Big Direct Sum Insert'], runInsertBigoplus132),
  cmd('cycle-big-circled-plus-operator-at-caret', 'Cycle Big Circled Plus Operator at Caret',
    'Cycle the big circled plus operator at the caret between \\bigoplus and \\oplus (adds \\usepackage{amssymb} when needed)',
    ['Bigoplus Oplus Cycle', 'Big Circled Plus Cycle', 'Big Direct Sum Cycle'], runCycleBigoplus132),
  cmd('audit-big-circled-plus-operator-notation', 'Audit Big Circled Plus Operator Notation',
    'Check math for pasted Unicode ⨁, and spelled-out "bigoplus" / "big circled plus" / "big direct sum", with Jump buttons (read-only)',
    ['Unicode Big Circled Plus Check', 'Spelled Big Circled Plus Check', 'Bigoplus Check'], runAuditBigoplus132),
  cmd('insert-big-circled-dot-operator', 'Insert Big Circled Dot Operator',
    'Insert \\bigodot at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['Bigodot Insert', 'Big Circled Dot Insert', 'Big Odot Insert'], runInsertBigodot132),
  cmd('cycle-big-circled-dot-operator-at-caret', 'Cycle Big Circled Dot Operator at Caret',
    'Cycle the big circled dot operator at the caret between \\bigodot and \\odot (adds \\usepackage{amssymb} when needed)',
    ['Bigodot Odot Cycle', 'Big Circled Dot Cycle', 'Big Odot Cycle'], runCycleBigodot132),
  cmd('audit-big-circled-dot-operator-notation', 'Audit Big Circled Dot Operator Notation',
    'Check math for pasted Unicode ⨀, and spelled-out "bigodot" / "big circled dot" / "big odot", with Jump buttons (read-only)',
    ['Unicode Big Circled Dot Check', 'Spelled Big Circled Dot Check', 'Bigodot Check'], runAuditBigodot132),
]);

export const methods = {};
