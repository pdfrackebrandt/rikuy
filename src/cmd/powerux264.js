// Power-user UI/UX wave 264 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. marvosym three symbol notation ergonomics (src/ui/mvthree264.js)
// 2. marvosym four symbol notation ergonomics (src/ui/mvfour264.js)
// 3. marvosym five symbol notation ergonomics (src/ui/mvfive264.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertMvthree264Edits, cycleMvthree264Edits, openMvthree264Audit } from '../ui/mvthree264.js';
import { insertMvfour264Edits, cycleMvfour264Edits, openMvfour264Audit } from '../ui/mvfour264.js';
import { insertMvfive264Edits, cycleMvfive264Edits, openMvfive264Audit } from '../ui/mvfive264.js';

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
















// ---- 1. Marvosym Three Symbol --------------------

function runInsertMvthree264(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvthree264Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-three-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MVThree' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvthree264(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvthree264Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym three symbol such as \\MVThree or \\MVFour.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-three-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Three Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvthree264(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvthree264Audit(app, ctx.f);
}


// ---- 2. Marvosym Four Symbol --------------------

function runInsertMvfour264(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvfour264Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-four-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MVFour' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvfour264(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvfour264Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym four symbol such as \\MVFour or \\MVFive.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-four-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Four Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvfour264(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvfour264Audit(app, ctx.f);
}


// ---- 3. Marvosym Five Symbol --------------------

function runInsertMvfive264(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMvfive264Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-marvosym-five-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\MVFive' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMvfive264(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMvfive264Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a marvosym five symbol such as \\MVFive or \\MVSix.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-marvosym-five-symbol-at-caret', res.pos)) return false;
  toast(app, 'Marvosym Five Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMvfive264(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMvfive264Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-marvosym-three-symbol', 'Insert Marvosym Three Symbol',
    'Insert \\MVThree at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MVThree Insert', 'Marvosym Three Symbol Insert', 'MVThree Insert'], runInsertMvthree264),
  cmd('cycle-marvosym-three-symbol-at-caret', 'Cycle Marvosym Three Symbol at Caret',
    'Cycle the marvosym three symbol at the caret between \\MVThree and \\MVFour (adds \\usepackage{amssymb} when needed)',
    ['MVThree MVFour Cycle', 'Marvosym Three Symbol Cycle', 'MVThree Cycle'], runCycleMvthree264),
  cmd('audit-marvosym-three-symbol-notation', 'Audit Marvosym Three Symbol Notation',
    'Check math for pasted Unicode 3, and spelled-out "marvosym three symbol" / "marvosym three", with Jump buttons (read-only)',
    ['Unicode Marvosym Three Symbol Check', 'Spelled Marvosym Three Symbol Check', 'MVThree Check'], runAuditMvthree264),
  cmd('insert-marvosym-four-symbol', 'Insert Marvosym Four Symbol',
    'Insert \\MVFour at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MVFour Insert', 'Marvosym Four Symbol Insert', 'MVFour Insert'], runInsertMvfour264),
  cmd('cycle-marvosym-four-symbol-at-caret', 'Cycle Marvosym Four Symbol at Caret',
    'Cycle the marvosym four symbol at the caret between \\MVFour and \\MVFive (adds \\usepackage{amssymb} when needed)',
    ['MVFour MVFive Cycle', 'Marvosym Four Symbol Cycle', 'MVFour Cycle'], runCycleMvfour264),
  cmd('audit-marvosym-four-symbol-notation', 'Audit Marvosym Four Symbol Notation',
    'Check math for pasted Unicode 4, and spelled-out "marvosym four symbol" / "marvosym four", with Jump buttons (read-only)',
    ['Unicode Marvosym Four Symbol Check', 'Spelled Marvosym Four Symbol Check', 'MVFour Check'], runAuditMvfour264),
  cmd('insert-marvosym-five-symbol', 'Insert Marvosym Five Symbol',
    'Insert \\MVFive at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['MVFive Insert', 'Marvosym Five Symbol Insert', 'MVFive Insert'], runInsertMvfive264),
  cmd('cycle-marvosym-five-symbol-at-caret', 'Cycle Marvosym Five Symbol at Caret',
    'Cycle the marvosym five symbol at the caret between \\MVFive and \\MVSix (adds \\usepackage{amssymb} when needed)',
    ['MVFive MVSix Cycle', 'Marvosym Five Symbol Cycle', 'MVFive Cycle'], runCycleMvfive264),
  cmd('audit-marvosym-five-symbol-notation', 'Audit Marvosym Five Symbol Notation',
    'Check math for pasted Unicode 5, and spelled-out "marvosym five symbol" / "marvosym five", with Jump buttons (read-only)',
    ['Unicode Marvosym Five Symbol Check', 'Spelled Marvosym Five Symbol Check', 'MVFive Check'], runAuditMvfive264),
]);

export const methods = {};
