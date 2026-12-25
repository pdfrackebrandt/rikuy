// Power-user UI/UX wave 273 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. text marvosym division symbol notation ergonomics (src/ui/textmvdivision273.js)
// 2. manfnt concentric diamond symbol notation ergonomics (src/ui/manconcentricdiamond273.js)
// 3. manfnt rotated quadrifolium symbol notation ergonomics (src/ui/manrotatedquadrifolium273.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertTextmvdivision273Edits, cycleTextmvdivision273Edits, openTextmvdivision273Audit } from '../ui/textmvdivision273.js';
import { insertManconcentricdiamond273Edits, cycleManconcentricdiamond273Edits, openManconcentricdiamond273Audit } from '../ui/manconcentricdiamond273.js';
import { insertManrotatedquadrifolium273Edits, cycleManrotatedquadrifolium273Edits, openManrotatedquadrifolium273Audit } from '../ui/manrotatedquadrifolium273.js';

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
















// ---- 1. Text Marvosym Division Symbol --------------------

function runInsertTextmvdivision273(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertTextmvdivision273Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-text-marvosym-division-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\textMVDivision' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleTextmvdivision273(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleTextmvdivision273Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a text marvosym division symbol such as \\textMVDivision or \\textMVMinus.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-text-marvosym-division-symbol-at-caret', res.pos)) return false;
  toast(app, 'Text Marvosym Division Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditTextmvdivision273(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openTextmvdivision273Audit(app, ctx.f);
}


// ---- 2. Manfnt Concentric Diamond Symbol --------------------

function runInsertManconcentricdiamond273(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertManconcentricdiamond273Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-manfnt-concentric-diamond-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\manconcentricdiamond' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleManconcentricdiamond273(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleManconcentricdiamond273Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a manfnt concentric diamond symbol such as \\manconcentricdiamond or \\manconcentriccircles.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-manfnt-concentric-diamond-symbol-at-caret', res.pos)) return false;
  toast(app, 'Manfnt Concentric Diamond Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditManconcentricdiamond273(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openManconcentricdiamond273Audit(app, ctx.f);
}


// ---- 3. Manfnt Rotated Quadrifolium Symbol --------------------

function runInsertManrotatedquadrifolium273(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertManrotatedquadrifolium273Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-manfnt-rotated-quadrifolium-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\manrotatedquadrifolium' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleManrotatedquadrifolium273(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleManrotatedquadrifolium273Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a manfnt rotated quadrifolium symbol such as \\manrotatedquadrifolium or \\manquadrifolium.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-manfnt-rotated-quadrifolium-symbol-at-caret', res.pos)) return false;
  toast(app, 'Manfnt Rotated Quadrifolium Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditManrotatedquadrifolium273(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openManrotatedquadrifolium273Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-text-marvosym-division-symbol', 'Insert Text Marvosym Division Symbol',
    'Insert \\textMVDivision at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['textMVDivision Insert', 'Text Marvosym Division Symbol Insert', 'textMVDivision Insert'], runInsertTextmvdivision273),
  cmd('cycle-text-marvosym-division-symbol-at-caret', 'Cycle Text Marvosym Division Symbol at Caret',
    'Cycle the text marvosym division symbol at the caret between \\textMVDivision and \\textMVMinus (adds \\usepackage{amssymb} when needed)',
    ['textMVDivision textMVMinus Cycle', 'Text Marvosym Division Symbol Cycle', 'textMVDivision Cycle'], runCycleTextmvdivision273),
  cmd('audit-text-marvosym-division-symbol-notation', 'Audit Text Marvosym Division Symbol Notation',
    'Check math for pasted Unicode ÷, and spelled-out "text marvosym division symbol" / "text marvosym division", with Jump buttons (read-only)',
    ['Unicode Text Marvosym Division Symbol Check', 'Spelled Text Marvosym Division Symbol Check', 'textMVDivision Check'], runAuditTextmvdivision273),
  cmd('insert-manfnt-concentric-diamond-symbol', 'Insert Manfnt Concentric Diamond Symbol',
    'Insert \\manconcentricdiamond at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['manconcentricdiamond Insert', 'Manfnt Concentric Diamond Symbol Insert', 'manconcentricdiamond Insert'], runInsertManconcentricdiamond273),
  cmd('cycle-manfnt-concentric-diamond-symbol-at-caret', 'Cycle Manfnt Concentric Diamond Symbol at Caret',
    'Cycle the manfnt concentric diamond symbol at the caret between \\manconcentricdiamond and \\manconcentriccircles (adds \\usepackage{amssymb} when needed)',
    ['manconcentricdiamond manconcentriccircles Cycle', 'Manfnt Concentric Diamond Symbol Cycle', 'manconcentricdiamond Cycle'], runCycleManconcentricdiamond273),
  cmd('audit-manfnt-concentric-diamond-symbol-notation', 'Audit Manfnt Concentric Diamond Symbol Notation',
    'Check math for pasted Unicode ◇, and spelled-out "manfnt concentric diamond symbol" / "manfnt concentric diamond", with Jump buttons (read-only)',
    ['Unicode Manfnt Concentric Diamond Symbol Check', 'Spelled Manfnt Concentric Diamond Symbol Check', 'manconcentricdiamond Check'], runAuditManconcentricdiamond273),
  cmd('insert-manfnt-rotated-quadrifolium-symbol', 'Insert Manfnt Rotated Quadrifolium Symbol',
    'Insert \\manrotatedquadrifolium at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['manrotatedquadrifolium Insert', 'Manfnt Rotated Quadrifolium Symbol Insert', 'manrotatedquadrifolium Insert'], runInsertManrotatedquadrifolium273),
  cmd('cycle-manfnt-rotated-quadrifolium-symbol-at-caret', 'Cycle Manfnt Rotated Quadrifolium Symbol at Caret',
    'Cycle the manfnt rotated quadrifolium symbol at the caret between \\manrotatedquadrifolium and \\manquadrifolium (adds \\usepackage{amssymb} when needed)',
    ['manrotatedquadrifolium manquadrifolium Cycle', 'Manfnt Rotated Quadrifolium Symbol Cycle', 'manrotatedquadrifolium Cycle'], runCycleManrotatedquadrifolium273),
  cmd('audit-manfnt-rotated-quadrifolium-symbol-notation', 'Audit Manfnt Rotated Quadrifolium Symbol Notation',
    'Check math for pasted Unicode ✥, and spelled-out "manfnt rotated quadrifolium symbol" / "manfnt rotated quadrifolium", with Jump buttons (read-only)',
    ['Unicode Manfnt Rotated Quadrifolium Symbol Check', 'Spelled Manfnt Rotated Quadrifolium Symbol Check', 'manrotatedquadrifolium Check'], runAuditManrotatedquadrifolium273),
]);

export const methods = {};
