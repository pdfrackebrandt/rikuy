// Power-user UI/UX wave 220 (Tell Me / Command Registry only: no new keyboard chords, no chrome):
// 1. manfnt kidney symbol notation ergonomics (src/ui/mankidney220.js)
// 2. manfnt errata arrow symbol notation ergonomics (src/ui/manerrarrow220.js)
// 3. manfnt concentric circles symbol notation ergonomics (src/ui/manconcentriccircles220.js)
// Every document mutation is one atomic Undo step.

import { register } from '../commands.js';
import { activeCursor } from '../ui/tableio.js';
import { insertMankidney220Edits, cycleMankidney220Edits, openMankidney220Audit } from '../ui/mankidney220.js';
import { insertManerrarrow220Edits, cycleManerrarrow220Edits, openManerrarrow220Audit } from '../ui/manerrarrow220.js';
import { insertManconcentriccircles220Edits, cycleManconcentriccircles220Edits, openManconcentriccircles220Audit } from '../ui/manconcentriccircles220.js';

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
















// ---- 1. Manfnt Kidney Symbol --------------------

function runInsertMankidney220(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertMankidney220Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-manfnt-kidney-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\mankidney' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleMankidney220(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleMankidney220Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a manfnt kidney symbol such as \\mankidney or \\manboldkidney.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-manfnt-kidney-symbol-at-caret', res.pos)) return false;
  toast(app, 'Manfnt Kidney Symbol: ' + res.from + ' → ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditMankidney220(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openMankidney220Audit(app, ctx.f);
}


// ---- 2. Manfnt Errata Arrow Symbol --------------------

function runInsertManerrarrow220(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertManerrarrow220Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-manfnt-errata-arrow-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\manerrarrow' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleManerrarrow220(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleManerrarrow220Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a manfnt errata arrow symbol such as \\manerrarrow or \\manhpennib.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-manfnt-errata-arrow-symbol-at-caret', res.pos)) return false;
  toast(app, 'Manfnt Errata Arrow Symbol: ' + res.from + ' ↝ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditManerrarrow220(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openManerrarrow220Audit(app, ctx.f);
}


// ---- 3. Manfnt Concentric Circles Symbol --------------------

function runInsertManconcentriccircles220(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = insertManconcentriccircles220Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (!commitEdits(app, ctx.cur, res.edits, 'insert-manfnt-concentric-circles-symbol', null, res.sel)) return false;
  toast(app, 'Inserted \\manconcentriccircles' + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runCycleManconcentriccircles220(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  const res = cycleManconcentriccircles220Edits(ctx.src, ctx.cur.a, ctx.cur.b);
  if (res.error) { toast(app, 'Place the caret on a manfnt concentric circles symbol such as \\manconcentriccircles or \\manconcentricdiamond.'); return false; }
  if (!commitEdits(app, ctx.cur, res.edits, 'cycle-manfnt-concentric-circles-symbol-at-caret', res.pos)) return false;
  toast(app, 'Manfnt Concentric Circles Symbol: ' + res.from + ' ◎ ' + res.to + (res.addedAmssymb ? ' (added \\usepackage{amssymb})' : '') + '.');
  return true;
}

function runAuditManconcentriccircles220(app, at) {
  const ctx = ctxOf(app, at);
  if (!ctx) { toast(app, OPEN_FIRST); return false; }
  return openManconcentriccircles220Audit(app, ctx.f);
}

function cmd(id, name, title, synonyms, fn) { return { id, name, title, synonyms, when: hasFiles, run: (app, _args, at) => fn(app, at) }; }

// ---- Command registry (Tell Me only; zero keyboard shortcuts, zero chrome) -----------------------

register([
  cmd('insert-manfnt-kidney-symbol', 'Insert Manfnt Kidney Symbol',
    'Insert \\mankidney at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['mankidney Insert', 'Manfnt Kidney Symbol Insert', 'mankidney Insert'], runInsertMankidney220),
  cmd('cycle-manfnt-kidney-symbol-at-caret', 'Cycle Manfnt Kidney Symbol at Caret',
    'Cycle the manfnt kidney symbol at the caret between \\mankidney and \\manboldkidney (adds \\usepackage{amssymb} when needed)',
    ['mankidney manboldkidney Cycle', 'Manfnt Kidney Symbol Cycle', 'mankidney Cycle'], runCycleMankidney220),
  cmd('audit-manfnt-kidney-symbol-notation', 'Audit Manfnt Kidney Symbol Notation',
    'Check math for pasted Unicode ◗, and spelled-out "manfnt kidney symbol" / "manfnt kidney", with Jump buttons (read-only)',
    ['Unicode Manfnt Kidney Symbol Check', 'Spelled Manfnt Kidney Symbol Check', 'mankidney Check'], runAuditMankidney220),
  cmd('insert-manfnt-errata-arrow-symbol', 'Insert Manfnt Errata Arrow Symbol',
    'Insert \\manerrarrow at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['manerrarrow Insert', 'Manfnt Errata Arrow Symbol Insert', 'manerrarrow Insert'], runInsertManerrarrow220),
  cmd('cycle-manfnt-errata-arrow-symbol-at-caret', 'Cycle Manfnt Errata Arrow Symbol at Caret',
    'Cycle the manfnt errata arrow symbol at the caret between \\manerrarrow and \\manhpennib (adds \\usepackage{amssymb} when needed)',
    ['manerrarrow manhpennib Cycle', 'Manfnt Errata Arrow Symbol Cycle', 'manerrarrow Cycle'], runCycleManerrarrow220),
  cmd('audit-manfnt-errata-arrow-symbol-notation', 'Audit Manfnt Errata Arrow Symbol Notation',
    'Check math for pasted Unicode ↝, and spelled-out "manfnt errata arrow symbol" / "manfnt errata arrow", with Jump buttons (read-only)',
    ['Unicode Manfnt Errata Arrow Symbol Check', 'Spelled Manfnt Errata Arrow Symbol Check', 'manerrarrow Check'], runAuditManerrarrow220),
  cmd('insert-manfnt-concentric-circles-symbol', 'Insert Manfnt Concentric Circles Symbol',
    'Insert \\manconcentriccircles at the caret (replacing the selection; in $...$ outside math; adds \\usepackage{amssymb} when needed)',
    ['manconcentriccircles Insert', 'Manfnt Concentric Circles Symbol Insert', 'manconcentriccircles Insert'], runInsertManconcentriccircles220),
  cmd('cycle-manfnt-concentric-circles-symbol-at-caret', 'Cycle Manfnt Concentric Circles Symbol at Caret',
    'Cycle the manfnt concentric circles symbol at the caret between \\manconcentriccircles and \\manconcentricdiamond (adds \\usepackage{amssymb} when needed)',
    ['manconcentriccircles manconcentricdiamond Cycle', 'Manfnt Concentric Circles Symbol Cycle', 'manconcentriccircles Cycle'], runCycleManconcentriccircles220),
  cmd('audit-manfnt-concentric-circles-symbol-notation', 'Audit Manfnt Concentric Circles Symbol Notation',
    'Check math for pasted Unicode ◎, and spelled-out "manfnt concentric circles symbol" / "manfnt concentric circles", with Jump buttons (read-only)',
    ['Unicode Manfnt Concentric Circles Symbol Check', 'Spelled Manfnt Concentric Circles Symbol Check', 'manconcentriccircles Check'], runAuditManconcentriccircles220),
]);

export const methods = {};
