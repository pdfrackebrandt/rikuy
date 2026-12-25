// Power-user UI/UX wave 285 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. varo slash symbol notation ergonomics (src/ui/varoslash285.js)
// 2. varo dot symbol notation ergonomics (src/ui/varodot285.js)
// 3. big box symbol notation ergonomics (src/ui/bigbox285.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertvaroslash285Edits, cyclevaroslash285Edits, openvaroslash285Audit } from '../ui/varoslash285.js';
import { insertvarodot285Edits, cyclevarodot285Edits, openvarodot285Audit } from '../ui/varodot285.js';
import { insertBigbox285Edits, cycleBigbox285Edits, openBigbox285Audit } from '../ui/bigbox285.js';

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
















// ---- 1. Varo Slash Symbol --------------------

function runInsertvaroslash285(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertvaroslash285Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-varo-slash-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varoslash' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclevaroslash285(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclevaroslash285Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a varo slash symbol such as \\varoslash or \\oslash.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-varo-slash-symbol-at-caret', res.pos)) return false;
  toast(app, 'Varo Slash Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditvaroslash285(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openvaroslash285Audit(app, ctx.f);
}


// ---- 2. Varo Dot Symbol --------------------

function runInsertvarodot285(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertvarodot285Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-varo-dot-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\varodot' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCyclevarodot285(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cyclevarodot285Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a varo dot symbol such as \\varodot or \\odot.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-varo-dot-symbol-at-caret', res.pos)) return false;
  toast(app, 'Varo Dot Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditvarodot285(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openvarodot285Audit(app, ctx.f);
}


// ---- 3. Big Box Symbol --------------------

function runInsertBigbox285(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertBigbox285Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-big-box-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\bigbox' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleBigbox285(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleBigbox285Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a big box symbol such as \\bigbox or \\square.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-big-box-symbol-at-caret', res.pos)) return false;
  toast(app, 'Big Box Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditBigbox285(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openBigbox285Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-varo-slash-symbol', 'Insert Varo Slash Symbol',
    'Insert \\varoslash at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varoslash Insert', 'Varo Slash Symbol Insert', 'varoslash Insert'], runInsertvaroslash285),
  cmd('cycle-varo-slash-symbol-at-caret', 'Cycle Varo Slash Symbol at Caret',
    'Cycle the varo slash symbol at the caret between \\varoslash and \\oslash (adds \\usepackage{amssymb} when needed)',
    ['varoslash oslash Cycle', 'Varo Slash Symbol Cycle', 'varoslash Cycle'], runCyclevaroslash285),
  cmd('audit-varo-slash-symbol-notation', 'Audit Varo Slash Symbol Notation',
    'Check math for pasted Unicode ⊘, and spelled-out "varo slash symbol" / "varo slash", with Jump buttons (read-only)',
    ['Unicode Varo Slash Symbol Check', 'Spelled Varo Slash Symbol Check', 'varoslash Check'], runAuditvaroslash285),
  cmd('insert-varo-dot-symbol', 'Insert Varo Dot Symbol',
    'Insert \\varodot at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['varodot Insert', 'Varo Dot Symbol Insert', 'varodot Insert'], runInsertvarodot285),
  cmd('cycle-varo-dot-symbol-at-caret', 'Cycle Varo Dot Symbol at Caret',
    'Cycle the varo dot symbol at the caret between \\varodot and \\odot (adds \\usepackage{amssymb} when needed)',
    ['varodot odot Cycle', 'Varo Dot Symbol Cycle', 'varodot Cycle'], runCyclevarodot285),
  cmd('audit-varo-dot-symbol-notation', 'Audit Varo Dot Symbol Notation',
    'Check math for pasted Unicode ⊙, and spelled-out "varo dot symbol" / "varo dot", with Jump buttons (read-only)',
    ['Unicode Varo Dot Symbol Check', 'Spelled Varo Dot Symbol Check', 'varodot Check'], runAuditvarodot285),
  cmd('insert-big-box-symbol', 'Insert Big Box Symbol',
    'Insert \\bigbox at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['bigbox Insert', 'Big Box Symbol Insert', 'bigbox Insert'], runInsertBigbox285),
  cmd('cycle-big-box-symbol-at-caret', 'Cycle Big Box Symbol at Caret',
    'Cycle the big box symbol at the caret between \\bigbox and \\square (adds \\usepackage{amssymb} when needed)',
    ['bigbox square Cycle', 'Big Box Symbol Cycle', 'bigbox Cycle'], runCycleBigbox285),
  cmd('audit-big-box-symbol-notation', 'Audit Big Box Symbol Notation',
    'Check math for pasted Unicode □, and spelled-out "big box symbol" / "big box", with Jump buttons (read-only)',
    ['Unicode Big Box Symbol Check', 'Spelled Big Box Symbol Check', 'bigbox Check'], runAuditBigbox285),
]);

export const methods = {};
